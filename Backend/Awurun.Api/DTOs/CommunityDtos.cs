using System.ComponentModel.DataAnnotations;

namespace Awurun.Api.DTOs;

public record CreateCommunityRequest(
    [Required, MaxLength(255)] string Name,
    [MaxLength(2000)] string? Description
);

public record UpdateCommunityRequest(
    [Required, MaxLength(255)] string Name,
    [MaxLength(2000)] string? Description
);

public record AddCommunityMemberRequest(
    [Required, EmailAddress] string Email,
    [Required] string Role
);

public record UpdateCommunityMemberRoleRequest(
    [Required] string Role
);

public record CommunityDto(
    long Id,
    string Name,
    string? Description,
    bool IsArchived,
    DateTime? ArchivedAt,
    DateTime CreatedAt,
    string? MyRole,
    int MembersCount,
    int EventsCount,
    int RunningSchedulesCount,
    int RecurringSchedulesCount,
    bool CanEdit,
    bool CanArchive,
    bool CanRestore,
    bool CanDelete,
    bool CanManageMembers,
    bool CanManageOwners
);

public record CommunityMemberUserDto(
    long Id,
    string Name,
    string Email,
    string AccountRole
);

public record CommunityMemberDto(
    long Id,
    string Role,
    DateTime CreatedAt,
    CommunityMemberUserDto User,
    bool IsLastOwner,
    bool CanChangeRole,
    bool CanRemove
);

public record CommunityMembersPayload(
    CommunityDto Community,
    IReadOnlyList<CommunityMemberDto> Members,
    PaginationMeta MembersMeta,
    IReadOnlyList<string> AssignableRoles
);
