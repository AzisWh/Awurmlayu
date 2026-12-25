import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

// PlayOn Athletic Palette
private let playonObsidian = Color(red: 24 / 255, green: 23 / 255, blue: 21 / 255)
private let playonSurface = Color(red: 37 / 255, green: 35 / 255, blue: 31 / 255)
private let playonOrange = Color(red: 255 / 255, green: 90 / 255, blue: 31 / 255)
private let playonLime = Color(red: 184 / 255, green: 242 / 255, blue: 44 / 255)
private let playonBone = Color(red: 244 / 255, green: 239 / 255, blue: 228 / 255)
private let playonMuted = Color(red: 179 / 255, green: 172 / 255, blue: 157 / 255)

private let recordRunURL = URL(string: "playon://record-run")!
private let finishRunURL = URL(string: "playon://record-run?action=finish")!

@available(iOS 17.0, *)
struct RunLiveActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: RunActivityAttributes.self) { context in
      // Lock Screen / Notification Center Banner
      LockScreenRunBannerView(context: context)
        .activityBackgroundTint(playonObsidian)
        .activitySystemActionForegroundColor(playonBone)
        .widgetURL(recordRunURL)
    } dynamicIsland: { context in
      DynamicIsland {
        // Expanded Leading: Mode Badge
        DynamicIslandExpandedRegion(.leading) {
          HStack(spacing: 5) {
            Image(systemName: context.attributes.isRanked ? "trophy.fill" : "figure.run")
              .font(.system(size: 11, weight: .bold))
              .foregroundColor(playonOrange)
            Text(context.attributes.modeBadgeLabel)
              .font(.system(size: 11, weight: .heavy))
              .foregroundColor(playonBone)
              .lineLimit(1)
          }
          .padding(.leading, 4)
        }

        // Expanded Trailing: Status Pill
        DynamicIslandExpandedRegion(.trailing) {
          StatusBadge(isPaused: context.state.isPaused)
            .padding(.trailing, 4)
        }

        // Expanded Center: Live Telemetry + Optional Ranked Progress
        DynamicIslandExpandedRegion(.center) {
          VStack(spacing: 8) {
            MetricsStrip(state: context.state)
            if let progress = context.attributes.progressRatio(distanceMeters: context.state.distanceMeters),
               let targetLabel = context.attributes.targetKmFormatted {
              RankedProgressBarView(
                progress: progress,
                currentKm: context.state.distanceKm,
                targetLabel: targetLabel
              )
            }
          }
          .padding(.top, 2)
        }

        // Expanded Bottom: Interactive Background Pause/Resume + Open-App Finish
        DynamicIslandExpandedRegion(.bottom) {
          ActionButtonsRow(isPaused: context.state.isPaused)
            .padding(.top, 4)
        }
      } compactLeading: {
        // Compact Leading: Runner icon + Distance (e.g. 4.25 km)
        HStack(spacing: 4) {
          Image(systemName: "figure.run")
            .font(.system(size: 12, weight: .bold))
            .foregroundColor(context.state.isPaused ? playonOrange : playonLime)
          Text(context.state.distanceFormatted)
            .font(.system(size: 13, weight: .bold))
            .monospacedDigit()
            .foregroundColor(playonBone)
        }
      } compactTrailing: {
        // Compact Trailing: Pace (e.g. 5:12/km) or PAUSED
        if context.state.isPaused {
          Text("PAUSED")
            .font(.system(size: 11, weight: .heavy))
            .foregroundColor(playonOrange)
        } else {
          Text(context.state.paceFormatted)
            .font(.system(size: 13, weight: .bold))
            .monospacedDigit()
            .foregroundColor(playonOrange)
        }
      } minimal: {
        // Minimal Island: Runner icon + compact distance (4.2k)
        VStack(spacing: 0) {
          Image(systemName: "figure.run")
            .font(.system(size: 10, weight: .bold))
            .foregroundColor(context.state.isPaused ? playonOrange : playonLime)
          Text(context.state.distanceCompactShort)
            .font(.system(size: 9, weight: .heavy))
            .monospacedDigit()
            .foregroundColor(playonBone)
        }
      }
      .widgetURL(recordRunURL)
      .keylineTint(playonOrange)
    }
  }
}

@available(iOS 17.0, *)
private struct LockScreenRunBannerView: View {
  let context: ActivityViewContext<RunActivityAttributes>

  var body: some View {
    VStack(spacing: 12) {
      HStack {
        HStack(spacing: 6) {
          Image(systemName: context.attributes.isRanked ? "trophy.fill" : "figure.run")
            .font(.system(size: 12, weight: .bold))
            .foregroundColor(playonOrange)
          Text(context.attributes.modeBadgeLabel)
            .font(.system(size: 12, weight: .heavy))
            .tracking(0.4)
            .foregroundColor(playonBone)
        }
        Spacer()
        StatusBadge(isPaused: context.state.isPaused)
      }

      MetricsStrip(state: context.state)

      if let progress = context.attributes.progressRatio(distanceMeters: context.state.distanceMeters),
         let targetLabel = context.attributes.targetKmFormatted {
        RankedProgressBarView(
          progress: progress,
          currentKm: context.state.distanceKm,
          targetLabel: targetLabel
        )
      }

      ActionButtonsRow(isPaused: context.state.isPaused)
    }
    .padding(16)
    .background(playonObsidian)
  }
}

