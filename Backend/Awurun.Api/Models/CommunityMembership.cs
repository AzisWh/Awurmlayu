namespace Awurun.Api.Models;

public class CommunityMembership
{
    public long Id { get; set; }
    public long CommunityId { get; set; }
    public long UserId { get; set; }
    public CommunityRole Role { get; set; } = CommunityRole.Member;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Community Community { get; set; } = null!;
    public User User { get; set; } = null!;
}
