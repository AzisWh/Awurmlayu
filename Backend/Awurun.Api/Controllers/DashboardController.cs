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
[Route("api/v1/dashboard")]
public class DashboardController(AppDbContext db, AuthorizationService auth) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<DashboardResponse>>> Index(CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        auth.EnsureDashboardAccess(user);

        var communities = await auth.GetManagedCommunitiesAsync(user, ct);
        var communityIds = communities.Select(c => c.Id).ToList();
        var now = DateTime.UtcNow;

        var breakdown = await db.Communities
            .Where(c => communityIds.Contains(c.Id))
            .OrderBy(c => c.ArchivedAt.HasValue ? 1 : 0)
            .ThenBy(c => c.Name)
            .Select(c => new CommunityBreakdownDto(
                c.Id,
                c.Name,
                c.ArchivedAt != null,
                c.Memberships.Count,
                c.RunningSchedules.Count,
                c.RecurringSchedules.Count,
                c.Events.Count))
            .ToListAsync(ct);

        var activeCommunities = breakdown.Count(c => !c.IsArchived);
        var archivedCommunities = breakdown.Count(c => c.IsArchived);
        var membersTotal = breakdown.Sum(c => c.MembersCount);

        var runningTotal = await db.RunningSchedules.CountAsync(s => communityIds.Contains(s.CommunityId), ct);
        var runningUpcoming = await db.RunningSchedules.CountAsync(
            s => communityIds.Contains(s.CommunityId) && s.Status == RunningScheduleStatus.Scheduled && s.StartsAt >= now, ct);
        var runningCompleted = await db.RunningSchedules.CountAsync(
            s => communityIds.Contains(s.CommunityId) && s.Status == RunningScheduleStatus.Completed, ct);

        var recurringTotal = await db.RecurringSchedules.CountAsync(r => communityIds.Contains(r.CommunityId), ct);
        var recurringActive = await db.RecurringSchedules.CountAsync(r => communityIds.Contains(r.CommunityId) && r.IsActive, ct);

        var eventsTotal = await db.Events.CountAsync(e => communityIds.Contains(e.CommunityId), ct);
        var eventsPublished = await db.Events.CountAsync(e => communityIds.Contains(e.CommunityId) && e.Status == EventStatus.Published, ct);
        var eventsDraft = await db.Events.CountAsync(e => communityIds.Contains(e.CommunityId) && e.Status == EventStatus.Draft, ct);

        var response = new DashboardResponse(
            new DashboardOverviewDto(
                new CommunitiesOverviewDto(breakdown.Count, activeCommunities, archivedCommunities, membersTotal),
                new RunningSchedulesOverviewDto(runningTotal, runningUpcoming, runningCompleted),
                new RecurringSchedulesOverviewDto(recurringTotal, recurringActive, recurringTotal - recurringActive),
                new EventsOverviewDto(eventsTotal, eventsPublished, eventsDraft)),
            breakdown);

        return Ok(ApiResult.Ok(response, "Dashboard overview retrieved."));
    }
}
