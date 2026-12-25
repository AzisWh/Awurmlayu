using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;

namespace Awurun.Api.DTOs;

public record KalcerBreakdownItemDto(
    string Code,
    string Label,
    int Points
);

public record KalcerResultDto(
    string Verdict,
    string TierLabel,
    int Score,
    IReadOnlyList<KalcerBreakdownItemDto> Breakdown,
    string RoastComment,
    string UpgradeTip,
    DateTime CheckedAt
);

public record KalcerCheckResponse(
    bool IsValid,
    string? InvalidReason,
    string? FramingFeedback,
    KalcerResultDto? Result,
    int ChecksUsedOnActivity,
    int MaxChecksPerActivity,
    int DailyChecksRemaining
);

public class KalcerCheckFormRequest
{
    [Required, FromForm(Name = "photo")]
    public IFormFile Photo { get; set; } = null!;
}

public record KalcerCheckBase64Request(
    string PhotoBase64,
    string? MimeType = "image/jpeg"
);
