namespace Awurun.Api.Models;

public class UserRankedProfile
{
    public long Id { get; set; }
    public long UserId { get; set; }
    public int TotalXp { get; set; }
    public int CurrentLevel { get; set; } = 1;
    public int CompletedRankedRuns { get; set; }
    public int CompletedCuratedRoutesCount { get; set; }
    public int HardRunsCompleted { get; set; }
    public bool PaceWilliUnlocked { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public User User { get; set; } = null!;
}
