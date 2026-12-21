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
        var (ownerClient, ownerAuth) = await _factory.LoginAsAsync("owner@awurawurun.test", "OwnerPassword123!");
        Assert.Equal("owner", ownerAuth.User.Role);
        Assert.True(ownerAuth.User.CanAccessDashboard);

        var (adminClient, adminAuth) = await _factory.LoginAsAsync("admin@awurawurun.test", "AdminPassword123!");
        Assert.Equal("admin", adminAuth.User.Role);
        Assert.True(adminAuth.User.CanAccessDashboard);

        var (memberClient, memberAuth) = await _factory.LoginAsAsync("member@awurawurun.test", "MemberPassword123!");
        Assert.Equal("member", memberAuth.User.Role);
        Assert.False(memberAuth.User.CanAccessDashboard);

        // Register a new user with explicit role "member", block "super_admin"
        var anon = _factory.CreateClient();
        var badReg = await anon.PostAsJsonAsync("/api/v1/auth/register", new
        {
            name = "Bad Actor",
            email = "bad@awurawurun.test",
            password = "Password123!",
            role = "super_admin"
        }, JsonOpts);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, badReg.StatusCode);

        var regEmail = $"runner-{Guid.NewGuid():N}@awurawurun.test";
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
        var (ownerClient, _) = await _factory.LoginAsAsync("owner@awurawurun.test", "OwnerPassword123!");
        var (adminClient, _) = await _factory.LoginAsAsync("admin@awurawurun.test", "AdminPassword123!");
        var (memberClient, _) = await _factory.LoginAsAsync("member@awurawurun.test", "MemberPassword123!");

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
            email = "member@awurawurun.test",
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
        var (adminClient, _) = await _factory.LoginAsAsync("admin@awurawurun.test", "AdminPassword123!");
        var (memberClient, _) = await _factory.LoginAsAsync("member@awurawurun.test", "MemberPassword123!");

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
        var (ownerClient, _) = await _factory.LoginAsAsync("owner@awurawurun.test", "OwnerPassword123!");
        var (memberClient, _) = await _factory.LoginAsAsync("member@awurawurun.test", "MemberPassword123!");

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
        var (ownerClient, _) = await _factory.LoginAsAsync("owner@awurawurun.test", "OwnerPassword123!");
        var (adminClient, _) = await _factory.LoginAsAsync("admin@awurawurun.test", "AdminPassword123!");
        var (memberClient, memberAuth) = await _factory.LoginAsAsync("member@awurawurun.test", "MemberPassword123!");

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
        var (memberClient, memberAuth) = await _factory.LoginAsAsync("member@awurawurun.test", "MemberPassword123!");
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
}
