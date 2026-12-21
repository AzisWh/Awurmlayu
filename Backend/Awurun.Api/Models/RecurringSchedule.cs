using System.Text.Json;

namespace Awurun.Api.Models;

public class RecurringSchedule
{
    public long Id { get; set; }
    public long CommunityId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public TimeOnly StartTime { get; set; }
    public int? DurationMinutes { get; set; }
    public string? Location { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public decimal? DistanceKm { get; set; }
    public string? Difficulty { get; set; }
    public RecurrenceFrequency Frequency { get; set; } = RecurrenceFrequency.Weekly;
    public string? WeekdaysJson { get; set; }
    public int? DayOfMonth { get; set; }
    public DateOnly StartsOn { get; set; }
    public DateOnly? EndsOn { get; set; }
    public string Timezone { get; set; } = "UTC";
    public bool IsActive { get; set; } = true;
    public long? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Community Community { get; set; } = null!;
    public User? Creator { get; set; }
    public ICollection<RunningSchedule> Occurrences { get; set; } = new List<RunningSchedule>();

    public int[]? GetWeekdays() =>
        string.IsNullOrWhiteSpace(WeekdaysJson)
            ? null
            : JsonSerializer.Deserialize<int[]>(WeekdaysJson);

    public void SetWeekdays(IEnumerable<int>? weekdays) =>
        WeekdaysJson = weekdays is null
            ? null
            : JsonSerializer.Serialize(weekdays.Distinct().OrderBy(d => d).ToArray());
}
