using System.Diagnostics;

namespace Awurun.Api.Middleware;

public class RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var sw = Stopwatch.StartNew();
        await next(context);
        sw.Stop();

        var user = context.GetCurrentUserOrNull();
        logger.LogInformation(
            "HTTP {Method} {Path} responded {StatusCode} in {ElapsedMs}ms (UserId={UserId}, Role={Role})",
            context.Request.Method,
            context.Request.Path,
            context.Response.StatusCode,
            sw.ElapsedMilliseconds,
            user?.Id.ToString() ?? "anonymous",
            user?.Role.ToString() ?? "none");
    }
}
