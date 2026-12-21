using System.Globalization;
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
[Route("api/v1/recurring-schedules")]
public class RecurringSchedulesController(
    AppDbContext db,
    AuthorizationService auth,
    RecurringScheduleService recurringService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PaginatedResponse<RecurringScheduleDto>>> Index(
        [FromQuery(Name = "community_id")] long? communityId,
        [FromQuery] string? search,
        [FromQuery] string? active,
        [FromQuery] string? frequency,
        [FromQuery] int page = 1,
        [FromQuery(Name = "per_page")] int perPage = 15,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        auth.EnsureDashboardAccess(user);

        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var managed = await auth.GetManagedCommunitiesAsync(user, ct);
        var managedIds = managed.Select(c => c.Id).ToList();

        var query = db.RecurringSchedules
            .Include(r => r.Community)
            .Where(r => managedIds.Contains(r.CommunityId));

        if (communityId.HasValue)
        {
            await auth.GetManagedCommunityOrThrowAsync(user, communityId.Value, ct);
            query = query.Where(r => r.CommunityId == communityId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(r => r.Title.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(active))
        {
            var isActive = active.Trim().ToLowerInvariant() is "1" or "true";
            query = query.Where(r => r.IsActive == isActive);
        }

        if (!string.IsNullOrWhiteSpace(frequency))
        {
            if (!EnumExtensions.TryParseFrequency(frequency, out var parsedFreq))
            {
                throw new DomainException("Frequency must be daily, weekly, or monthly.", "frequency");
            }
            query = query.Where(r => r.Frequency == parsedFreq);
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderBy(r => r.Title)
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var items = rows.Select(DtoMapper.ToRecurringScheduleDto).ToList();
        return Ok(ApiResult.Paginated(items, page, perPage, total, "Recurring schedules retrieved."));
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<object>>> Store(
        [FromBody] CreateRecurringScheduleRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var (template, generatedCount) = await recurringService.CreateAsync(user, req, ct);

        return StatusCode(
            StatusCodes.Status201Created,
            ApiResult.Ok<object>(
                new
                {
                    template = DtoMapper.ToRecurringScheduleDto(template),
                    generated_occurrences = generatedCount
                },
                "Recurring template created. Upcoming occurrences are generated automatically."));
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ApiResponse<RecurringScheduleDetailDto>>> Show(
        long id,
        [FromQuery] int page = 1,
        [FromQuery(Name = "per_page")] int perPage = 20,
        CancellationToken ct = default)
    {
        var user = HttpContext.GetCurrentUser();
        page = Math.Max(1, page);
        perPage = Math.Clamp(perPage, 1, 100);

        var template = await db.RecurringSchedules
            .Include(r => r.Community)
            .FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw new NotFoundException("Recurring schedule not found.");

        if (!auth.CanManageCommunityContent(user, template.CommunityId))
        {
            throw new ForbiddenException("You do not have permission to view this recurring schedule.");
        }

        var occQuery = db.RunningSchedules
            .Where(s => s.RecurringScheduleId == template.Id)
            .OrderBy(s => s.ScheduleDate);

        var total = await occQuery.CountAsync(ct);
        var occRows = await occQuery
            .Skip((page - 1) * perPage)
            .Take(perPage)
            .ToListAsync(ct);

        var occurrences = occRows.Select(s =>
        {
            var utc = DateTime.SpecifyKind(s.StartsAt, DateTimeKind.Utc);
            return new RecurringScheduleOccurrenceDto(
                s.Id,
                s.Title,
                s.ScheduleDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                utc.ToString("O", CultureInfo.InvariantCulture),
                TimezoneHelper.FormatUtcToLocalIso(utc, s.Timezone),
                s.Status.ToApiValue());
        }).ToList();

        var lastPage = Math.Max(1, (int)Math.Ceiling(total / (double)perPage));
        var payload = new RecurringScheduleDetailDto(
            DtoMapper.ToRecurringScheduleDto(template),
            occurrences,
            new PaginationMeta(page, perPage, total, lastPage));

        return Ok(ApiResult.Ok(payload, "Recurring schedule retrieved."));
    }

    [HttpPut("{id:long}")]
    public async Task<ActionResult<ApiResponse<object>>> Update(
        long id,
        [FromBody] UpdateRecurringScheduleRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var (template, generatedCount) = await recurringService.UpdateAsync(user, id, req, ct);

        return Ok(ApiResult.Ok<object>(
            new
            {
                template = DtoMapper.ToRecurringScheduleDto(template),
                generated_occurrences = generatedCount
            },
            "Template updated. Existing occurrences remain unchanged; the new rule applies to future dates not yet generated."));
    }

    [HttpPatch("{id:long}/active")]
    public async Task<ActionResult<ApiResponse<object>>> Toggle(
        long id,
        [FromBody] ToggleRecurringScheduleRequest req,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var (template, generatedCount) = await recurringService.ToggleActiveAsync(user, id, req.IsActive, ct);

        var message = req.IsActive
            ? "Template activated."
            : "Template deactivated. Existing occurrences were preserved.";

        return Ok(ApiResult.Ok<object>(
            new
            {
                template = DtoMapper.ToRecurringScheduleDto(template),
                generated_occurrences = generatedCount
            },
            message));
    }
}
