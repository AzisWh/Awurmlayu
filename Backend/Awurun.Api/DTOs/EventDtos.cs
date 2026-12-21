using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;

namespace Awurun.Api.DTOs;

public class CreateEventFormRequest
{
    [Required, FromForm(Name = "community_id")] public long CommunityId { get; set; }
    [Required, MaxLength(255), FromForm(Name = "title")] public string Title { get; set; } = string.Empty;
    [FromForm(Name = "description")] public string? Description { get; set; }
    [FromForm(Name = "poster")] public IFormFile? Poster { get; set; }
    [Required, MaxLength(255), FromForm(Name = "location_name")] public string LocationName { get; set; } = string.Empty;
    [FromForm(Name = "location_address")] public string? LocationAddress { get; set; }
    [FromForm(Name = "latitude")] public decimal? Latitude { get; set; }
    [FromForm(Name = "longitude")] public decimal? Longitude { get; set; }
    [Required, FromForm(Name = "starts_at_local")] public string StartsAtLocal { get; set; } = string.Empty;
    [Required, FromForm(Name = "ends_at_local")] public string EndsAtLocal { get; set; } = string.Empty;
    [Required, MaxLength(64), FromForm(Name = "timezone")] public string Timezone { get; set; } = "UTC";
    [FromForm(Name = "registration_starts_at_local")] public string? RegistrationStartsAtLocal { get; set; }
    [FromForm(Name = "registration_ends_at_local")] public string? RegistrationEndsAtLocal { get; set; }
    [FromForm(Name = "capacity")] public int? Capacity { get; set; }
}

public class UpdateEventFormRequest
{
    [Required, MaxLength(255), FromForm(Name = "title")] public string Title { get; set; } = string.Empty;
    [FromForm(Name = "description")] public string? Description { get; set; }
    [FromForm(Name = "poster")] public IFormFile? Poster { get; set; }
    [FromForm(Name = "remove_poster")] public bool RemovePoster { get; set; }
    [Required, MaxLength(255), FromForm(Name = "location_name")] public string LocationName { get; set; } = string.Empty;
    [FromForm(Name = "location_address")] public string? LocationAddress { get; set; }
    [FromForm(Name = "latitude")] public decimal? Latitude { get; set; }
    [FromForm(Name = "longitude")] public decimal? Longitude { get; set; }
    [Required, FromForm(Name = "starts_at_local")] public string StartsAtLocal { get; set; } = string.Empty;
    [Required, FromForm(Name = "ends_at_local")] public string EndsAtLocal { get; set; } = string.Empty;
    [Required, MaxLength(64), FromForm(Name = "timezone")] public string Timezone { get; set; } = "UTC";
    [FromForm(Name = "registration_starts_at_local")] public string? RegistrationStartsAtLocal { get; set; }
    [FromForm(Name = "registration_ends_at_local")] public string? RegistrationEndsAtLocal { get; set; }
    [FromForm(Name = "capacity")] public int? Capacity { get; set; }
}

public record CreatorRefDto(long Id, string Name);

public record EventDto(
    long Id,
    long CommunityId,
    CommunityRefDto Community,
    string Title,
    string Slug,
    string? Description,
    string? PosterUrl,
    string LocationName,
    string? LocationAddress,
    decimal? Latitude,
    decimal? Longitude,
    string StartsAt,
    string EndsAt,
    string StartsAtLocal,
    string EndsAtLocal,
    string Timezone,
    string? RegistrationStartsAt,
    string? RegistrationEndsAt,
    string? RegistrationStartsAtLocal,
    string? RegistrationEndsAtLocal,
    int? Capacity,
    string Status,
    DateTime? PublishedAt,
    DateTime CreatedAt,
    CreatorRefDto? Creator,
    bool CanEdit,
    bool CanPublish,
    bool CanCancel,
    bool CanComplete,
    bool CanDelete
);
