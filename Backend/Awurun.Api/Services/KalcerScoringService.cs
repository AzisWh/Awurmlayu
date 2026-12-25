using Awurun.Api.DTOs;

namespace Awurun.Api.Services;

public record KalcerScoringOutcome(
    bool IsValid,
    string? InvalidReason,
    string? FramingFeedback,
    KalcerResultDto? Result
);

public static class KalcerScoringService
{
    public const int MaxScore = 100;

    public static KalcerScoringOutcome Evaluate(GeminiKalcerAnalysis analysis, DateTime checkedAtUtc)
    {
        // Step 1: Solo full-body validation gate
        if (analysis.PersonCount <= 0)
        {
            return new KalcerScoringOutcome(
                IsValid: false,
                InvalidReason: "no_person",
                FramingFeedback: "We couldn't spot a runner in the photo. Step into the center outline and try again.",
                Result: null);
        }

        if (analysis.PersonCount > 1)
        {
            return new KalcerScoringOutcome(
                IsValid: false,
                InvalidReason: "multiple_people",
                FramingFeedback: "More than one person is in the frame. Kalcer Check is for 1 runner at a time, so take a solo shot in the center.",
                Result: null);
        }

        if (!analysis.IsFullBodyVisible)
        {
            var customHint = SanitizeCopy(analysis.FramingFeedback);
            var feedback = string.IsNullOrWhiteSpace(customHint)
                ? "We can't see your full outfit from head to shoes. Step back a bit so your whole body fits inside the outline."
                : customHint;

            return new KalcerScoringOutcome(
                IsValid: false,
                InvalidReason: "not_full_body",
                FramingFeedback: feedback,
                Result: null);
        }

        // Step 2: Deterministic C# scoring (capped at 100)
        var breakdown = new List<KalcerBreakdownItemDto>();
        var total = 0;

        var shoeType = NormalizeToken(analysis.ShoeType);
        switch (shoeType)
        {
            case "high_stack_or_carbon":
                breakdown.Add(new KalcerBreakdownItemDto("high_stack_shoes", "High-Stack Shoes", 25));
                total += 25;
                break;
            case "running_shoes":
                breakdown.Add(new KalcerBreakdownItemDto("running_shoes", "Running Shoes", 15));
                total += 15;
                break;
        }

        var topType = NormalizeToken(analysis.TopType);
        switch (topType)
        {
            case "singlet":
                breakdown.Add(new KalcerBreakdownItemDto("singlet", "Running Singlet", 18));
                total += 18;
                break;
            case "technical_jersey":
                breakdown.Add(new KalcerBreakdownItemDto("tech_jersey", "Tech Jersey", 12));
                total += 12;
                break;
        }

        var bottomType = NormalizeToken(analysis.BottomType);
        switch (bottomType)
        {
            case "split_shorts_or_half_tights":
                breakdown.Add(new KalcerBreakdownItemDto("half_tights", "Half-Tights / Split Shorts", 18));
                total += 18;
                break;
            case "running_shorts":
                breakdown.Add(new KalcerBreakdownItemDto("running_shorts", "Running Shorts", 12));
                total += 12;
                break;
        }

        if (analysis.HasSportSunglasses)
        {
            breakdown.Add(new KalcerBreakdownItemDto("sport_shades", "Sport Shades", 15));
            total += 15;
        }

        if (analysis.HasRunningCapOrHeadband)
        {
            breakdown.Add(new KalcerBreakdownItemDto("running_cap", "Running Cap / Visor", 10));
            total += 10;
        }

        if (analysis.HasHydrationVestOrBelt)
        {
            breakdown.Add(new KalcerBreakdownItemDto("hydration_gear", "Hydration Gear", 10));
            total += 10;
        }

        if (analysis.HasSportsWatch)
        {
            breakdown.Add(new KalcerBreakdownItemDto("gps_watch", "GPS Watch", 8));
            total += 8;
        }

        if (analysis.HasCrewRunningSocks)
        {
            breakdown.Add(new KalcerBreakdownItemDto("crew_socks", "Crew Running Socks", 6));
            total += 6;
        }

        var colorPoints = Math.Clamp(analysis.OutfitColorCoordination, 1, 10);
        breakdown.Add(new KalcerBreakdownItemDto("color_drip", "Color Drip", colorPoints));
        total += colorPoints;

        var finalScore = Math.Clamp(total, 0, MaxScore);

        var (verdict, tierLabel) = finalScore switch
        {
            >= 70 => ("kalcer", "Certified Kalcer Runner"),
            >= 45 => ("almost_kalcer", "Semi-Kalcer"),
            _ => ("not_kalcer", "Pure Mlayu, Zero Kalcer")
        };

        var roast = SanitizeCopy(analysis.RoastComment);
        if (string.IsNullOrWhiteSpace(roast))
        {
            roast = verdict switch
            {
                "kalcer" => "Proper race-day kit from head to toe, ready for the Sunday morning crowd.",
                "almost_kalcer" => "Solid running rotation with room for one more standout accessory.",
                _ => "Zero hype gear, 100% pure mlayu energy on the asphalt."
            };
        }

        var tip = SanitizeCopy(analysis.UpgradeTip);
        if (string.IsNullOrWhiteSpace(tip))
        {
            tip = verdict == "kalcer"
                ? "Keep the color coordination sharp and rotate in a racing singlet for peak look."
                : "Try adding sport sunglasses or a lightweight running singlet to boost your Kalcer score.";
        }

        var result = new KalcerResultDto(
            Verdict: verdict,
            TierLabel: tierLabel,
            Score: finalScore,
            Breakdown: breakdown,
            RoastComment: roast,
            UpgradeTip: tip,
            CheckedAt: DateTime.SpecifyKind(checkedAtUtc, DateTimeKind.Utc));

        return new KalcerScoringOutcome(
            IsValid: true,
            InvalidReason: null,
            FramingFeedback: null,
            Result: result);
    }

    private static string NormalizeToken(string? raw) =>
        string.IsNullOrWhiteSpace(raw) ? string.Empty : raw.Trim().ToLowerInvariant();

    private static string SanitizeCopy(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return string.Empty;
        }

        // Replace em-dashes with commas/periods for clean editorial copy
        var cleaned = raw
            .Replace("\u2014", ", ")
            .Replace("\u2013", "-")
            .Trim();

        // Collapse accidental double spaces
        while (cleaned.Contains("  ", StringComparison.Ordinal))
        {
            cleaned = cleaned.Replace("  ", " ", StringComparison.Ordinal);
        }

        return cleaned;
    }
}
