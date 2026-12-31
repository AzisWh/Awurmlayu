import Foundation

#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.2, *)
public struct RunActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    public var distanceMeters: Double
    public var paceFormatted: String
    public var timerStartDate: Date
    public var elapsedSecondsWhenPaused: Int
    public var isPaused: Bool

    public init(
      distanceMeters: Double,
      paceFormatted: String,
      timerStartDate: Date,
      elapsedSecondsWhenPaused: Int,
      isPaused: Bool
    ) {
      self.distanceMeters = distanceMeters
      self.paceFormatted = paceFormatted
      self.timerStartDate = timerStartDate
      self.elapsedSecondsWhenPaused = elapsedSecondsWhenPaused
      self.isPaused = isPaused
    }

    public var distanceKm: Double {
      max(0, distanceMeters / 1000.0)
    }

    /// Two-decimal numeric string for Hero & Compact Leading (e.g. "2.42")
    public var distanceTwoDecimals: String {
      String(format: "%.2f", distanceKm)
    }

    /// One-decimal numeric string for Minimal Dynamic Island (e.g. "2.4")
    public var distanceOneDecimal: String {
      String(format: "%.1f", distanceKm)
    }

    public var distanceFormatted: String {
      String(format: "%.2f km", distanceKm)
    }

    public var distanceCompactShort: String {
      String(format: "%.1fk", distanceKm)
    }

    /// Strips "/km" suffix so the unit can be rendered separately in Archivo SemiBold 13pt
    public var paceValueOnly: String {
      let cleaned = paceFormatted
        .replacingOccurrences(of: " /km", with: "")
        .replacingOccurrences(of: "/km", with: "")
        .trimmingCharacters(in: .whitespacesAndNewlines)
      return cleaned.isEmpty ? "--:--" : cleaned
    }

    /// Filled slanted blocks out of 10 (each block = 100m within the current kilometer)
    public var kmProgressSegments: Int {
      let meters = max(0.0, distanceMeters)
      if meters < 1.0 {
        return 0
      }
      let remainder = meters.truncatingRemainder(dividingBy: 1000.0)
      if meters >= 1000.0 && remainder < 1.0 {
        return 10
      }
      return min(10, max(0, Int(floor(remainder / 100.0))))
    }

    public var isOverOneHour: Bool {
      if isPaused {
        return elapsedSecondsWhenPaused >= 3600
      }
      return Date().timeIntervalSince(timerStartDate) >= 3600
    }

    public var pausedDurationFormatted: String {
      let total = max(0, elapsedSecondsWhenPaused)
      let hours = total / 3600
      let mins = (total % 3600) / 60
      let secs = total % 60
      if hours > 0 {
        return String(format: "%d:%02d:%02d", hours, mins, secs)
      }
      return String(format: "%02d:%02d", mins, secs)
    }
  }

  public var runMode: String
  public var rankedTier: String?
  public var targetDistanceMeters: Double?

  public init(
    runMode: String,
    rankedTier: String? = nil,
    targetDistanceMeters: Double? = nil
  ) {
    self.runMode = runMode
    self.rankedTier = rankedTier
    self.targetDistanceMeters = targetDistanceMeters
  }

  public var isRanked: Bool {
    runMode.lowercased() == "ranked"
  }

  /// Header label in A Angka lomba Running state: "Classic run" or "Ranked · Hard"
  public var runningHeaderLabel: String {
    guard isRanked else {
      return "Classic run"
    }
    let tierRaw = (rankedTier ?? "beginner").lowercased()
    let tierName: String
    switch tierRaw {
    case "beginner":
      tierName = "Beginner"
    case "medium":
      tierName = "Medium"
    case "hard":
      tierName = "Hard"
    case "pace_willi":
      tierName = "Pace Willi"
    default:
      tierName = tierRaw.capitalized
    }
    return "Ranked · \(tierName)"
  }

  public var modeBadgeLabel: String {
    runningHeaderLabel.uppercased()
  }

  public func progressRatio(distanceMeters: Double) -> Double? {
    guard isRanked, let target = targetDistanceMeters, target > 0 else {
      return nil
    }
    return min(1.0, max(0.0, distanceMeters / target))
  }

  public var targetKmFormatted: String? {
    guard let target = targetDistanceMeters, target > 0 else {
      return nil
    }
    return String(format: "%.1f km", target / 1000.0)
  }
}
#endif
