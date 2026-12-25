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

    public var distanceFormatted: String {
      String(format: "%.2f km", distanceKm)
    }

    public var distanceCompactShort: String {
      String(format: "%.1fk", distanceKm)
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

  public var modeBadgeLabel: String {
    guard isRanked else {
      return "CLASSIC"
    }
    let tierRaw = (rankedTier ?? "beginner").lowercased()
    let tierLabel: String
    switch tierRaw {
    case "beginner":
      tierLabel = "BEGINNER"
    case "medium":
      tierLabel = "MEDIUM"
    case "hard":
      tierLabel = "HARD"
    case "pace_willi":
      tierLabel = "PACE WILLI"
    default:
      tierLabel = tierRaw.uppercased()
    }
    return "RANKED · \(tierLabel)"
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
