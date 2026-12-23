using Awurun.Api.DTOs;
using Awurun.Api.Middleware;
using Awurun.Api.Models;
using Awurun.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Awurun.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/ranked")]
public class RankedController(RankedEvaluationService rankedService) : ControllerBase
{
    [HttpGet("profile")]
    public async Task<ActionResult<ApiResponse<RankedProfileDto>>> Profile(CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var profile = await rankedService.GetProfileDtoAsync(user.Id, ct);
        return Ok(ApiResult.Ok(profile, "Ranked profile retrieved."));
    }

    [HttpGet("routes")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<RecommendedRouteSummaryDto>>>> Routes(
        [FromQuery] string? tier,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        RankedTier? parsedTier = null;

        if (!string.IsNullOrWhiteSpace(tier))
        {
            if (!EnumExtensions.TryParseRankedTier(tier, out var t))
            {
                throw new DomainException("Tier must be beginner, medium, hard, or pace_willi.", "tier");
            }
            parsedTier = t;
        }

        var routes = await rankedService.ListRoutesAsync(user.Id, parsedTier, ct);
        return Ok(ApiResult.Ok(routes, "Recommended routes retrieved."));
    }

    [HttpGet("routes/{id:long}")]
    public async Task<ActionResult<ApiResponse<RecommendedRouteDetailDto>>> RouteDetail(long id, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var route = await rankedService.GetRouteDetailAsync(user.Id, id, ct);
        return Ok(ApiResult.Ok(route, "Recommended route retrieved."));
    }
}
