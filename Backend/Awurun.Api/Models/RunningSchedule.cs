namespace Awurun.Api.Models;

public class RunningSchedule
{
    public long Id { get; set; }
    public long CommunityId { get; set; }
    public long? RecurringScheduleId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateOnly ScheduleDate { get; set; }
    public DateTime StartsAt { get; set; }
    public string Timezone { get; set; } = "UTC";
    public int? DurationMinutes { get; set; }
    public string? Location { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public decimal? DistanceKm { get; set; }
    public string? Difficulty { get; set; }
    public RunningScheduleStatus Status { get; set; } = RunningScheduleStatus.Scheduled;
    public long? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Community Community { get; set; } = null!;
    public RecurringSchedule? RecurringSchedule { get; set; }
    public User? Creator { get; set; }

    public bool CanBeEdited() => Status == RunningScheduleStatus.Scheduled;
    public bool CanBeCancelled() => Status == RunningScheduleStatus.Scheduled;
    public bool CanBeCompleted() => Status == RunningScheduleStatus.Scheduled;
    public bool CanBeDeleted(DateTime utcNow) =>
        Status == RunningScheduleStatus.Scheduled
        && RecurringScheduleId is null
        && StartsAt > utcNow;
}
