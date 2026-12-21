namespace Awurun.Api.Models;

public class User
{
    public long Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Member;
    public DateTime? EmailVerifiedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<CommunityMembership> CommunityMemberships { get; set; } = new List<CommunityMembership>();
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
    public ICollection<Event> CreatedEvents { get; set; } = new List<Event>();

    public bool IsSuperAdmin => Role == UserRole.SuperAdmin;

    public bool CanAccessAdminDashboard() =>
        Role is UserRole.SuperAdmin or UserRole.Owner or UserRole.Admin
        || CommunityMemberships.Any(m => m.Role is CommunityRole.Owner or CommunityRole.Admin);

    public CommunityRole? GetCommunityRole(long communityId) =>
        CommunityMemberships.FirstOrDefault(m => m.CommunityId == communityId)?.Role;
}
