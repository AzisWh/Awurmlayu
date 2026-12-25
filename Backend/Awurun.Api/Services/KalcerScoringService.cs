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
                FramingFeedback: "Pelari belum terlihat di foto. Coba berdiri di tengah garis panduan lalu foto ulang.",
                Result: null);
        }

        if (analysis.PersonCount > 1)
        {
            return new KalcerScoringOutcome(
                IsValid: false,
                InvalidReason: "multiple_people",
                FramingFeedback: "Terdeteksi lebih dari 1 orang di foto. Kalcer Check khusus untuk 1 pelari saja, coba foto solo di tengah.",
                Result: null);
        }

        if (!analysis.IsFullBodyVisible)
        {
            var customHint = SanitizeCopy(analysis.FramingFeedback);
            var feedback = string.IsNullOrWhiteSpace(customHint)
                ? "Outfit dari kepala sampai sepatu belum terlihat penuh. Coba mundur sedikit supaya seluruh badan masuk garis panduan."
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
                "kalcer" => "Outfit race-day lengkap dari kepala sampai sepatu, siap jadi sorotan di Car Free Day.",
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
