namespace Awurun.Api.Models;

public class EventAttendance
{
    public long Id { get; set; }
    public long EventId { get; set; }
    public long UserId { get; set; }
    public long? CheckedInBy { get; set; }
    public DateTime CheckedInAt { get; set; } = DateTime.UtcNow;
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Event Event { get; set; } = null!;
    public User User { get; set; } = null!;
    public User? Checker { get; set; }
}
