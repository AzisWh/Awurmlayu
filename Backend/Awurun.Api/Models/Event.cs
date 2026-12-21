namespace Awurun.Api.Models;

public class Event
{
    public long Id { get; set; }
    public long CommunityId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? PosterPath { get; set; }
    public string LocationName { get; set; } = string.Empty;
    public string? LocationAddress { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public string Timezone { get; set; } = "UTC";
    public DateTime? RegistrationStartsAt { get; set; }
    public DateTime? RegistrationEndsAt { get; set; }
    public int? Capacity { get; set; }
    public EventStatus Status { get; set; } = EventStatus.Draft;
    public DateTime? PublishedAt { get; set; }
    public long? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Community Community { get; set; } = null!;
    public User? Creator { get; set; }

    public bool CanBeEdited() => Status is EventStatus.Draft or EventStatus.Published;
    public bool CanBePublished() => Status == EventStatus.Draft;
    public bool CanBeCancelled() => Status == EventStatus.Published;
    public bool CanBeCompleted() => Status == EventStatus.Published;
    public bool CanBeDeleted() => Status == EventStatus.Draft;
}
