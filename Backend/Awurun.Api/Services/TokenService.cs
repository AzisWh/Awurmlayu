using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Awurun.Api.Data;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace Awurun.Api.Services;

public class TokenService(IConfiguration config, AppDbContext db)
{
    public async Task<(string AccessToken, string RefreshToken, DateTime ExpiresAt)> IssueTokensAsync(
        User user,
        string deviceName,
        CancellationToken ct = default)
    {
        var jwtKey = config["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key is not configured.");
        var issuer = config["Jwt:Issuer"] ?? "Awurun.Api";
        var audience = config["Jwt:Audience"] ?? "Awurun.Clients";
        var accessMinutes = config.GetValue<int?>("Jwt:AccessTokenMinutes") ?? 60;
        var refreshDays = config.GetValue<int?>("Jwt:RefreshTokenDays") ?? 30;

        var expiresAt = DateTime.UtcNow.AddMinutes(accessMinutes);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(ClaimTypes.Name, user.Name),
            new(ClaimTypes.Role, user.Role.ToApiValue()),
            new("role", user.Role.ToApiValue()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
        var credentials = new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: expiresAt,
            signingCredentials: credentials);

        var accessToken = new JwtSecurityTokenHandler().WriteToken(token);

        var rawRefreshToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
        var refreshEntity = new RefreshToken
        {
            UserId = user.Id,
            TokenHash = HashToken(rawRefreshToken),
            DeviceName = string.IsNullOrWhiteSpace(deviceName) ? "web" : deviceName.Trim(),
            ExpiresAt = DateTime.UtcNow.AddDays(refreshDays),
            CreatedAt = DateTime.UtcNow
        };

        db.RefreshTokens.Add(refreshEntity);
        await db.SaveChangesAsync(ct);

        return (accessToken, rawRefreshToken, expiresAt);
    }

    public async Task<(User User, string AccessToken, string RefreshToken, DateTime ExpiresAt)> RefreshAsync(
        string rawRefreshToken,
        string? deviceName,
        CancellationToken ct = default)
    {
        var hash = HashToken(rawRefreshToken);
        var existing = await db.RefreshTokens
            .Include(t => t.User)
                .ThenInclude(u => u.CommunityMemberships)
                    .ThenInclude(m => m.Community)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);

        if (existing is null || !existing.IsActive)
        {
            throw new UnauthorizedException("Invalid or expired refresh token.");
        }

        existing.RevokedAt = DateTime.UtcNow;
        var (accessToken, newRefreshToken, expiresAt) = await IssueTokensAsync(
            existing.User,
            deviceName ?? existing.DeviceName,
            ct);

        return (existing.User, accessToken, newRefreshToken, expiresAt);
    }

    public async Task RevokeAsync(long userId, string? rawRefreshToken, CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(rawRefreshToken))
        {
            var hash = HashToken(rawRefreshToken);
            var token = await db.RefreshTokens
                .FirstOrDefaultAsync(t => t.UserId == userId && t.TokenHash == hash && t.RevokedAt == null, ct);

            if (token is not null)
            {
                token.RevokedAt = DateTime.UtcNow;
                await db.SaveChangesAsync(ct);
            }
            return;
        }

        var activeTokens = await db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ToListAsync(ct);

        foreach (var token in activeTokens)
        {
            token.RevokedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);
    }

    public static string HashToken(string raw)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(raw));
        return Convert.ToHexString(bytes);
    }
}
