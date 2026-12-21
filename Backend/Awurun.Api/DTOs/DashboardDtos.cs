namespace Awurun.Api.DTOs;

public record DashboardResponse(
    DashboardOverviewDto Overview,
    IReadOnlyList<CommunityBreakdownDto> CommunityBreakdown
);

public record DashboardOverviewDto(
    CommunitiesOverviewDto Communities,
    RunningSchedulesOverviewDto RunningSchedules,
    RecurringSchedulesOverviewDto RecurringSchedules,
    EventsOverviewDto Events
);

public record CommunitiesOverviewDto(int Total, int Active, int Archived, int MembersTotal);
public record RunningSchedulesOverviewDto(int Total, int Upcoming, int Completed);
public record RecurringSchedulesOverviewDto(int Total, int Active, int Inactive);
public record EventsOverviewDto(int Total, int Published, int Draft);

public record CommunityBreakdownDto(
    long Id,
    string Name,
    bool IsArchived,
    int MembersCount,
    int RunningSchedulesCount,
    int RecurringSchedulesCount,
    int EventsCount
);
