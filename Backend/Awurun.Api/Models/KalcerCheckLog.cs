namespace Awurun.Api.Models;

public class KalcerCheckLog
{
    public long Id { get; set; }
    public long UserId { get; set; }
    public long ActivityId { get; set; }
    public bool IsValid { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User User { get; set; } = null!;
    public RunningActivity Activity { get; set; } = null!;
}
