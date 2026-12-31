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

    private const int FullCoreMaxPoints = 25 + 18 + 18; // shoes (25) + top (18) + bottom (18)
    private const double PartialFrameWeight = 0.90;

    public static KalcerScoringOutcome Evaluate(GeminiKalcerAnalysis analysis, DateTime checkedAtUtc)
    {
        var shoeType = NormalizeToken(analysis.ShoeType);
        var topType = NormalizeToken(analysis.TopType);
        var bottomType = NormalizeToken(analysis.BottomType);

        var hasAnyClothingSlot =
            (shoeType != string.Empty && shoeType != "not_visible")
            || (topType != string.Empty && topType != "not_visible")
            || (bottomType != string.Empty && bottomType != "not_visible");

        var hasAnyAccessory =
            analysis.HasSportSunglasses
            || analysis.HasRunningCapOrHeadband
            || analysis.HasHydrationVestOrBelt
            || analysis.HasSportsWatch
            || analysis.HasCrewRunningSocks;

        // Step 1: Rate whatever outfit/gear is scanned.
        // Only reject when literally no outfit or gear is visible in the photo.
        if (!analysis.IsOutfitVisible && !hasAnyClothingSlot && !hasAnyAccessory)
        {
            var customHint = SanitizeCopy(analysis.FramingFeedback);
            if (analysis.PersonCount <= 0)
            {
                var noPersonFeedback = string.IsNullOrWhiteSpace(customHint)
                    ? "Outfit lari belum terlihat di foto. Coba arahkan kamera ke baju atau outfit lari kamu lalu foto ulang."
                    : customHint;

                return new KalcerScoringOutcome(
                    IsValid: false,
                    InvalidReason: "no_person",
                    FramingFeedback: noPersonFeedback,
                    Result: null);
            }

            var noOutfitFeedback = string.IsNullOrWhiteSpace(customHint)
                ? "Outfit belum terlihat jelas di foto. Coba arahkan kamera ke bagian badan atau outfit lari kamu lalu foto ulang."
                : customHint;

            return new KalcerScoringOutcome(
                IsValid: false,
                InvalidReason: "no_outfit",
                FramingFeedback: noOutfitFeedback,
                Result: null);
        }

        // Step 2: Deterministic C# scoring (capped at 100)
        // Tracks visible core clothing slots so body-only or body-to-shoes shots are scored fairly.
        var breakdown = new List<KalcerBreakdownItemDto>();
        var coreEarned = 0;
        var corePossible = 0;

        if (shoeType != "not_visible")
        {
            corePossible += 25;
            switch (shoeType)
            {
                case "high_stack_or_carbon":
                    breakdown.Add(new KalcerBreakdownItemDto("high_stack_shoes", "High-Stack Shoes", 25));
                    coreEarned += 25;
                    break;
                case "running_shoes":
                    breakdown.Add(new KalcerBreakdownItemDto("running_shoes", "Running Shoes", 15));
                    coreEarned += 15;
                    break;
            }
        }

        if (topType != "not_visible")
        {
            corePossible += 18;
            switch (topType)
            {
                case "singlet":
                    breakdown.Add(new KalcerBreakdownItemDto("singlet", "Running Singlet", 18));
                    coreEarned += 18;
                    break;
                case "technical_jersey":
                    breakdown.Add(new KalcerBreakdownItemDto("tech_jersey", "Tech Jersey", 12));
                    coreEarned += 12;
                    break;
            }
        }

        if (bottomType != "not_visible")
        {
            corePossible += 18;
            switch (bottomType)
            {
                case "split_shorts_or_half_tights":
                    breakdown.Add(new KalcerBreakdownItemDto("half_tights", "Half-Tights / Split Shorts", 18));
                    coreEarned += 18;
                    break;
                case "running_shorts":
                    breakdown.Add(new KalcerBreakdownItemDto("running_shorts", "Running Shorts", 12));
                    coreEarned += 12;
                    break;
            }
        }

        var total = coreEarned;

        // Fair scaling for partial-body photos (e.g. upper body only or body-to-knees without shoes):
        // only scales when the visible clothing itself is actual running gear (casual clothes earn 0).
        if (corePossible > 0 && corePossible < FullCoreMaxPoints && coreEarned > 0)
        {
            var missingCoreMax = FullCoreMaxPoints - corePossible;
            var coreRatio = (double)coreEarned / corePossible;
            var partialFrameAdjustment = (int)Math.Round(
                missingCoreMax * coreRatio * PartialFrameWeight,
                MidpointRounding.AwayFromZero);
            total += partialFrameAdjustment;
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
                "kalcer" => "Outfit lari sudah niat dan rapi banget, siap jadi sorotan di Car Free Day.",
                "almost_kalcer" => "Setelan lari sudah rapi dan niat, tinggal tambah satu aksesori biar makin kalcer.",
                _ => "Nol gaya kalcer, seratus persen niat mlayu di aspal."
            };
        }

        var tip = SanitizeCopy(analysis.UpgradeTip);
        if (string.IsNullOrWhiteSpace(tip))
        {
            tip = verdict == "kalcer"
                ? "Pertahankan padu padan warna dan coba rotasi singlet balap biar makin maksimal."
                : "Coba tambah kacamata lari atau singlet tipis supaya skor Kalcer langsung naik.";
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