@available(iOS 17.0, *)
private struct StatusBadge: View {
  let isPaused: Bool

  var body: some View {
    Text(isPaused ? "PAUSED" : "RUNNING")
      .font(.system(size: 10, weight: .heavy))
      .tracking(0.5)
      .foregroundColor(playonObsidian)
      .padding(.horizontal, 8)
      .padding(.vertical, 3)
      .background(isPaused ? playonOrange : playonLime)
      .clipShape(RoundedRectangle(cornerRadius: 5, style: .continuous))
  }
}

@available(iOS 17.0, *)
private struct MetricsStrip: View {
  let state: RunActivityAttributes.ContentState

  var body: some View {
    HStack(spacing: 0) {
      VStack(alignment: .leading, spacing: 2) {
        Text("DISTANCE")
          .font(.system(size: 9, weight: .bold))
          .tracking(0.6)
          .foregroundColor(playonMuted)
        Text(state.distanceFormatted)
          .font(.system(size: 17, weight: .heavy))
          .monospacedDigit()
          .foregroundColor(playonBone)
          .lineLimit(1)
          .minimumScaleFactor(0.8)
      }
      .frame(maxWidth: .infinity, alignment: .leading)

      VStack(alignment: .leading, spacing: 2) {
        Text("PACE")
          .font(.system(size: 9, weight: .bold))
          .tracking(0.6)
          .foregroundColor(playonMuted)
        Text(state.paceFormatted)
          .font(.system(size: 17, weight: .heavy))
          .monospacedDigit()
          .foregroundColor(playonOrange)
          .lineLimit(1)
          .minimumScaleFactor(0.8)
      }
      .frame(maxWidth: .infinity, alignment: .leading)

      VStack(alignment: .trailing, spacing: 2) {
        Text("TIME")
          .font(.system(size: 9, weight: .bold))
          .tracking(0.6)
          .foregroundColor(playonMuted)
        if state.isPaused {
          Text(state.pausedDurationFormatted)
            .font(.system(size: 17, weight: .heavy))
            .monospacedDigit()
            .foregroundColor(playonMuted)
            .lineLimit(1)
        } else {
          Text(timerInterval: state.timerStartDate...Date.distantFuture, countsDown: false)
            .font(.system(size: 17, weight: .heavy))
            .monospacedDigit()
            .foregroundColor(playonBone)
            .multilineTextAlignment(.trailing)
            .lineLimit(1)
        }
      }
      .frame(maxWidth: .infinity, alignment: .trailing)
    }
  }
}

@available(iOS 17.0, *)
private struct RankedProgressBarView: View {
  let progress: Double
  let currentKm: Double
  let targetLabel: String

  var body: some View {
    VStack(spacing: 4) {
      HStack {
        Text("TARGET PROGRESS")
          .font(.system(size: 9, weight: .bold))
          .tracking(0.5)
          .foregroundColor(playonMuted)
        Spacer()
        Text(String(format: "%.2f / %@", currentKm, targetLabel))
          .font(.system(size: 10, weight: .bold))
          .monospacedDigit()
          .foregroundColor(playonBone)
      }

      GeometryReader { geo in
        ZStack(alignment: .leading) {
          RoundedRectangle(cornerRadius: 3, style: .continuous)
            .fill(playonSurface)
            .frame(height: 6)
          RoundedRectangle(cornerRadius: 3, style: .continuous)
            .fill(playonOrange)
            .frame(width: max(6, geo.size.width * CGFloat(progress)), height: 6)
        }
      }
      .frame(height: 6)
    }
  }
}

@available(iOS 17.0, *)
private struct ActionButtonsRow: View {
  let isPaused: Bool

  var body: some View {
    HStack(spacing: 10) {
      // Background Pause / Resume button via iOS 17 LiveActivityIntent (openAppWhenRun = false)
      Button(intent: TogglePauseRunIntent()) {
        HStack(spacing: 6) {
          Image(systemName: isPaused ? "play.fill" : "pause.fill")
            .font(.system(size: 12, weight: .bold))
          Text(isPaused ? "Resume" : "Pause")
            .font(.system(size: 13, weight: .bold))
        }
        .foregroundColor(isPaused ? playonObsidian : playonBone)
        .frame(maxWidth: .infinity)
        .padding(.vertical, 9)
        .background(isPaused ? playonLime : playonSurface)
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
      }
      .buttonStyle(.plain)

      // Finish button opens PlayOn directly into RecordRunScreen Finish & Save modal
      Link(destination: finishRunURL) {
        HStack(spacing: 6) {
          Image(systemName: "flag.checkered")
            .font(.system(size: 12, weight: .bold))
          Text("Finish")
            .font(.system(size: 13, weight: .bold))
        }
        .foregroundColor(playonObsidian)
        .frame(maxWidth: .infinity)
        .padding(.vertical, 9)
        .background(playonOrange)
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
      }
    }
  }
}
