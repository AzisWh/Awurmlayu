import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

// MARK: - PlayOn Primitives Palette (Figma: Dynamic Island / A Angka lomba)
private let diBlack = Color.black
private let ink900 = Color(red: 24 / 255, green: 23 / 255, blue: 21 / 255)       // #181715
private let ink750 = Color(red: 50 / 255, green: 47 / 255, blue: 40 / 255)       // #322F28
private let ink600 = Color(red: 90 / 255, green: 85 / 255, blue: 72 / 255)       // #5A5548
private let orange500 = Color(red: 255 / 255, green: 90 / 255, blue: 31 / 255)   // #FF5A1F
private let sand50 = Color(red: 244 / 255, green: 239 / 255, blue: 228 / 255)    // #F4EFE4
private let sand400 = Color(red: 179 / 255, green: 172 / 255, blue: 157 / 255)   // #B3AC9D

// MARK: - Bundled Archivo Font PostScript Names
private enum PlayOnFont {
  static func displayBlack(_ size: CGFloat) -> Font {
    .custom("ArchivoExtraCondensed-BlackItalic", size: size)
  }

  static func displayExtraBold(_ size: CGFloat) -> Font {
    .custom("ArchivoExtraCondensed-ExtraBoldItalic", size: size)
  }

  static func bodySemiBold(_ size: CGFloat) -> Font {
    .custom("Archivo-SemiBold", size: size)
  }
}

private let recordRunURL = URL(string: "playon://record-run")!
private let finishRunURL = URL(string: "playon://record-run?action=finish")!

// MARK: - Custom Slanted Vector Shapes
private struct SlantedBarShape: Shape {
  var skew: CGFloat = 3.2

  func path(in rect: CGRect) -> Path {
    let offset = min(skew, rect.width * 0.35)
    var path = Path()
    path.move(to: CGPoint(x: rect.minX + offset, y: rect.minY))
    path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
    path.addLine(to: CGPoint(x: rect.maxX - offset, y: rect.maxY))
    path.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
    path.closeSubpath()
    return path
  }
}

// MARK: - Widget Configuration
@available(iOS 17.0, *)
struct RunLiveActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: RunActivityAttributes.self) { context in
      // Lock Screen Banner (371 x 160 max, bg ink/900 #181715, concentric bottom button radius 14pt)
      LockScreenAngkaLombaView(context: context)
        .activityBackgroundTint(ink900)
        .activitySystemActionForegroundColor(sand50)
        .widgetURL(recordRunURL)
    } dynamicIsland: { context in
      DynamicIsland {
        // Expanded Leading: Status Mark + Mode Label ("Classic run" / "Ranked · Hard" / "Paused")
        DynamicIslandExpandedRegion(.leading) {
          StatusHeaderLabel(
            isPaused: context.state.isPaused,
            runningLabel: context.attributes.runningHeaderLabel
          )
          .padding(.leading, 8)
          .padding(.top, 2)
        }

        // Expanded Trailing: Native Ticking Timer (28pt ExtraBold Italic)
        DynamicIslandExpandedRegion(.trailing) {
          TimerText(
            state: context.state,
            fontSize: 28,
            maxWidth: 96
          )
          .padding(.trailing, 8)
          .padding(.top, 0)
        }

        // Expanded Bottom: Hero Distance + Pace + 10-Segment 100m Bar + Concentric Actions
        DynamicIslandExpandedRegion(.bottom) {
          VStack(spacing: 8) {
            MetricsRow(state: context.state)
              .padding(.horizontal, 12)

            KmProgressBar(filledSegments: context.state.kmProgressSegments)
              .padding(.horizontal, 12)

            ConcentricActionsRow(
              isPaused: context.state.isPaused,
              outerBottomRadius: 32
            )
            .padding(.top, 2)
          }
          .padding(.bottom, 2)
        }
      } compactLeading: {
        // Compact Leading: 2.42 in orange/500 20pt ExtraBold Italic
        Text(context.state.distanceTwoDecimals)
          .font(PlayOnFont.displayExtraBold(20))
          .monospacedDigit()
          .foregroundColor(orange500)
          .lineLimit(1)
          .minimumScaleFactor(0.78)
          .padding(.leading, 4)
      } compactTrailing: {
        // Compact Trailing: Live timer 18:24 in sand/50 20pt (15pt past 1 hour)
        TimerText(
          state: context.state,
          fontSize: context.state.isOverOneHour ? 15 : 20,
          maxWidth: 54
        )
        .padding(.trailing, 4)
      } minimal: {
        // Minimal: 2.4 in orange/500 17pt ExtraBold Italic
        Text(context.state.distanceOneDecimal)
          .font(PlayOnFont.displayExtraBold(17))
          .monospacedDigit()
          .foregroundColor(orange500)
          .lineLimit(1)
          .minimumScaleFactor(0.72)
      }
      .widgetURL(recordRunURL)
      .keylineTint(orange500)
    }
  }
}

