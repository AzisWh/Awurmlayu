namespace Awurun.Api.Models;

public class Community
{
    public long Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime? ArchivedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<CommunityMembership> Memberships { get; set; } = new List<CommunityMembership>();
    public ICollection<RecurringSchedule> RecurringSchedules { get; set; } = new List<RecurringSchedule>();
    public ICollection<RunningSchedule> RunningSchedules { get; set; } = new List<RunningSchedule>();
    public ICollection<Event> Events { get; set; } = new List<Event>();

    public bool IsArchived => ArchivedAt.HasValue;
    public bool CanBeEdited() => !IsArchived;
    public bool CanBeArchived() => !IsArchived;
    public bool CanBeRestored() => IsArchived;
    public bool CanManageMembers() => !IsArchived;
}
