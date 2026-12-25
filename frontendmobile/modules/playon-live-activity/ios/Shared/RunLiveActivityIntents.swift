import Foundation

public extension Notification.Name {
  static let playonRunAction = Notification.Name("com.playon.dev.RunActivityAction")
}

#if canImport(AppIntents)
import AppIntents

/// Runs directly inside the Main App process in the background (no App Groups required).
@available(iOS 17.0, *)
public struct TogglePauseRunIntent: LiveActivityIntent {
  public static var title: LocalizedStringResource = "Pause or Resume Run"
  public static var description = IntentDescription("Pauses or resumes your active PlayOn GPS run in the background.")
  public static var openAppWhenRun: Bool = false

  public init() {}

  public func perform() async throws -> some IntentResult {
    await MainActor.run {
      NotificationCenter.default.post(
        name: .playonRunAction,
        object: nil,
        userInfo: ["action": "toggle_pause"]
      )
    }
    return .result()
  }
}

/// Brings PlayOn to the foreground and triggers the Finish & Save confirmation modal.
@available(iOS 17.0, *)
public struct FinishRunIntent: LiveActivityIntent {
  public static var title: LocalizedStringResource = "Finish Run"
  public static var description = IntentDescription("Opens PlayOn to finish and save your active GPS run.")
  public static var openAppWhenRun: Bool = true

  public init() {}

  public func perform() async throws -> some IntentResult {
    await MainActor.run {
      NotificationCenter.default.post(
        name: .playonRunAction,
        object: nil,
        userInfo: ["action": "finish"]
      )
    }
    return .result()
  }
}
#endif