// MARK: - Lock Screen View
@available(iOS 17.0, *)
private struct LockScreenAngkaLombaView: View {
  let context: ActivityViewContext<RunActivityAttributes>

  var body: some View {
    VStack(spacing: 0) {
      // Top Row (Status + Timer)
      HStack(alignment: .center) {
        StatusHeaderLabel(
          isPaused: context.state.isPaused,
          runningLabel: context.attributes.runningHeaderLabel
        )
        Spacer(minLength: 8)
        TimerText(
          state: context.state,
          fontSize: 28,
          maxWidth: 110
        )
      }
      .padding(.horizontal, 24)
      .padding(.top, 12)

      // Metrics Row (Hero Distance + Pace)
      MetricsRow(state: context.state)
        .padding(.horizontal, 24)
        .padding(.top, 4)

      // 10-Segment Slanted Km Progress Bar (100m per block)
      KmProgressBar(filledSegments: context.state.kmProgressSegments)
        .padding(.horizontal, 24)
        .padding(.top, 7)

      // Concentric Actions (Pause when Running; Resume + Finish when Paused)
      ConcentricActionsRow(
        isPaused: context.state.isPaused,
        outerBottomRadius: 14
      )
      .padding(.horizontal, 12)
      .padding(.top, 10)
      .padding(.bottom, 12)
    }
    .background(ink900)
  }
}

// MARK: - Subviews
@available(iOS 17.0, *)
private struct StatusHeaderLabel: View {
  let isPaused: Bool
  let runningLabel: String

  var body: some View {
    HStack(spacing: 7) {
      if isPaused {
        Image(systemName: "pause.fill")
          .font(.system(size: 12, weight: .black))
          .foregroundColor(sand50)
      } else {
        SlantedBarShape(skew: 2.6)
          .fill(orange500)
          .frame(width: 11, height: 13)
      }

      Text(isPaused ? "Paused" : runningLabel)
        .font(PlayOnFont.displayExtraBold(18))
        .foregroundColor(sand50)
        .lineLimit(1)
        .minimumScaleFactor(0.85)
    }
  }
}

@available(iOS 17.0, *)
private struct TimerText: View {
  let state: RunActivityAttributes.ContentState
  let fontSize: CGFloat
  let maxWidth: CGFloat

  var body: some View {
    Group {
      if state.isPaused {
        Text(state.pausedDurationFormatted)
      } else {
        Text(timerInterval: state.timerStartDate...Date.distantFuture, countsDown: false)
      }
    }
    .font(PlayOnFont.displayExtraBold(fontSize))
    .monospacedDigit()
    .foregroundColor(sand50)
    .multilineTextAlignment(.trailing)
    .lineLimit(1)
    .minimumScaleFactor(0.72)
    .frame(maxWidth: maxWidth, alignment: .trailing)
  }
}

@available(iOS 17.0, *)
private struct MetricsRow: View {
  let state: RunActivityAttributes.ContentState

