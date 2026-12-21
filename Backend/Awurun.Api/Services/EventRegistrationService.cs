using Awurun.Api.Data;
using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Awurun.Api.Services;

public class EventRegistrationService(AppDbContext db, AuthorizationService auth)
{
    public async Task<EventRegistration> RegisterAsync(User actor, long eventId, CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var ev = await db.Events
            .Include(e => e.Community)
            .FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (ev.Community.IsArchived)
        {
            throw new DomainException("Cannot register for an event in an archived community.", "event");
        }

        if (!auth.CanViewCommunityMobile(actor, ev.CommunityId))
        {
            throw new ForbiddenException("You must be a member of this community to register for its events.");
        }

        if (ev.Status != EventStatus.Published)
        {
            throw new DomainException("Only published events accept registrations.", "status");
        }

        var now = DateTime.UtcNow;
        if (ev.RegistrationStartsAt.HasValue && now < DateTime.SpecifyKind(ev.RegistrationStartsAt.Value, DateTimeKind.Utc))
        {
            throw new DomainException("Registration has not opened yet for this event.", "registration");
        }

        if (ev.RegistrationEndsAt.HasValue && now > DateTime.SpecifyKind(ev.RegistrationEndsAt.Value, DateTimeKind.Utc))
        {
            throw new DomainException("Registration has closed for this event.", "registration");
        }

        var existing = await db.EventRegistrations
            .FirstOrDefaultAsync(r => r.EventId == eventId && r.UserId == actor.Id, ct);

        if (existing is not null && existing.Status == EventRegistrationStatus.Registered)
        {
            throw new DomainException("You are already registered for this event.", "registration");
        }

        if (ev.Capacity.HasValue)
        {
            var activeCount = await db.EventRegistrations
                .CountAsync(r => r.EventId == eventId && r.Status == EventRegistrationStatus.Registered, ct);

            if (activeCount >= ev.Capacity.Value)
            {
                throw new DomainException("This event has reached its participant capacity.", "capacity");
            }
        }

        if (existing is not null)
        {
            existing.Status = EventRegistrationStatus.Registered;
            existing.RegisteredAt = now;
            existing.CancelledAt = null;
            existing.UpdatedAt = now;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return existing;
        }

        var registration = new EventRegistration
        {
            EventId = eventId,
            UserId = actor.Id,
            Status = EventRegistrationStatus.Registered,
            RegisteredAt = now,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.EventRegistrations.Add(registration);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return registration;
    }

    public async Task<EventRegistration> CancelRegistrationAsync(User actor, long eventId, CancellationToken ct = default)
    {
        var registration = await db.EventRegistrations
            .FirstOrDefaultAsync(r => r.EventId == eventId && r.UserId == actor.Id, ct)
            ?? throw new NotFoundException("You are not registered for this event.");

        if (registration.Status == EventRegistrationStatus.Cancelled)
        {
            return registration;
        }

        var now = DateTime.UtcNow;
        registration.Status = EventRegistrationStatus.Cancelled;
        registration.CancelledAt = now;
        registration.UpdatedAt = now;

        // Also remove any check-in if registration is cancelled
        var attendance = await db.EventAttendances
            .FirstOrDefaultAsync(a => a.EventId == eventId && a.UserId == actor.Id, ct);
        if (attendance is not null)
        {
            db.EventAttendances.Remove(attendance);
        }

        await db.SaveChangesAsync(ct);
        return registration;
    }

    public async Task<EventAttendance> CheckInAsync(
        User actor,
        long eventId,
        long targetUserId,
        string? notes,
        CancellationToken ct = default)
    {
        var ev = await db.Events.FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(actor, ev.CommunityId))
        {
            throw new ForbiddenException("Only community Owners and Admins can check in participants.");
        }

        if (ev.Status is not (EventStatus.Published or EventStatus.Completed))
        {
            throw new DomainException("Attendance check-in is only available for published or completed events.", "status");
        }

        var isRegistered = await db.EventRegistrations
            .AnyAsync(
                r => r.EventId == eventId && r.UserId == targetUserId && r.Status == EventRegistrationStatus.Registered,
                ct);

        if (!isRegistered)
        {
            throw new DomainException("This user does not have an active registration for this event.", "user_id");
        }

        var existing = await db.EventAttendances
            .FirstOrDefaultAsync(a => a.EventId == eventId && a.UserId == targetUserId, ct);

        var normalizedNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();

        if (existing is not null)
        {
            existing.CheckedInBy = actor.Id;
            existing.CheckedInAt = DateTime.UtcNow;
            existing.Notes = normalizedNotes;
            await db.SaveChangesAsync(ct);
            return existing;
        }

        var attendance = new EventAttendance
        {
            EventId = eventId,
            UserId = targetUserId,
            CheckedInBy = actor.Id,
            CheckedInAt = DateTime.UtcNow,
            Notes = normalizedNotes,
            CreatedAt = DateTime.UtcNow
        };

        db.EventAttendances.Add(attendance);
        await db.SaveChangesAsync(ct);
        return attendance;
    }

    public async Task UndoCheckInAsync(User actor, long eventId, long targetUserId, CancellationToken ct = default)
    {
        var ev = await db.Events.FirstOrDefaultAsync(e => e.Id == eventId, ct)
            ?? throw new NotFoundException("Event not found.");

        if (!auth.CanManageCommunityContent(actor, ev.CommunityId))
        {
            throw new ForbiddenException("Only community Owners and Admins can update attendance.");
        }

        var existing = await db.EventAttendances
            .FirstOrDefaultAsync(a => a.EventId == eventId && a.UserId == targetUserId, ct)
            ?? throw new NotFoundException("Attendance check-in record not found.");

        db.EventAttendances.Remove(existing);
        await db.SaveChangesAsync(ct);
    }
}
