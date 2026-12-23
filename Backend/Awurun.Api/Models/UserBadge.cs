namespace Awurun.Api.Models;

public class UserBadge
{
    public long Id { get; set; }
    public long UserId { get; set; }
    public string BadgeCode { get; set; } = string.Empty;
    public string BadgeName { get; set; } = string.Empty;
    public RankedTier? Tier { get; set; }
    public DateTime EarnedAt { get; set; } = DateTime.UtcNow;
    public long? ActivityId { get; set; }

    public User User { get; set; } = null!;
    public RunningActivity? Activity { get; set; }
}
