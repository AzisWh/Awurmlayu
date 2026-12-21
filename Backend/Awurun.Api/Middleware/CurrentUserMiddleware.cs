using System.Security.Claims;
using Awurun.Api.Data;
using Awurun.Api.Models;
using Awurun.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Middleware;

public class CurrentUserMiddleware(RequestDelegate next)
{
    public const string CurrentUserKey = "CurrentUser";

    public async Task InvokeAsync(HttpContext context, AppDbContext db)
    {
        if (context.User.Identity?.IsAuthenticated == true)
        {
            var sub = context.User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? context.User.FindFirstValue("sub");

            if (long.TryParse(sub, out var userId))
            {
                var user = await db.Users
                    .Include(u => u.CommunityMemberships)
                        .ThenInclude(m => m.Community)
                    .FirstOrDefaultAsync(u => u.Id == userId, context.RequestAborted);

                if (user is not null)
                {
                    context.Items[CurrentUserKey] = user;
                }
            }
        }

        await next(context);
    }
}

public static class CurrentUserHttpContextExtensions
{
    public static User? GetCurrentUserOrNull(this HttpContext context) =>
        context.Items.TryGetValue(CurrentUserMiddleware.CurrentUserKey, out var value) ? value as User : null;

    public static User GetCurrentUser(this HttpContext context) =>
        context.GetCurrentUserOrNull() ?? throw new UnauthorizedException("Invalid or expired authentication token.");
}
