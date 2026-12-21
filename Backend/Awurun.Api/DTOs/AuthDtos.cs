using System.ComponentModel.DataAnnotations;

namespace Awurun.Api.DTOs;

public record RegisterRequest(
    [Required, MaxLength(255)] string Name,
    [Required, EmailAddress, MaxLength(255)] string Email,
    [Required, MinLength(8), MaxLength(128)] string Password,
    string? Role = "member",
    string? DeviceName = "web"
);

public record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password,
    string? DeviceName = "web"
);

public record RefreshTokenRequest(
    [Required] string RefreshToken,
    string? DeviceName = null
);

public record LogoutRequest(
    string? RefreshToken = null
);

public record AuthTokenResponse(
    UserDto User,
    string AccessToken,
    string RefreshToken,
    DateTime ExpiresAt,
    string TokenType = "Bearer"
);