  var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: 8) {
      // Hero Distance: 2.42 (58pt Black Italic, orange/500) + km (13pt SemiBold, sand/400)
      HStack(alignment: .firstTextBaseline, spacing: 4) {
        Text(state.distanceTwoDecimals)
          .font(PlayOnFont.displayBlack(54))
          .kerning(-0.5)
          .monospacedDigit()
          .foregroundColor(orange500)
          .lineLimit(1)
          .minimumScaleFactor(0.75)

        Text("km")
          .font(PlayOnFont.bodySemiBold(13))
          .foregroundColor(sand400)
      }

      Spacer(minLength: 8)

      // Pace: 7:36 (34pt ExtraBold Italic, sand/50) + /km (13pt SemiBold, sand/400)
      HStack(alignment: .firstTextBaseline, spacing: 3) {
        Text(state.paceValueOnly)
          .font(PlayOnFont.displayExtraBold(34))
          .monospacedDigit()
          .foregroundColor(sand50)
          .lineLimit(1)
          .minimumScaleFactor(0.8)

        Text("/km")
          .font(PlayOnFont.bodySemiBold(13))
          .foregroundColor(sand400)
      }
    }
  }
}

@available(iOS 17.0, *)
private struct KmProgressBar: View {
  let filledSegments: Int

  var body: some View {
    HStack(spacing: 2) {
      ForEach(0..<10, id: \.self) { index in
        SlantedBarShape(skew: 3.0)
          .fill(index < filledSegments ? orange500 : ink600)
          .frame(maxWidth: .infinity)
          .frame(height: 7)
      }
    }
  }
}

@available(iOS 17.0, *)
private struct ConcentricActionsRow: View {
  let isPaused: Bool
  let outerBottomRadius: CGFloat

  private let innerRadius: CGFloat = 6

  var body: some View {
    if isPaused {
      HStack(spacing: 6) {
        // Left: Resume (orange/500 bg, ink/900 label) — runs in background via LiveActivityIntent
        Button(intent: TogglePauseRunIntent()) {
          HStack(spacing: 7) {
            Image(systemName: "play.fill")
              .font(.system(size: 13, weight: .bold))
            Text("Resume")
              .font(PlayOnFont.displayExtraBold(19))
          }
          .foregroundColor(ink900)
          .frame(maxWidth: .infinity)
          .frame(height: 36)
          .background(orange500)
          .clipShape(
            UnevenRoundedRectangle(
              topLeadingRadius: innerRadius,
              bottomLeadingRadius: outerBottomRadius,
              bottomTrailingRadius: innerRadius,
              topTrailingRadius: innerRadius,
              style: .continuous
            )
          )
        }
        .buttonStyle(.plain)

        // Right: Finish (ink/750 bg, sand/50 label) — opens PlayOn Finish & Save modal
        Link(destination: finishRunURL) {
          HStack(spacing: 7) {
            Image(systemName: "flag.fill")
              .font(.system(size: 13, weight: .bold))
            Text("Finish")
              .font(PlayOnFont.displayExtraBold(19))
          }
          .foregroundColor(sand50)
          .frame(maxWidth: .infinity)
          .frame(height: 36)
          .background(ink750)
          .clipShape(
            UnevenRoundedRectangle(
              topLeadingRadius: innerRadius,
              bottomLeadingRadius: innerRadius,
              bottomTrailingRadius: outerBottomRadius,
              topTrailingRadius: innerRadius,
              style: .continuous
            )
          )
        }
      }
    } else {
      // Running state: Single full-width Pause button (sand/50 bg, ink/900 label)
      Button(intent: TogglePauseRunIntent()) {
        HStack(spacing: 8) {
          Image(systemName: "pause.fill")
            .font(.system(size: 13, weight: .bold))
          Text("Pause")
            .font(PlayOnFont.displayExtraBold(19))
        }
        .foregroundColor(ink900)
        .frame(maxWidth: .infinity)
        .frame(height: 36)
        .background(sand50)
        .clipShape(
          UnevenRoundedRectangle(
            topLeadingRadius: innerRadius,
            bottomLeadingRadius: outerBottomRadius,
            bottomTrailingRadius: outerBottomRadius,
            topTrailingRadius: innerRadius,
            style: .continuous
          )
        )
      }
      .buttonStyle(.plain)
    }
  }
}
