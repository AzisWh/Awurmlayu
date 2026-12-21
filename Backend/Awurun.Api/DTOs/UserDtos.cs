using System.ComponentModel.DataAnnotations;

namespace Awurun.Api.DTOs;

public record CommunityMembershipSummaryDto(
    long Id,
    long CommunityId,
    string CommunityName,
    string Role,
    DateTime JoinedAt,
    CommunityRefDto Community
);

public record CommunityRefDto(
    long Id,
    string Name
);

public record UserDto(
    long Id,
    string Name,
    string Email,
    string Role,
    bool IsSuperAdmin,
    bool CanAccessDashboard,
    DateTime? EmailVerifiedAt,
    DateTime CreatedAt,
    IReadOnlyList<CommunityMembershipSummaryDto> CommunityMemberships
);

public record UpdateProfileRequest(
    [Required, MaxLength(255)] string Name,
    [Required, EmailAddress, MaxLength(255)] string Email
);

public record UpdatePasswordRequest(
    [Required] string CurrentPassword,
    [Required, MinLength(8), MaxLength(128)] string NewPassword
);

public record CreateUserRequest(
    [Required, MaxLength(255)] string Name,
    [Required, EmailAddress, MaxLength(255)] string Email,
    [Required, MinLength(8), MaxLength(128)] string Password,
    [Required] string Role
);

public record UpdateUserRoleRequest(
    [Required] string Role
);
