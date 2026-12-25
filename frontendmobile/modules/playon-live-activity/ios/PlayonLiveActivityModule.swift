import Foundation
import ExpoModulesCore

#if canImport(ActivityKit)
import ActivityKit
#endif

private struct LiveRunPayloadRecord: Record {
  @Field var runMode: String = "classic"
  @Field var rankedTier: String?
  @Field var distanceMeters: Double = 0
  @Field var paceFormatted: String = "--:--"
  @Field var elapsedSeconds: Int = 0
  @Field var timerStartEpochMs: Double = 0
  @Field var isPaused: Bool = false
  @Field var targetDistanceMeters: Double?
}

public final class PlayonLiveActivityModule: Module {
  private var actionObserver: NSObjectProtocol?
  private var pendingAction: String?
  private var hasListeners: Bool = false

  public func definition() -> ModuleDefinition {
    Name("PlayonLiveActivity")

    Events("onRunActivityAction")

    OnStartObserving {
      self.hasListeners = true
      if let queued = self.pendingAction {
        self.pendingAction = nil
        self.sendEvent("onRunActivityAction", ["action": queued])
      }
    }

    OnStopObserving {
      self.hasListeners = false
    }

    OnCreate {
      self.actionObserver = NotificationCenter.default.addObserver(
        forName: .playonRunAction,
        object: nil,
        queue: .main
      ) { [weak self] notification in
        guard let self,
              let action = notification.userInfo?["action"] as? String else {
          return
        }
        if self.hasListeners {
          self.sendEvent("onRunActivityAction", ["action": action])
        } else {
          self.pendingAction = action
        }
      }
    }

    OnDestroy {
      if let observer = self.actionObserver {
        NotificationCenter.default.removeObserver(observer)
        self.actionObserver = nil
      }
    }

    Function("consumePendingAction") { () -> String? in
      let value = self.pendingAction
      self.pendingAction = nil
      return value
    }

    AsyncFunction("startRunActivity") { (payload: LiveRunPayloadRecord) -> Bool in
      #if canImport(ActivityKit)
      guard #available(iOS 16.2, *) else {
        return false
      }
      guard ActivityAuthorizationInfo().areActivitiesEnabled else {
        return false
      }

      // End any stale activities before starting a new run session
      for existing in Activity<RunActivityAttributes>.activities {
        await existing.end(nil, dismissalPolicy: .immediate)
      }

      let attributes = RunActivityAttributes(
        runMode: payload.runMode,
        rankedTier: payload.rankedTier,
        targetDistanceMeters: payload.targetDistanceMeters
      )
      let timerStart = payload.timerStartEpochMs > 0
        ? Date(timeIntervalSince1970: payload.timerStartEpochMs / 1000.0)
        : Date()

      let state = RunActivityAttributes.ContentState(
        distanceMeters: max(0, payload.distanceMeters),
        paceFormatted: payload.paceFormatted,
        timerStartDate: timerStart,
        elapsedSecondsWhenPaused: max(0, payload.elapsedSeconds),
        isPaused: payload.isPaused
      )

      do {
        _ = try Activity<RunActivityAttributes>.request(
          attributes: attributes,
          content: ActivityContent(state: state, staleDate: nil),
          pushType: nil
        )
        return true
      } catch {
        NSLog("[PlayonLiveActivity] Failed to start Live Activity: %@", error.localizedDescription)
        return false
      }
      #else
      return false
      #endif
    }

    AsyncFunction("updateRunActivity") { (payload: LiveRunPayloadRecord) -> Bool in
      #if canImport(ActivityKit)
      guard #available(iOS 16.2, *) else {
        return false
      }
      guard let activity = Activity<RunActivityAttributes>.activities.first else {
        return false
      }

      let timerStart = payload.timerStartEpochMs > 0
        ? Date(timeIntervalSince1970: payload.timerStartEpochMs / 1000.0)
        : Date()

      let state = RunActivityAttributes.ContentState(
        distanceMeters: max(0, payload.distanceMeters),
        paceFormatted: payload.paceFormatted,
        timerStartDate: timerStart,
        elapsedSecondsWhenPaused: max(0, payload.elapsedSeconds),
        isPaused: payload.isPaused
      )

      await activity.update(ActivityContent(state: state, staleDate: nil))
      return true
      #else
      return false
      #endif
    }

    AsyncFunction("endRunActivity") { () -> Bool in
      #if canImport(ActivityKit)
      guard #available(iOS 16.2, *) else {
        return false
      }
      for activity in Activity<RunActivityAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      return true
      #else
      return false
      #endif
    }

    AsyncFunction("hasActiveRunActivity") { () -> Bool in
      #if canImport(ActivityKit)
      guard #available(iOS 16.2, *) else {
        return false
      }
      return !Activity<RunActivityAttributes>.activities.isEmpty
      #else
      return false
      #endif
    }
  }
}
