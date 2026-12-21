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
[Route("api/v1")]
public class AuthController(AppDbContext db, TokenService tokenService) : ControllerBase
{
    [HttpPost("auth/register")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthTokenResponse>>> Register(
        [FromBody] RegisterRequest req,
        CancellationToken ct)
    {
        var normalizedEmail = req.Email.Trim().ToLowerInvariant();
        var exists = await db.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail, ct);
        if (exists)
        {
            throw new DomainException("An account with this email address already exists.", "email");
        }

        var role = UserRole.Member;
        if (!string.IsNullOrWhiteSpace(req.Role))
        {
            if (!EnumExtensions.TryParseUserRole(req.Role, out role) || role == UserRole.SuperAdmin)
            {
                throw new DomainException("Role must be owner, admin, or member.", "role");
            }
        }

        var user = new User
        {
            Name = req.Name.Trim(),
            Email = normalizedEmail,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = role,
            EmailVerifiedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        var (accessToken, refreshToken, expiresAt) = await tokenService.IssueTokensAsync(
            user,
            req.DeviceName ?? "web",
            ct);

        var payload = new AuthTokenResponse(
            DtoMapper.ToUserDto(user),
            accessToken,
            refreshToken,
            expiresAt);

        return StatusCode(StatusCodes.Status201Created, ApiResult.Ok(payload, "Registration successful."));
    }

    [HttpPost("auth/login")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthTokenResponse>>> Login(
        [FromBody] LoginRequest req,
        CancellationToken ct)
    {
        var normalizedEmail = req.Email.Trim().ToLowerInvariant();
        var user = await db.Users
            .Include(u => u.CommunityMemberships)
                .ThenInclude(m => m.Community)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

        if (user is null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
        {
            throw new UnauthorizedException("Invalid credentials.");
        }

        var (accessToken, refreshToken, expiresAt) = await tokenService.IssueTokensAsync(
            user,
            req.DeviceName ?? "web",
            ct);

        var payload = new AuthTokenResponse(
            DtoMapper.ToUserDto(user),
            accessToken,
            refreshToken,
            expiresAt);

        return Ok(ApiResult.Ok(payload, "Login successful."));
    }

    [HttpPost("auth/refresh")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthTokenResponse>>> Refresh(
        [FromBody] RefreshTokenRequest req,
        CancellationToken ct)
    {
        var (user, accessToken, refreshToken, expiresAt) = await tokenService.RefreshAsync(
            req.RefreshToken,
            req.DeviceName,
            ct);

        var payload = new AuthTokenResponse(
            DtoMapper.ToUserDto(user),
            accessToken,
            refreshToken,
            expiresAt);

        return Ok(ApiResult.Ok(payload, "Token refreshed."));
    }

    [HttpPost("auth/logout")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<object?>>> Logout(
        [FromBody] LogoutRequest? req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        await tokenService.RevokeAsync(user.Id, req?.RefreshToken, ct);
        return Ok(ApiResult.OkMessage("Logout successful."));
    }

    [HttpGet("me")]
    [Authorize]
    public ActionResult<ApiResponse<UserDto>> Me([FromQuery] bool activeOnly = false)
    {
        var user = HttpContext.GetCurrentUser();
        return Ok(ApiResult.Ok(DtoMapper.ToUserDto(user, activeOnly), "Profile retrieved."));
    }

    [HttpPut("me/profile")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<UserDto>>> UpdateProfile(
        [FromBody] UpdateProfileRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var normalizedEmail = req.Email.Trim().ToLowerInvariant();

        var emailTaken = await db.Users
            .AnyAsync(u => u.Id != user.Id && u.Email.ToLower() == normalizedEmail, ct);

        if (emailTaken)
        {
            throw new DomainException("This email address is already in use.", "email");
        }

        user.Name = req.Name.Trim();
        user.Email = normalizedEmail;
        user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        return Ok(ApiResult.Ok(DtoMapper.ToUserDto(user), "Profile updated."));
    }

    [HttpPut("me/password")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<object?>>> UpdatePassword(
        [FromBody] UpdatePasswordRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        if (!BCrypt.Net.BCrypt.Verify(req.CurrentPassword, user.PasswordHash))
        {
            throw new DomainException("The current password is incorrect.", "current_password");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.NewPassword);
        user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        return Ok(ApiResult.OkMessage("Password updated."));
    }
}
