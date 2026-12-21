using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Middleware;
using Awurun.Api.Models;
using Awurun.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/users")]
public class UsersController(AppDbContext db, AuthorizationService auth) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PaginatedResponse<UserDto>>> Index(
        [FromQuery] string? search,
        [FromQuery] string? role,
        [FromQuery] int page = 1,
        [FromQuery] int perPage = 15,
        CancellationToken ct = default)
    {
        var actor = HttpContext.GetCurrentUser();
        auth.EnsureDashboardAccess(actor);

        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var query = db.Users
            .Include(u => u.CommunityMemberships)
                .ThenInclude(m => m.Community)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(u => u.Name.ToLower().Contains(term) || u.Email.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(role))
        {
            if (!EnumExtensions.TryParseUserRole(role, out var parsedRole))
            {
                throw new DomainException("Role filter must be super_admin, owner, admin, or member.", "role");
            }
            query = query.Where(u => u.Role == parsedRole);
        }

        var total = await query.CountAsync(ct);
        var users = await query
            .OrderBy(u => u.Name)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var items = users.Select(u => DtoMapper.ToUserDto(u)).ToList();
        return Ok(ApiResult.Paginated(items, page, perPage, total, "Users retrieved."));
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ApiResponse<UserDto>>> Show(long id, CancellationToken ct)
    {
        var actor = HttpContext.GetCurrentUser();
        auth.EnsureDashboardAccess(actor);

        var user = await db.Users
            .Include(u => u.CommunityMemberships)
                .ThenInclude(m => m.Community)
            .FirstOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new NotFoundException("User not found.");

        return Ok(ApiResult.Ok(DtoMapper.ToUserDto(user), "User retrieved."));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<UserDto>>> Store(
        [FromBody] CreateUserRequest req,
        CancellationToken ct)
    {
        var actor = HttpContext.GetCurrentUser();
        auth.EnsureDashboardAccess(actor);

        if (!EnumExtensions.TryParseUserRole(req.Role, out var targetRole) || targetRole == UserRole.SuperAdmin)
        {
            throw new DomainException("Role must be owner, admin, or member.", "role");
        }

        if (targetRole == UserRole.Owner && !(actor.IsSuperAdmin || actor.Role == UserRole.Owner))
        {
            throw new ForbiddenException("Only Owners or Super Admins can create Owner accounts.");
        }

        var normalizedEmail = req.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail, ct))
        {
            throw new DomainException("An account with this email address already exists.", "email");
        }

        var user = new User
        {
            Name = req.Name.Trim(),
            Email = normalizedEmail,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = targetRole,
            EmailVerifiedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        return StatusCode(StatusCodes.Status201Created, ApiResult.Ok(DtoMapper.ToUserDto(user), "User created."));
    }

    [HttpPatch("{id:long}/role")]
    public async Task<ActionResult<ApiResponse<UserDto>>> UpdateRole(
        long id,
        [FromBody] UpdateUserRoleRequest req,
        CancellationToken ct)
    {
        var actor = HttpContext.GetCurrentUser();
        auth.EnsureDashboardAccess(actor);

        if (!EnumExtensions.TryParseUserRole(req.Role, out var newRole) || newRole == UserRole.SuperAdmin)
        {
            throw new DomainException("Role must be owner, admin, or member.", "role");
        }

        var target = await db.Users
            .Include(u => u.CommunityMemberships)
                .ThenInclude(m => m.Community)
            .FirstOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new NotFoundException("User not found.");

        if (target.IsSuperAdmin)
        {
            throw new ForbiddenException("Super Admin role cannot be modified through this endpoint.");
        }

        var canManageOwners = actor.IsSuperAdmin || actor.Role == UserRole.Owner;
        if ((target.Role == UserRole.Owner || newRole == UserRole.Owner) && !canManageOwners)
        {
            throw new ForbiddenException("Only Owners or Super Admins can assign or modify the Owner role.");
        }

        target.Role = newRole;
        target.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        return Ok(ApiResult.Ok(DtoMapper.ToUserDto(target), "User role updated."));
    }
}
