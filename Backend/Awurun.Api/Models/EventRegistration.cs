namespace Awurun.Api.Models;

public class EventRegistration
{
    public long Id { get; set; }
    public long EventId { get; set; }
    public long UserId { get; set; }
    public EventRegistrationStatus Status { get; set; } = EventRegistrationStatus.Registered;
    public DateTime RegisteredAt { get; set; } = DateTime.UtcNow;
    public DateTime? CancelledAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Event Event { get; set; } = null!;
    public User User { get; set; } = null!;
}
