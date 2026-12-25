using Awurun.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Awurun.Api.Data;

public class DateOnlyToDateTimeConverter() : ValueConverter<DateOnly, DateTime>(
    d => d.ToDateTime(TimeOnly.MinValue),
    dt => DateOnly.FromDateTime(dt));

public class TimeOnlyToTimeSpanConverter() : ValueConverter<TimeOnly, TimeSpan>(
    t => t.ToTimeSpan(),
    ts => TimeOnly.FromTimeSpan(ts));

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Community> Communities => Set<Community>();
    public DbSet<CommunityMembership> CommunityMemberships => Set<CommunityMembership>();
    public DbSet<RecurringSchedule> RecurringSchedules => Set<RecurringSchedule>();
    public DbSet<RunningSchedule> RunningSchedules => Set<RunningSchedule>();
    public DbSet<Event> Events => Set<Event>();
    public DbSet<EventRegistration> EventRegistrations => Set<EventRegistration>();
    public DbSet<EventAttendance> EventAttendances => Set<EventAttendance>();
    public DbSet<RunningActivity> RunningActivities => Set<RunningActivity>();
    public DbSet<RecommendedRoute> RecommendedRoutes => Set<RecommendedRoute>();
    public DbSet<UserRankedProfile> UserRankedProfiles => Set<UserRankedProfile>();
    public DbSet<UserBadge> UserBadges => Set<UserBadge>();
    public DbSet<KalcerCheckLog> KalcerCheckLogs => Set<KalcerCheckLog>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateOnly>()
            .HaveConversion<DateOnlyToDateTimeConverter>();

        configurationBuilder.Properties<TimeOnly>()
            .HaveConversion<TimeOnlyToTimeSpanConverter>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(entity =>
        {
            entity.ToTable("users");
            entity.HasKey(u => u.Id);
            entity.Property(u => u.Name).HasMaxLength(255).IsRequired();
            entity.Property(u => u.Email).HasMaxLength(255).IsRequired();
            entity.Property(u => u.PasswordHash).HasMaxLength(255).IsRequired();
            entity.Property(u => u.Role)
                .HasConversion(v => v.ToApiValue(), v => ParseUserRole(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.HasIndex(u => u.Email).IsUnique();
            entity.HasIndex(u => u.Role);
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.ToTable("refresh_tokens");
            entity.HasKey(t => t.Id);
            entity.Property(t => t.TokenHash).HasMaxLength(128).IsRequired();
            entity.Property(t => t.DeviceName).HasMaxLength(120).IsRequired();
            entity.HasIndex(t => t.TokenHash).IsUnique();
            entity.HasIndex(t => t.UserId);
            entity.HasOne(t => t.User)
                .WithMany(u => u.RefreshTokens)
                .HasForeignKey(t => t.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Community>(entity =>
        {
            entity.ToTable("communities");
            entity.HasKey(c => c.Id);
            entity.Property(c => c.Name).HasMaxLength(255).IsRequired();
            entity.HasIndex(c => c.ArchivedAt);
        });

        modelBuilder.Entity<CommunityMembership>(entity =>
        {
            entity.ToTable("community_memberships");
            entity.HasKey(m => m.Id);
            entity.Property(m => m.Role)
                .HasConversion(v => v.ToApiValue(), v => ParseCommunityRole(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.HasIndex(m => new { m.CommunityId, m.UserId }).IsUnique();
            entity.HasIndex(m => new { m.CommunityId, m.Role });
            entity.HasIndex(m => m.UserId);

            entity.HasOne(m => m.Community)
                .WithMany(c => c.Memberships)
                .HasForeignKey(m => m.CommunityId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(m => m.User)
                .WithMany(u => u.CommunityMemberships)
                .HasForeignKey(m => m.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RecurringSchedule>(entity =>
        {
            entity.ToTable("recurring_schedules");
            entity.HasKey(r => r.Id);
            entity.Property(r => r.Title).HasMaxLength(255).IsRequired();
            entity.Property(r => r.Location).HasMaxLength(255);
            entity.Property(r => r.Latitude).HasPrecision(10, 7);
            entity.Property(r => r.Longitude).HasPrecision(10, 7);
            entity.Property(r => r.DistanceKm).HasPrecision(6, 2);
            entity.Property(r => r.Difficulty).HasMaxLength(20);
            entity.Property(r => r.Frequency)
                .HasConversion(v => v.ToApiValue(), v => ParseFrequency(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.Property(r => r.WeekdaysJson).HasColumnName("weekdays").HasMaxLength(64);
            entity.Property(r => r.Timezone).HasMaxLength(64).IsRequired();
            entity.HasIndex(r => new { r.CommunityId, r.IsActive, r.StartsOn });

            entity.HasOne(r => r.Community)
                .WithMany(c => c.RecurringSchedules)
                .HasForeignKey(r => r.CommunityId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(r => r.Creator)
                .WithMany()
                .HasForeignKey(r => r.CreatedBy)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<RunningSchedule>(entity =>
        {
            entity.ToTable("running_schedules");
            entity.HasKey(s => s.Id);
            entity.Property(s => s.Title).HasMaxLength(255).IsRequired();
            entity.Property(s => s.Location).HasMaxLength(255);
            entity.Property(s => s.Latitude).HasPrecision(10, 7);
            entity.Property(s => s.Longitude).HasPrecision(10, 7);
            entity.Property(s => s.DistanceKm).HasPrecision(6, 2);
            entity.Property(s => s.Difficulty).HasMaxLength(20);
            entity.Property(s => s.Timezone).HasMaxLength(64).IsRequired();
            entity.Property(s => s.Status)
                .HasConversion(v => v.ToApiValue(), v => ParseScheduleStatus(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.HasIndex(s => new { s.RecurringScheduleId, s.ScheduleDate }).IsUnique();
            entity.HasIndex(s => new { s.CommunityId, s.ScheduleDate, s.Status });
            entity.HasIndex(s => new { s.CommunityId, s.StartsAt });

            entity.HasOne(s => s.Community)
                .WithMany(c => c.RunningSchedules)
                .HasForeignKey(s => s.CommunityId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(s => s.RecurringSchedule)
                .WithMany(r => r.Occurrences)
                .HasForeignKey(s => s.RecurringScheduleId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(s => s.Creator)
                .WithMany()
                .HasForeignKey(s => s.CreatedBy)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Event>(entity =>
        {
            entity.ToTable("events");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Title).HasMaxLength(255).IsRequired();
            entity.Property(e => e.Slug).HasMaxLength(255).IsRequired();
            entity.Property(e => e.PosterPath).HasMaxLength(500);
            entity.Property(e => e.LocationName).HasMaxLength(255).IsRequired();
            entity.Property(e => e.Latitude).HasPrecision(10, 7);
            entity.Property(e => e.Longitude).HasPrecision(10, 7);
            entity.Property(e => e.Timezone).HasMaxLength(64).IsRequired();
            entity.Property(e => e.Status)
                .HasConversion(v => v.ToApiValue(), v => ParseEventStatus(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.HasIndex(e => new { e.CommunityId, e.Slug }).IsUnique();
            entity.HasIndex(e => new { e.CommunityId, e.Status, e.StartsAt });
            entity.HasIndex(e => new { e.CommunityId, e.StartsAt });

            entity.HasOne(e => e.Community)
                .WithMany(c => c.Events)
                .HasForeignKey(e => e.CommunityId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Creator)
                .WithMany(u => u.CreatedEvents)
                .HasForeignKey(e => e.CreatedBy)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<EventRegistration>(entity =>
        {
            entity.ToTable("event_registrations");
            entity.HasKey(r => r.Id);
            entity.Property(r => r.Status)
                .HasConversion(v => v.ToApiValue(), v => ParseRegistrationStatus(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.HasIndex(r => new { r.EventId, r.UserId }).IsUnique();
            entity.HasIndex(r => new { r.EventId, r.Status });

            entity.HasOne(r => r.Event)
                .WithMany()
                .HasForeignKey(r => r.EventId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(r => r.User)
                .WithMany()
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<EventAttendance>(entity =>
        {
            entity.ToTable("event_attendances");
            entity.HasKey(a => a.Id);
            entity.Property(a => a.Notes).HasMaxLength(500);
            entity.HasIndex(a => new { a.EventId, a.UserId }).IsUnique();

            entity.HasOne(a => a.Event)
                .WithMany()
                .HasForeignKey(a => a.EventId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(a => a.User)
                .WithMany()
                .HasForeignKey(a => a.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(a => a.Checker)
                .WithMany()
                .HasForeignKey(a => a.CheckedInBy)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<RunningActivity>(entity =>
        {
            entity.ToTable("running_activities");
            entity.HasKey(a => a.Id);
            entity.Property(a => a.Title).HasMaxLength(255).IsRequired();
            entity.Property(a => a.Notes).HasMaxLength(2000);
            entity.Property(a => a.Source)
                .HasConversion(v => v.ToApiValue(), v => ParseActivitySource(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.Property(a => a.Timezone).HasMaxLength(64).IsRequired();
            entity.Property(a => a.RoutePointsJson).HasColumnName("route_points");
            entity.Property(a => a.RunMode)
                .HasConversion(v => v.ToApiValue(), v => ParseRunMode(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.Property(a => a.RankedTier)
                .HasConversion(
                    v => v.HasValue ? v.Value.ToApiValue() : null,
                    v => string.IsNullOrWhiteSpace(v) ? null : ParseRankedTier(v))
                .HasMaxLength(20);
            entity.Property(a => a.KalcerVerdict).HasMaxLength(32);
            entity.Property(a => a.KalcerResultJson).HasColumnName("kalcer_result_json");
            entity.Property(a => a.KalcerCheckCount).HasDefaultValue(0);

            entity.HasIndex(a => new { a.UserId, a.StartsAt });
            entity.HasIndex(a => new { a.CommunityId, a.StartsAt });
            entity.HasIndex(a => a.RunningScheduleId);
            entity.HasIndex(a => a.EventId);
            entity.HasIndex(a => a.RecommendedRouteId);
            entity.HasIndex(a => new { a.UserId, a.RunMode, a.RankedCompleted });

            entity.HasOne(a => a.User)
                .WithMany()
                .HasForeignKey(a => a.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(a => a.Community)
                .WithMany()
                .HasForeignKey(a => a.CommunityId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(a => a.RunningSchedule)
                .WithMany()
                .HasForeignKey(a => a.RunningScheduleId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(a => a.Event)
                .WithMany()
                .HasForeignKey(a => a.EventId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(a => a.RecommendedRoute)
                .WithMany()
                .HasForeignKey(a => a.RecommendedRouteId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<RecommendedRoute>(entity =>
        {
            entity.ToTable("recommended_routes");
            entity.HasKey(r => r.Id);
            entity.Property(r => r.Slug).HasMaxLength(120).IsRequired();
            entity.Property(r => r.Name).HasMaxLength(200).IsRequired();
            entity.Property(r => r.City).HasMaxLength(80).IsRequired();
            entity.Property(r => r.Tier)
                .HasConversion(v => v.ToApiValue(), v => ParseRankedTier(v))
                .HasMaxLength(20)
                .IsRequired();
            entity.Property(r => r.Description).HasMaxLength(1000).IsRequired();
            entity.Property(r => r.StartLocationName).HasMaxLength(200).IsRequired();
            entity.Property(r => r.RoutePointsJson).HasColumnName("route_points").IsRequired();
            entity.Property(r => r.ThumbnailPointsJson).HasColumnName("thumbnail_points").IsRequired();

            entity.HasIndex(r => r.Slug).IsUnique();
            entity.HasIndex(r => new { r.Tier, r.IsActive });
        });

        modelBuilder.Entity<UserRankedProfile>(entity =>
        {
            entity.ToTable("user_ranked_profiles");
            entity.HasKey(p => p.Id);
            entity.HasIndex(p => p.UserId).IsUnique();
            entity.HasIndex(p => p.TotalXp);

            entity.HasOne(p => p.User)
                .WithMany()
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UserBadge>(entity =>
        {
            entity.ToTable("user_badges");
            entity.HasKey(b => b.Id);
            entity.Property(b => b.BadgeCode).HasMaxLength(120).IsRequired();
            entity.Property(b => b.BadgeName).HasMaxLength(200).IsRequired();
            entity.Property(b => b.Tier)
                .HasConversion(
                    v => v.HasValue ? v.Value.ToApiValue() : null,
                    v => string.IsNullOrWhiteSpace(v) ? null : ParseRankedTier(v))
                .HasMaxLength(20);

            entity.HasIndex(b => new { b.UserId, b.BadgeCode }).IsUnique();
            entity.HasIndex(b => b.ActivityId);

            entity.HasOne(b => b.User)
                .WithMany()
                .HasForeignKey(b => b.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(b => b.Activity)
                .WithMany()
                .HasForeignKey(b => b.ActivityId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<KalcerCheckLog>(entity =>
        {
            entity.ToTable("kalcer_check_logs");
            entity.HasKey(l => l.Id);
            entity.HasIndex(l => new { l.UserId, l.CreatedAt });
            entity.HasIndex(l => l.ActivityId);

            entity.HasOne(l => l.User)
                .WithMany()
                .HasForeignKey(l => l.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(l => l.Activity)
                .WithMany()
                .HasForeignKey(l => l.ActivityId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }

    private static RunMode ParseRunMode(string value) =>
        EnumExtensions.TryParseRunMode(value, out var mode) ? mode : RunMode.Classic;

    private static RankedTier ParseRankedTier(string value) =>
        EnumExtensions.TryParseRankedTier(value, out var tier) ? tier : RankedTier.Beginner;

    private static EventRegistrationStatus ParseRegistrationStatus(string value) =>
        EnumExtensions.TryParseRegistrationStatus(value, out var status) ? status : EventRegistrationStatus.Registered;

    private static ActivitySource ParseActivitySource(string value) =>
        EnumExtensions.TryParseActivitySource(value, out var source) ? source : ActivitySource.Gps;

    private static UserRole ParseUserRole(string value) =>
        EnumExtensions.TryParseUserRole(value, out var role) ? role : UserRole.Member;

    private static CommunityRole ParseCommunityRole(string value) =>
        EnumExtensions.TryParseCommunityRole(value, out var role) ? role : CommunityRole.Member;

    private static RecurrenceFrequency ParseFrequency(string value) =>
        EnumExtensions.TryParseFrequency(value, out var freq) ? freq : RecurrenceFrequency.Weekly;

    private static RunningScheduleStatus ParseScheduleStatus(string value) =>
        EnumExtensions.TryParseScheduleStatus(value, out var status) ? status : RunningScheduleStatus.Scheduled;

    private static EventStatus ParseEventStatus(string value) =>
        EnumExtensions.TryParseEventStatus(value, out var status) ? status : EventStatus.Draft;
}
