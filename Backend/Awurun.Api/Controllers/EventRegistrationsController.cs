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
[Route("api/v1/events/{eventId:long}")]
public class EventRegistrationsController(
    AppDbContext db,
    AuthorizationService auth,
    EventRegistrationService registrationService) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<ApiResponse<object>>> Register(long eventId, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var registration = await registrationService.RegisterAsync(user, eventId, ct);

        return StatusCode(
            StatusCodes.Status201Created,
            ApiResult.Ok<object>(
                new
                {
                    id = registration.Id,
                    event_id = registration.EventId,
                    user_id = registration.UserId,
                    status = registration.Status.ToApiValue(),
                    registered_at = registration.RegisteredAt
                },
                "Registered for event."));
    }

    [HttpDelete("register")]
    public async Task<ActionResult<ApiResponse<object?>>> CancelRegistration(long eventId, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        await registrationService.CancelRegistrationAsync(user, eventId, ct);
        return Ok(ApiResult.OkMessage("Event registration cancelled."));
    }

    [HttpGet("my-registration")]
    public async Task<ActionResult<ApiResponse<object>>> MyRegistration(long eventId, CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var ev = await db.Events
            .Include(e => e.Community)
            .FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(user, ev.CommunityId)
            && !auth.CanViewCommunityMobile(user, ev.CommunityId))
        {
            throw new ForbiddenException("You do not have access to this event.");
        }

        var reg = await db.EventRegistrations
            .FirstOrDefaultAsync(r => r.EventId == eventId && r.UserId == user.Id, ct);

        var attendance = await db.EventAttendances
            .FirstOrDefaultAsync(a => a.EventId == eventId && a.UserId == user.Id, ct);

        var registeredCount = await db.EventRegistrations
            .CountAsync(r => r.EventId == eventId && r.Status == EventRegistrationStatus.Registered, ct);

        return Ok(ApiResult.Ok<object>(
            new
            {
                event_id = ev.Id,
                is_registered = reg is { Status: EventRegistrationStatus.Registered },
                status = reg?.Status.ToApiValue(),
                registered_at = reg?.RegisteredAt,
                is_checked_in = attendance is not null,
                checked_in_at = attendance?.CheckedInAt,
                registered_count = registeredCount,
                capacity = ev.Capacity
            },
            "Registration status retrieved."));
    }

    [HttpGet("registrations")]
    public async Task<ActionResult<ApiResponse<EventRegistrationsPayload>>> ListRegistrations(
        long eventId,
        CancellationToken ct)
    {
        var user = HttpContext.GetCurrentUser();
        var ev = await db.Events.FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(user, ev.CommunityId))
        {
            throw new ForbiddenException("Only community Owners and Admins can view event registrations.");
        }

        var registrations = await db.EventRegistrations
            .Include(r => r.User)
            .Where(r => r.EventId == eventId)
            .OrderBy(r => r.Status == EventRegistrationStatus.Registered ? 0 : 1)
            .ThenBy(r => r.RegisteredAt)
            .ToListAsync(ct);

        var attendances = await db.EventAttendances
            .Include(a => a.Checker)
            .Where(a => a.EventId == eventId)
            .ToDictionaryAsync(a => a.UserId, ct);

        var rows = registrations.Select(r =>
        {
            attendances.TryGetValue(r.UserId, out var att);
            return new EventRegistrationRowDto(
                r.Id,
                r.EventId,
                r.UserId,
                new EventRegistrationUserDto(r.User.Id, r.User.Name, r.User.Email),
                r.Status.ToApiValue(),
                r.RegisteredAt,
                r.CancelledAt,
                att is not null,
                att?.CheckedInAt,
                att?.Checker?.Name,
                att?.Notes);
        }).ToList();

        var registeredCount = rows.Count(r => r.Status == "registered");
        var checkedInCount = rows.Count(r => r.IsCheckedIn);

        var payload = new EventRegistrationsPayload(
            ev.Id,
            ev.Title,
            ev.Status.ToApiValue(),
            ev.Capacity,
            registeredCount,
            checkedInCount,
            rows);

        return Ok(ApiResult.Ok(payload, "Event registrations retrieved."));
    }

    [HttpPost("attendance/check-in")]
    public async Task<ActionResult<ApiResponse<object>>> CheckIn(
        long eventId,
        [FromBody] CheckInRequest req,
        CancellationToken ct)
    {
        var actor = HttpContext.GetCurrentUser();
        var attendance = await registrationService.CheckInAsync(actor, eventId, req.UserId, req.Notes, ct);

        return Ok(ApiResult.Ok<object>(
            new
            {
                id = attendance.Id,
                event_id = attendance.EventId,
                user_id = attendance.UserId,
                checked_in_by = attendance.CheckedInBy,
                checked_in_at = attendance.CheckedInAt,
                notes = attendance.Notes
            },
            "Participant checked in."));
    }

    [HttpDelete("attendance/{userId:long}")]
    public async Task<ActionResult<ApiResponse<object?>>> UndoCheckIn(
        long eventId,
        long userId,
        CancellationToken ct)
    {
        var actor = HttpContext.GetCurrentUser();
        await registrationService.UndoCheckInAsync(actor, eventId, userId, ct);
        return Ok(ApiResult.OkMessage("Attendance check-in removed."));
    }
}
