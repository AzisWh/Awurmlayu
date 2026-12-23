using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Awurun.Api.DTOs;

namespace Awurun.Tests;

public class ApiIntegrationTests : IClassFixture<TestAppFactory>
{
    private readonly TestAppFactory _factory;
    private static JsonSerializerOptions JsonOpts => TestAppFactory.JsonOptions;

    public ApiIntegrationTests(TestAppFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Auth_And_User_Roles_Workflow_Works_For_Owner_Admin_And_Member()
    {
        // Seeded roles login cleanly
        var (ownerClient, ownerAuth) = await _factory.LoginAsAsync("owner@playon.test", "OwnerPassword123!");
        Assert.Equal("owner", ownerAuth.User.Role);
        Assert.True(ownerAuth.User.CanAccessDashboard);

        var (adminClient, adminAuth) = await _factory.LoginAsAsync("admin@playon.test", "AdminPassword123!");
        Assert.Equal("admin", adminAuth.User.Role);
        Assert.True(adminAuth.User.CanAccessDashboard);

        var (memberClient, memberAuth) = await _factory.LoginAsAsync("member@playon.test", "MemberPassword123!");
        Assert.Equal("member", memberAuth.User.Role);
        Assert.False(memberAuth.User.CanAccessDashboard);

        // Register a new user with explicit role "member", block "super_admin"
        var anon = _factory.CreateClient();
        var badReg = await anon.PostAsJsonAsync("/api/v1/auth/register", new
        {
            name = "Bad Actor",
            email = "bad@playon.test",
            password = "Password123!",
            role = "super_admin"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, badReg.StatusCode);

        var regEmail = $"runner-{Guid.NewGuid():N}@playon.test";
        var goodReg = await anon.PostAsJsonAsync("/api/v1/auth/register", new
        {
            name = "New Runner",
            email = regEmail,
            password = "Password123!",
            role = "member",
            device_name = "ios-mobile"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, goodReg.StatusCode);
        var regBody = await goodReg.Content.ReadFromJsonAsync<ApiResponse<AuthTokenResponse>>(JsonOpts);
        Assert.Equal("member", regBody!.Data!.User.Role);

        // Refresh token rotation works
        var refreshRes = await anon.PostAsJsonAsync("/api/v1/auth/refresh", new
        {
            refresh_token = regBody.Data.RefreshToken
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, refreshRes.StatusCode);

        // Member is blocked from /api/v1/users & /api/v1/dashboard
        var memberUsersRes = await memberClient.GetAsync("/api/v1/users");
        Assert.Equal(HttpStatusCode.Forbidden, memberUsersRes.StatusCode);

        var memberDashRes = await memberClient.GetAsync("/api/v1/dashboard");
        Assert.Equal(HttpStatusCode.Forbidden, memberDashRes.StatusCode);

        // Admin can list users and promote member -> admin, but CANNOT promote to owner
        var newUserId = regBody.Data.User.Id;
        var adminPromoteOwner = await adminClient.PatchAsJsonAsync($"/api/v1/users/{newUserId}/role", new { role = "owner" }, JsonOpts);
        Assert.Equal(HttpStatusCode.Forbidden, adminPromoteOwner.StatusCode);

        var adminPromoteAdmin = await adminClient.PatchAsJsonAsync($"/api/v1/users/{newUserId}/role", new { role = "admin" }, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, adminPromoteAdmin.StatusCode);

        // Owner CAN promote to owner
        var ownerPromoteOwner = await ownerClient.PatchAsJsonAsync($"/api/v1/users/{newUserId}/role", new { role = "owner" }, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, ownerPromoteOwner.StatusCode);
        var promotedBody = await ownerPromoteOwner.Content.ReadFromJsonAsync<ApiResponse<UserDto>>(JsonOpts);
        Assert.Equal("owner", promotedBody!.Data!.Role);
    }

    [Fact]
    public async Task Communities_And_Memberships_Enforce_RBAC_And_Last_Owner_Guard()
    {
        var (ownerClient, _) = await _factory.LoginAsAsync("owner@playon.test", "OwnerPassword123!");
        var (adminClient, _) = await _factory.LoginAsAsync("admin@playon.test", "AdminPassword123!");
        var (memberClient, _) = await _factory.LoginAsAsync("member@playon.test", "MemberPassword123!");

        // Admin cannot create community
        var adminCreate = await adminClient.PostAsJsonAsync("/api/v1/communities", new
        {
            name = "Unauthorized Club",
            description = "Should fail"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Forbidden, adminCreate.StatusCode);

        // Owner creates a new community
        var ownerCreate = await ownerClient.PostAsJsonAsync("/api/v1/communities", new
        {
            name = $"Test Club {Guid.NewGuid():N}",
            description = "Owner test club"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, ownerCreate.StatusCode);
        var created = (await ownerCreate.Content.ReadFromJsonAsync<ApiResponse<CommunityDto>>(JsonOpts))!.Data!;
        Assert.Equal("owner", created.MyRole);

        // Add member by email
        var addMember = await ownerClient.PostAsJsonAsync($"/api/v1/communities/{created.Id}/members", new
        {
            email = "member@playon.test",
            role = "member"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, addMember.StatusCode);
        var addedMembership = (await addMember.Content.ReadFromJsonAsync<ApiResponse<CommunityMemberDto>>(JsonOpts))!.Data!;

        // Mobile member can now see the community
        var memberView = await memberClient.GetAsync($"/api/v1/communities/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, memberView.StatusCode);

        // Cannot demote sole owner
        var membersRes = await ownerClient.GetFromJsonAsync<ApiResponse<CommunityMembersPayload>>(
            $"/api/v1/communities/{created.Id}/members", JsonOpts);
        var ownerMembership = membersRes!.Data!.Members.First(m => m.Role == "owner");
        Assert.True(ownerMembership.IsLastOwner);

        var demoteLastOwner = await ownerClient.PatchAsJsonAsync(
            $"/api/v1/communities/{created.Id}/members/{ownerMembership.Id}",
            new { role = "admin" },
            JsonOpts);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, demoteLastOwner.StatusCode);

        // Archive blocks member changes & hides from mobile
        var archiveRes = await ownerClient.PatchAsync($"/api/v1/communities/{created.Id}/archive", null);
        Assert.Equal(HttpStatusCode.OK, archiveRes.StatusCode);

        var memberViewArchived = await memberClient.GetAsync($"/api/v1/communities/{created.Id}");
        Assert.Equal(HttpStatusCode.NotFound, memberViewArchived.StatusCode);

        var removeWhileArchived = await ownerClient.DeleteAsync($"/api/v1/communities/{created.Id}/members/{addedMembership.Id}");
        Assert.Equal(HttpStatusCode.UnprocessableEntity, removeWhileArchived.StatusCode);

        // Restore and delete empty community
        var restoreRes = await ownerClient.PatchAsync($"/api/v1/communities/{created.Id}/restore", null);
        Assert.Equal(HttpStatusCode.OK, restoreRes.StatusCode);

        var deleteRes = await ownerClient.DeleteAsync($"/api/v1/communities/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, deleteRes.StatusCode);
    }

    [Fact]
    public async Task Schedules_Recurring_And_Mobile_Endpoints_Work_EndToEnd()
    {
        var (adminClient, _) = await _factory.LoginAsAsync("admin@playon.test", "AdminPassword123!");
        var (memberClient, _) = await _factory.LoginAsAsync("member@playon.test", "MemberPassword123!");

        var communities = await adminClient.GetFromJsonAsync<PaginatedResponse<CommunityDto>>("/api/v1/communities", JsonOpts);
        var communityId = communities!.Data[0].Id;

        // Create one-time running schedule
        var createSchedule = await adminClient.PostAsJsonAsync("/api/v1/schedules", new
        {
            community_id = communityId,
            title = "Morning 5K Run",
            description = "Easy pace",
            schedule_date = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(10)).ToString("yyyy-MM-dd"),
            start_time = "06:30",
            timezone = "Asia/Jakarta",
            duration_minutes = 45,
            location = "GBK Gate A",
            distance_km = 5.0m,
            difficulty = "beginner"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, createSchedule.StatusCode);
        var schedule = (await createSchedule.Content.ReadFromJsonAsync<ApiResponse<ScheduleDto>>(JsonOpts))!.Data!;

        // Mobile member can read the community's schedules
        var mobileSchedules = await memberClient.GetFromJsonAsync<PaginatedResponse<ScheduleDto>>(
            $"/api/v1/communities/{communityId}/schedules", JsonOpts);
        Assert.Contains(mobileSchedules!.Data, s => s.Id == schedule.Id);

        // Create daily recurring schedule and verify automatic occurrence generation
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var createRecurring = await adminClient.PostAsJsonAsync("/api/v1/recurring-schedules", new
        {
            community_id = communityId,
            title = "Daily Sunrise Jog",
            start_time = "06:00",
            duration_minutes = 30,
            location = "Park Loop",
            distance_km = 3.5m,
            difficulty = "beginner",
            frequency = "daily",
            starts_on = today.ToString("yyyy-MM-dd"),
            ends_on = today.AddDays(3).ToString("yyyy-MM-dd"),
            timezone = "Asia/Jakarta",
            is_active = true
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, createRecurring.StatusCode);
        using var recDoc = JsonDocument.Parse(await createRecurring.Content.ReadAsStringAsync());
        var generatedCount = recDoc.RootElement.GetProperty("data").GetProperty("generated_occurrences").GetInt32();
        Assert.True(generatedCount >= 3);

        // Cancel one-time schedule & verify editing cancelled schedule is blocked
        var cancelRes = await adminClient.PatchAsync($"/api/v1/schedules/{schedule.Id}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, cancelRes.StatusCode);

        var editCancelled = await adminClient.PutAsJsonAsync($"/api/v1/schedules/{schedule.Id}", new
        {
            title = "Should Fail",
            start_time = "07:00",
            timezone = "Asia/Jakarta"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, editCancelled.StatusCode);
    }

    [Fact]
    public async Task Events_Draft_Poster_Publish_And_Mobile_Visibility_Work_EndToEnd()
    {
        var (ownerClient, _) = await _factory.LoginAsAsync("owner@playon.test", "OwnerPassword123!");
        var (memberClient, _) = await _factory.LoginAsAsync("member@playon.test", "MemberPassword123!");

        var communities = await ownerClient.GetFromJsonAsync<PaginatedResponse<CommunityDto>>("/api/v1/communities", JsonOpts);
        var communityId = communities!.Data[0].Id;

        // Create draft event without poster
        using var createForm = new MultipartFormDataContent();
        createForm.Add(new StringContent(communityId.ToString()), "community_id");
        createForm.Add(new StringContent("City 10K Fun Run"), "title");
        createForm.Add(new StringContent("Annual community race"), "description");
        createForm.Add(new StringContent("Monas Square"), "location_name");
        createForm.Add(new StringContent("2027-02-10T06:00"), "starts_at_local");
        createForm.Add(new StringContent("2027-02-10T10:00"), "ends_at_local");
        createForm.Add(new StringContent("Asia/Jakarta"), "timezone");
        createForm.Add(new StringContent("200"), "capacity");

        var createRes = await ownerClient.PostAsync("/api/v1/events", createForm);
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var ev = (await createRes.Content.ReadFromJsonAsync<ApiResponse<EventDto>>(JsonOpts))!.Data!;
        Assert.Equal("draft", ev.Status);

        // Publishing without poster must fail (422)
        var publishFail = await ownerClient.PatchAsync($"/api/v1/events/{ev.Id}/publish", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, publishFail.StatusCode);

        // Upload a minimal PNG poster via PUT /events/{id}
        var tinyPng = Convert.FromBase64String(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8b8AAAAASUVORK5CYII=");
        using var updateForm = new MultipartFormDataContent();
        updateForm.Add(new StringContent("City 10K Fun Run"), "title");
        updateForm.Add(new StringContent("Annual community race"), "description");
        updateForm.Add(new StringContent("Monas Square"), "location_name");
        updateForm.Add(new StringContent("2027-02-10T06:00"), "starts_at_local");
        updateForm.Add(new StringContent("2027-02-10T10:00"), "ends_at_local");
        updateForm.Add(new StringContent("Asia/Jakarta"), "timezone");
        updateForm.Add(new StringContent("200"), "capacity");
        var fileContent = new ByteArrayContent(tinyPng);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        updateForm.Add(fileContent, "poster", "poster.png");

        var updateRes = await ownerClient.PutAsync($"/api/v1/events/{ev.Id}", updateForm);
        Assert.Equal(HttpStatusCode.OK, updateRes.StatusCode);

        // Now publish succeeds
        var publishOk = await ownerClient.PatchAsync($"/api/v1/events/{ev.Id}/publish", null);
        Assert.Equal(HttpStatusCode.OK, publishOk.StatusCode);

        // Mobile member can view published event AND stream its poster
        var mobileEvents = await memberClient.GetFromJsonAsync<PaginatedResponse<EventDto>>(
            $"/api/v1/communities/{communityId}/events", JsonOpts);
        Assert.Contains(mobileEvents!.Data, e => e.Id == ev.Id);

        var posterRes = await memberClient.GetAsync($"/api/v1/events/{ev.Id}/poster");
        Assert.Equal(HttpStatusCode.OK, posterRes.StatusCode);
        Assert.Equal("image/png", posterRes.Content.Headers.ContentType?.MediaType);

        // Published event cannot be deleted
        var deletePublished = await ownerClient.DeleteAsync($"/api/v1/events/{ev.Id}");
        Assert.Equal(HttpStatusCode.UnprocessableEntity, deletePublished.StatusCode);

        // Dashboard reflects new data
        var dashRes = await ownerClient.GetFromJsonAsync<ApiResponse<DashboardResponse>>("/api/v1/dashboard", JsonOpts);
        Assert.True(dashRes!.Data!.Overview.Events.Published >= 1);
    }

    [Fact]
    public async Task Event_Registration_And_Attendance_CheckIn_Work_With_Capacity_Guards()
    {
        var (ownerClient, _) = await _factory.LoginAsAsync("owner@playon.test", "OwnerPassword123!");
        var (adminClient, _) = await _factory.LoginAsAsync("admin@playon.test", "AdminPassword123!");
        var (memberClient, memberAuth) = await _factory.LoginAsAsync("member@playon.test", "MemberPassword123!");

        var communities = await ownerClient.GetFromJsonAsync<PaginatedResponse<CommunityDto>>("/api/v1/communities", JsonOpts);
        var communityId = communities!.Data[0].Id;

        // Create a published event with capacity = 1
        var tinyPng = Convert.FromBase64String(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8b8AAAAASUVORK5CYII=");
        using var createForm = new MultipartFormDataContent();
        createForm.Add(new StringContent(communityId.ToString()), "community_id");
        createForm.Add(new StringContent("Limited 5K Time Trial"), "title");
        createForm.Add(new StringContent("GBK Track"), "location_name");
        createForm.Add(new StringContent("2027-03-10T06:00"), "starts_at_local");
        createForm.Add(new StringContent("2027-03-10T08:00"), "ends_at_local");
        createForm.Add(new StringContent("Asia/Jakarta"), "timezone");
        createForm.Add(new StringContent("1"), "capacity");
        var fileContent = new ByteArrayContent(tinyPng);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        createForm.Add(fileContent, "poster", "poster.png");

        var createRes = await ownerClient.PostAsync("/api/v1/events", createForm);
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var ev = (await createRes.Content.ReadFromJsonAsync<ApiResponse<EventDto>>(JsonOpts))!.Data!;

        // Draft event rejects registration
        var draftReg = await memberClient.PostAsync($"/api/v1/events/{ev.Id}/register", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, draftReg.StatusCode);

        // Publish event
        var pubRes = await ownerClient.PatchAsync($"/api/v1/events/{ev.Id}/publish", null);
        Assert.Equal(HttpStatusCode.OK, pubRes.StatusCode);

        // Member registers cleanly (takes the 1 spot)
        var memberReg = await memberClient.PostAsync($"/api/v1/events/{ev.Id}/register", null);
        Assert.Equal(HttpStatusCode.Created, memberReg.StatusCode);

        // Capacity (1) blocks second registration
        var adminRegFull = await adminClient.PostAsync($"/api/v1/events/{ev.Id}/register", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, adminRegFull.StatusCode);

        // Admin checks in member
        var checkInRes = await adminClient.PostAsJsonAsync(
            $"/api/v1/events/{ev.Id}/attendance/check-in",
            new { user_id = memberAuth.User.Id, notes = "Bib #101" },
            JsonOpts);
        Assert.Equal(HttpStatusCode.OK, checkInRes.StatusCode);

        // Roster shows 1 registered, 1 checked in
        var roster = await adminClient.GetFromJsonAsync<ApiResponse<EventRegistrationsPayload>>(
            $"/api/v1/events/{ev.Id}/registrations", JsonOpts);
        Assert.Equal(1, roster!.Data!.RegisteredCount);
        Assert.Equal(1, roster.Data.CheckedInCount);
        Assert.True(roster.Data.Registrations[0].IsCheckedIn);

        // Undo check-in & cancel registration frees up capacity
        var undoRes = await adminClient.DeleteAsync($"/api/v1/events/{ev.Id}/attendance/{memberAuth.User.Id}");
        Assert.Equal(HttpStatusCode.OK, undoRes.StatusCode);

        var cancelReg = await memberClient.DeleteAsync($"/api/v1/events/{ev.Id}/register");
        Assert.Equal(HttpStatusCode.OK, cancelReg.StatusCode);

        var adminRegNow = await adminClient.PostAsync($"/api/v1/events/{ev.Id}/register", null);
        Assert.Equal(HttpStatusCode.Created, adminRegNow.StatusCode);
    }

    [Fact]
    public async Task Running_Activities_Gpx_Import_And_Community_Leaderboard_Work()
    {
        var (memberClient, memberAuth) = await _factory.LoginAsAsync("member@playon.test", "MemberPassword123!");
        var communities = await memberClient.GetFromJsonAsync<PaginatedResponse<CommunityDto>>("/api/v1/communities?scope=mobile", JsonOpts);
        var communityId = communities!.Data[0].Id;

        // 1. Record a GPS run (distance auto-calculated via Haversine from route_points)
        var gpsRes = await memberClient.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Morning GPS Shakeout",
            source = "gps",
            moving_time_seconds = 600,
            starts_at = DateTime.UtcNow.AddHours(-2).ToString("O"),
            timezone = "Asia/Jakarta",
            community_id = communityId,
            route_points = new[]
            {
                new[] { -6.2185, 106.8020 },
                new[] { -6.2140, 106.8020 },
                new[] { -6.2095, 106.8020 }
            }
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, gpsRes.StatusCode);
        var gpsActivity = (await gpsRes.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.True(gpsActivity.DistanceMeters > 900);
        Assert.Equal(3, gpsActivity.RoutePointsCount);

        // 2. Import a real GPX XML file
        var gpxXml = """
            <?xml version="1.0" encoding="UTF-8"?>
            <gpx version="1.1" creator="AwurawurunTest" xmlns="http://www.topografix.com/GPX/1/1">
              <trk>
                <name>Senayan GPX Loop</name>
                <trkseg>
                  <trkpt lat="-6.2185" lon="106.8020"><ele>10</ele><time>2026-12-21T06:00:00Z</time></trkpt>
                  <trkpt lat="-6.2140" lon="106.8020"><ele>15</ele><time>2026-12-21T06:03:00Z</time></trkpt>
                  <trkpt lat="-6.2095" lon="106.8020"><ele>22</ele><time>2026-12-21T06:06:00Z</time></trkpt>
                </trkseg>
              </trk>
            </gpx>
            """;
        using var gpxForm = new MultipartFormDataContent();
        gpxForm.Add(new StringContent(communityId.ToString()), "community_id");
        gpxForm.Add(new StringContent("Asia/Jakarta"), "timezone");
        gpxForm.Add(new ByteArrayContent(System.Text.Encoding.UTF8.GetBytes(gpxXml)), "file", "senayan.gpx");

        var gpxRes = await memberClient.PostAsync("/api/v1/activities/import-gpx", gpxForm);
        Assert.Equal(HttpStatusCode.Created, gpxRes.StatusCode);
        var gpxActivity = (await gpxRes.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.Equal("gpx", gpxActivity.Source);
        Assert.Equal("Senayan GPX Loop", gpxActivity.Title);
        Assert.True(gpxActivity.DistanceMeters > 900);
        Assert.Equal(12.0, gpxActivity.ElevationGainMeters);

        // 3. Verify Community Leaderboard aggregates both runs
        var leaderboard = await memberClient.GetFromJsonAsync<ApiResponse<CommunityLeaderboardPayload>>(
            $"/api/v1/communities/{communityId}/leaderboard?period=all", JsonOpts);
        Assert.NotNull(leaderboard?.Data);
        var entry = leaderboard!.Data!.Entries.First(e => e.UserId == memberAuth.User.Id);
        Assert.True(entry.ActivitiesCount >= 2);
        Assert.True(entry.TotalDistanceMeters > 1800);
    }

    [Fact]
    public async Task Ranked_Mode_Curated_Routes_Progression_PaceWilli_Unlock_AntiCheat_And_Delete_Recalc_Work()
    {
        var anon = _factory.CreateClient();
        var email = $"ranked-{Guid.NewGuid():N}@playon.test";
        var regRes = await anon.PostAsJsonAsync("/api/v1/auth/register", new
        {
            name = "Ranked Runner",
            email,
            password = "Password123!",
            role = "member",
            device_name = "ios-ranked-test"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, regRes.StatusCode);

        var (client, _) = await _factory.LoginAsAsync(email, "Password123!");

        // 1. Seeded 10 Semarang curated routes across 4 tiers, Pace Willi initially locked
        var routesRes = await client.GetFromJsonAsync<ApiResponse<List<RecommendedRouteSummaryDto>>>(
            "/api/v1/ranked/routes", JsonOpts);
        Assert.NotNull(routesRes?.Data);
        Assert.Equal(10, routesRes!.Data!.Count);
        Assert.All(routesRes.Data, r => Assert.True(r.ThumbnailPoints.Length >= 10));
        Assert.All(routesRes.Data.Where(r => r.Tier == "pace_willi"), r => Assert.True(r.IsLocked));

        var beginnerSummary = routesRes.Data.First(r => r.Tier == "beginner");
        var beginnerDetail = (await client.GetFromJsonAsync<ApiResponse<RecommendedRouteDetailDto>>(
            $"/api/v1/ranked/routes/{beginnerSummary.Id}", JsonOpts))!.Data!;
        Assert.True(beginnerDetail.RoutePoints.Length >= 30);

        // 2. Pace Willi attempt while locked saves as unranked (0 XP)
        var lockedAttempt = await client.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Too Early Pace Willi",
            source = "gps",
            distance_meters = 16000,
            moving_time_seconds = 4800,
            elevation_gain_meters = 350,
            starts_at = DateTime.UtcNow.AddHours(-5).ToString("O"),
            timezone = "Asia/Jakarta",
            run_mode = "ranked",
            ranked_tier = "pace_willi"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, lockedAttempt.StatusCode);
        var lockedAct = (await lockedAttempt.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.False(lockedAct.RankedCompleted);
        Assert.Equal(0, lockedAct.XpEarned);
        Assert.NotNull(lockedAct.RankedResult);
        Assert.False(lockedAct.RankedResult!.RankedCompleted);

        // 3. Anti-cheat (< 2:45/km) and manual run both save cleanly with 0 XP
        var cheaterAttempt = await client.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Motorcycle Run",
            source = "gps",
            distance_meters = 5000,
            moving_time_seconds = 600, // 2:00/km
            starts_at = DateTime.UtcNow.AddHours(-4).ToString("O"),
            timezone = "Asia/Jakarta",
            run_mode = "ranked",
            ranked_tier = "beginner"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, cheaterAttempt.StatusCode);
        var cheaterAct = (await cheaterAttempt.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.False(cheaterAct.RankedCompleted);
        Assert.Equal(0, cheaterAct.XpEarned);

        var manualAttempt = await client.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Manual 5K",
            source = "manual",
            distance_meters = 5000,
            moving_time_seconds = 1800,
            starts_at = DateTime.UtcNow.AddHours(-3).ToString("O"),
            timezone = "Asia/Jakarta",
            run_mode = "ranked",
            ranked_tier = "beginner"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, manualAttempt.StatusCode);
        var manualAct = (await manualAttempt.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.False(manualAct.RankedCompleted);
        Assert.Equal(0, manualAct.XpEarned);

        // 4. Complete a Beginner curated route using its real road-snapped points -> Lv 1 to Lv 2 + first-clear bonus
        var curatedRes = await client.PostAsJsonAsync("/api/v1/activities", new
        {
            title = beginnerDetail.Name,
            source = "gps",
            distance_meters = beginnerDetail.DistanceMeters,
            moving_time_seconds = (int)(beginnerDetail.DistanceKm * 390), // ~6:30/km
            elevation_gain_meters = 15,
            starts_at = DateTime.UtcNow.AddHours(-2).ToString("O"),
            timezone = "Asia/Jakarta",
            route_points = beginnerDetail.RoutePoints,
            run_mode = "ranked",
            ranked_tier = "beginner",
            recommended_route_id = beginnerDetail.Id
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, curatedRes.StatusCode);
        var curatedAct = (await curatedRes.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.True(curatedAct.RankedCompleted);
        Assert.True(curatedAct.RouteMatchPercent >= 95.0);
        Assert.NotNull(curatedAct.RankedResult);
        Assert.Equal(100, curatedAct.RankedResult!.BaseXp);
        Assert.Equal(50, curatedAct.RankedResult.FirstClearBonusXp);
        Assert.True(curatedAct.RankedResult.LeveledUp);
        Assert.Equal(2, curatedAct.RankedResult.NewLevel);
        Assert.Contains(curatedAct.RankedResult.NewlyEarnedBadges, b => b.BadgeCode == "tier_beginner");
        Assert.Contains(curatedAct.RankedResult.NewlyEarnedBadges, b => b.BadgeCode == $"route_{beginnerDetail.Slug}");

        // 5. Complete a Hard Own Route (10.5 km) -> unlocks Pace Willi immediately!
        var hardRes = await client.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Hard 10.5K Tempo",
            source = "gps",
            distance_meters = 10500,
            moving_time_seconds = 3600,
            elevation_gain_meters = 125,
            starts_at = DateTime.UtcNow.AddHours(-1).ToString("O"),
            timezone = "Asia/Jakarta",
            run_mode = "ranked",
            ranked_tier = "hard"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, hardRes.StatusCode);
        var hardAct = (await hardRes.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.True(hardAct.RankedCompleted);
        Assert.True(hardAct.RankedResult!.PaceWilliUnlocked);
        Assert.True(hardAct.RankedResult.PaceWilliJustUnlocked);

        // Verify Pace Willi routes are now unlocked
        var bossRoutes = (await client.GetFromJsonAsync<ApiResponse<List<RecommendedRouteSummaryDto>>>(
            "/api/v1/ranked/routes?tier=pace_willi", JsonOpts))!.Data!;
        Assert.Equal(2, bossRoutes.Count);
        Assert.All(bossRoutes, r => Assert.False(r.IsLocked));

        // 6. Complete a Pace Willi Own Route (16 km at 4:52/km) -> earns Pace Willi Slayer badge
        var bossRes = await client.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Pace Willi Speed Boss",
            source = "gps",
            distance_meters = 16000,
            moving_time_seconds = 4680, // 4:52.5/km <= 5:15/km
            elevation_gain_meters = 100,
            starts_at = DateTime.UtcNow.AddMinutes(-20).ToString("O"),
            timezone = "Asia/Jakarta",
            run_mode = "ranked",
            ranked_tier = "pace_willi"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.Created, bossRes.StatusCode);
        var bossAct = (await bossRes.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.True(bossAct.RankedCompleted);
        Assert.Equal(700, bossAct.RankedResult!.BaseXp);
        Assert.Contains(bossAct.RankedResult.NewlyEarnedBadges, b => b.BadgeCode == "boss_pace_willi");

        var profileBeforeDelete = (await client.GetFromJsonAsync<ApiResponse<RankedProfileDto>>(
            "/api/v1/ranked/profile", JsonOpts))!.Data!;
        Assert.Equal(3, profileBeforeDelete.CompletedRankedRuns);
        Assert.True(profileBeforeDelete.TotalXp >= 1000);

        // 7. Deleting a Ranked run recalculates XP and level cleanly
        var delRes = await client.DeleteAsync($"/api/v1/activities/{bossAct.Id}");
        Assert.Equal(HttpStatusCode.OK, delRes.StatusCode);

        var profileAfterDelete = (await client.GetFromJsonAsync<ApiResponse<RankedProfileDto>>(
            "/api/v1/ranked/profile", JsonOpts))!.Data!;
        Assert.Equal(2, profileAfterDelete.CompletedRankedRuns);
        Assert.Equal(profileBeforeDelete.TotalXp - bossAct.XpEarned, profileAfterDelete.TotalXp);
        Assert.DoesNotContain(profileAfterDelete.Badges, b => b.BadgeCode == "boss_pace_willi");
    }

    [Fact]
    public async Task Gpx_Import_Noisy_Flat_Elevation_Is_Filtered_Near_Zero()
    {
        var (memberClient, _) = await _factory.LoginAsAsync("member@playon.test", "MemberPassword123!");

        // Simulate 40 flat Semarang GPS points with +-7m altitude jitter around 10m
        var sb = new System.Text.StringBuilder();
        sb.AppendLine("""<?xml version="1.0" encoding="UTF-8"?>""");
        sb.AppendLine("""<gpx version="1.1" creator="FlatNoiseTest" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Semarang Flat Noise</name><trkseg>""");
        var noise = new[] { 0.0, 6.5, -5.2, 4.8, -6.1, 3.2, -4.4, 7.0, -5.8, 2.5 };
        var startTime = new DateTime(2026, 12, 23, 6, 0, 0, DateTimeKind.Utc);
        for (var i = 0; i < 40; i++)
        {
            var lat = -6.9822 + i * 0.00025; // ~28m per step
            var lon = 110.4008;
            var ele = 10.0 + noise[i % noise.Length];
            var ts = startTime.AddSeconds(i * 15).ToString("O");
            sb.AppendLine($"""<trkpt lat="{lat.ToString(System.Globalization.CultureInfo.InvariantCulture)}" lon="{lon.ToString(System.Globalization.CultureInfo.InvariantCulture)}"><ele>{ele.ToString(System.Globalization.CultureInfo.InvariantCulture)}</ele><time>{ts}</time></trkpt>""");
        }
        sb.AppendLine("</trkseg></trk></gpx>");

        using var form = new MultipartFormDataContent();
        form.Add(new StringContent("Asia/Jakarta"), "timezone");
        form.Add(new ByteArrayContent(System.Text.Encoding.UTF8.GetBytes(sb.ToString())), "file", "semarang-flat.gpx");

        var res = await memberClient.PostAsync("/api/v1/activities/import-gpx", form);
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        var activity = (await res.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(JsonOpts))!.Data!;
        Assert.True((activity.ElevationGainMeters ?? 0) <= 4.0, $"Expected flat noisy gain <= 4m, got {activity.ElevationGainMeters}");
    }
}
