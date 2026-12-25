using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Awurun.Api.DTOs;
using Awurun.Api.Services;

namespace Awurun.Tests;

public class FakeGeminiVisionClient : IGeminiVisionClient
{
    public GeminiKalcerAnalysis NextResponse { get; set; } = new(
        PersonCount: 1,
        IsFullBodyVisible: true,
        FramingFeedback: string.Empty,
        ShoeType: "high_stack_or_carbon",
        TopType: "singlet",
        BottomType: "split_shorts_or_half_tights",
        HasSportSunglasses: true,
        HasRunningCapOrHeadband: false,
        HasHydrationVestOrBelt: false,
        HasCrewRunningSocks: true,
        HasSportsWatch: true,
        OutfitColorCoordination: 8,
        RoastComment: "Carbon stack and half-tights, ready for Sunday morning Car Free Day.",
        UpgradeTip: "Add a lightweight running cap to max out your Kalcer look.");

    public Exception? NextException { get; set; }

    public int CallCount { get; private set; }

    public Task<GeminiKalcerAnalysis> AnalyzeRunningOutfitAsync(
        byte[] imageBytes,
        string mimeType,
        CancellationToken ct = default)
    {
        CallCount++;
        if (NextException is not null)
        {
            var ex = NextException;
            NextException = null;
            throw ex;
        }

        return Task.FromResult(NextResponse);
    }
}

public class KalcerCheckTests : IClassFixture<TestAppFactory>
{
    private readonly TestAppFactory _factory;

    // Minimal valid JPEG header + bytes for testing magic-byte validation
    private static readonly byte[] TinyValidJpeg =
    [
        0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
        0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xFF, 0xD9
    ];

    public KalcerCheckTests(TestAppFactory factory)
    {
        _factory = factory;
    }

    private async Task<long> CreateSampleActivityAsync(HttpClient client, string title = "Morning Kalcer Test")
    {
        var resp = await client.PostAsJsonAsync(
            "/api/v1/activities",
            new
            {
                title,
                source = "gps",
                distance_meters = 5200,
                moving_time_seconds = 1620,
                elapsed_time_seconds = 1650,
                starts_at = DateTime.UtcNow.AddMinutes(-30).ToString("O"),
                timezone = "Asia/Jakarta",
                route_points = new[] { new[] { -6.9904, 110.4229 }, new[] { -6.9850, 110.4250 } }
            },
            TestAppFactory.JsonOptions);

        resp.EnsureSuccessStatusCode();
        var body = await resp.Content.ReadFromJsonAsync<ApiResponse<RunningActivityDto>>(TestAppFactory.JsonOptions);
        Assert.NotNull(body?.Data);
        return body!.Data!.Id;
    }

    private static MultipartFormDataContent BuildPhotoForm(byte[] bytes, string fileName = "fit.jpg", string contentType = "image/jpeg")
    {
        var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(bytes);
        fileContent.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
        form.Add(fileContent, "photo", fileName);
        return form;
    }

    [Fact]
    public void ScoringService_Rejects_Zero_Multiple_And_NotFullBody()
    {
        var noPerson = KalcerScoringService.Evaluate(
            new GeminiKalcerAnalysis(0, false, "", "running_shoes", "singlet", "running_shorts", false, false, false, false, false, 5, "", ""),
            DateTime.UtcNow);
        Assert.False(noPerson.IsValid);
        Assert.Equal("no_person", noPerson.InvalidReason);
        Assert.Null(noPerson.Result);

        var multi = KalcerScoringService.Evaluate(
            new GeminiKalcerAnalysis(2, true, "", "running_shoes", "singlet", "running_shorts", false, false, false, false, false, 5, "", ""),
            DateTime.UtcNow);
        Assert.False(multi.IsValid);
        Assert.Equal("multiple_people", multi.InvalidReason);
        Assert.Null(multi.Result);

        var cropped = KalcerScoringService.Evaluate(
            new GeminiKalcerAnalysis(1, false, "Step back so your shoes are visible.", "running_shoes", "singlet", "running_shorts", false, false, false, false, false, 5, "", ""),
            DateTime.UtcNow);
        Assert.False(cropped.IsValid);
        Assert.Equal("not_full_body", cropped.InvalidReason);
        Assert.Contains("shoes", cropped.FramingFeedback!, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void ScoringService_PeakKalcer_And_PureMlayu_DeterministicScores()
    {
        // Peak Kalcer: 25 + 18 + 18 + 15 + 10 + 10 + 8 + 6 + 9 = 119 -> capped at 100
        var peak = KalcerScoringService.Evaluate(
            new GeminiKalcerAnalysis(
                1, true, "",
                "high_stack_or_carbon", "singlet", "split_shorts_or_half_tights",
                true, true, true, true, true, 9,
                "Full race-day kit ready for podium splits.",
                "Already maxed out, keep the stride sharp."),
            DateTime.UtcNow);

        Assert.True(peak.IsValid);
        Assert.NotNull(peak.Result);
        Assert.Equal(100, peak.Result!.Score);
        Assert.Equal("kalcer", peak.Result.Verdict);
        Assert.Equal("Certified Kalcer Runner", peak.Result.TierLabel);
        Assert.Contains(peak.Result.Breakdown, b => b.Code == "high_stack_shoes" && b.Points == 25);
        Assert.Contains(peak.Result.Breakdown, b => b.Code == "sport_shades" && b.Points == 15);

        // Pure Mlayu: cotton tee + casual sneakers + casual shorts + color 4 = 4
        var mlayu = KalcerScoringService.Evaluate(
            new GeminiKalcerAnalysis(
                1, true, "",
                "casual_sneakers", "cotton_tshirt", "casual_shorts_or_pants",
                false, false, false, false, false, 4,
                "Cotton tee and casual kicks, pure mlayu energy.",
                "Swap into dedicated running shoes and a technical jersey."),
            DateTime.UtcNow);

        Assert.True(mlayu.IsValid);
        Assert.NotNull(mlayu.Result);
        Assert.True(mlayu.Result!.Score < 45);
        Assert.Equal("not_kalcer", mlayu.Result.Verdict);
        Assert.Equal("Pure Mlayu, Zero Kalcer", mlayu.Result.TierLabel);
    }

    [Fact]
    public async Task KalcerCheck_Endpoint_EndToEnd_Persistence_Validation_And_Guards()
    {
        var (memberClient, _) = await _factory.LoginAsAsync("member@playon.test", "MemberPassword123!");
        var (otherClient, _) = await _factory.LoginAsAsync("admin@playon.test", "AdminPassword123!");

        var activityId = await CreateSampleActivityAsync(memberClient, "Simpang Lima Kalcer Run");

        // 1. Unauthorized other user (non-super-admin) -> 403 Forbidden
        var forbiddenResp = await otherClient.PostAsync(
            $"/api/v1/activities/{activityId}/kalcer-check",
            BuildPhotoForm(TinyValidJpeg));
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenResp.StatusCode);

        // 2. Invalid MIME type -> 422 with friendly message
        var badMimeResp = await memberClient.PostAsync(
            $"/api/v1/activities/{activityId}/kalcer-check",
            BuildPhotoForm("not-an-image"u8.ToArray(), "notes.pdf", "application/pdf"));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, badMimeResp.StatusCode);

        // 3. File > 2 MB -> 422 with friendly message
        var hugeBytes = new byte[KalcerCheckService.MaxPhotoBytes + 1024];
        hugeBytes[0] = 0xFF;
        hugeBytes[1] = 0xD8;
        hugeBytes[2] = 0xFF;
        var tooBigResp = await memberClient.PostAsync(
            $"/api/v1/activities/{activityId}/kalcer-check",
            BuildPhotoForm(hugeBytes));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, tooBigResp.StatusCode);

        // 4. Valid Peak Kalcer check -> 200 OK & persisted
        _factory.GeminiMock.NextResponse = new GeminiKalcerAnalysis(
            1, true, "",
            "high_stack_or_carbon", "singlet", "split_shorts_or_half_tights",
            true, false, false, true, true, 8,
            "High-stack carbon and half-tights, certified Car Free Day drip.",
            "Add a running visor to hit 100.");

        var validResp = await memberClient.PostAsync(
            $"/api/v1/activities/{activityId}/kalcer-check",
            BuildPhotoForm(TinyValidJpeg));
        Assert.Equal(HttpStatusCode.OK, validResp.StatusCode);

        var validPayload = await validResp.Content.ReadFromJsonAsync<ApiResponse<KalcerCheckResponse>>(TestAppFactory.JsonOptions);
        Assert.NotNull(validPayload?.Data);
        Assert.True(validPayload!.Data!.IsValid);
        Assert.Equal("kalcer", validPayload.Data.Result!.Verdict);
        Assert.Equal(98, validPayload.Data.Result.Score); // 25+18+18+15+8+6+8 = 98
        Assert.Equal(1, validPayload.Data.ChecksUsedOnActivity);

        // 5. Invalid framing retry (2 people) must NOT overwrite existing valid result or increment check count
        _factory.GeminiMock.NextResponse = new GeminiKalcerAnalysis(
            2, true, "Two runners visible.",
            "casual_sneakers", "cotton_tshirt", "casual_shorts_or_pants",
            false, false, false, false, false, 3, "", "");

        var invalidResp = await memberClient.PostAsync(
            $"/api/v1/activities/{activityId}/kalcer-check",
            BuildPhotoForm(TinyValidJpeg));
        Assert.Equal(HttpStatusCode.OK, invalidResp.StatusCode);
        var invalidPayload = await invalidResp.Content.ReadFromJsonAsync<ApiResponse<KalcerCheckResponse>>(TestAppFactory.JsonOptions);
        Assert.False(invalidPayload!.Data!.IsValid);
        Assert.Equal("multiple_people", invalidPayload.Data.InvalidReason);
        Assert.Equal(1, invalidPayload.Data.ChecksUsedOnActivity);

        // Verify GET /api/v1/activities/{id} still has the valid 98% Kalcer result
        var detailResp = await memberClient.GetFromJsonAsync<ApiResponse<RunningActivityDto>>(
            $"/api/v1/activities/{activityId}",
            TestAppFactory.JsonOptions);
        Assert.NotNull(detailResp?.Data?.Kalcer);
        Assert.Equal(98, detailResp!.Data!.Kalcer!.Score);
        Assert.Equal("kalcer", detailResp.Data.Kalcer.Verdict);
        Assert.Equal(1, detailResp.Data.KalcerCheckCount);

        // 6. Use 2 more valid checks (total 3 on this activity), then 4th must return 429 TooManyRequests
        _factory.GeminiMock.NextResponse = new GeminiKalcerAnalysis(
            1, true, "",
            "running_shoes", "technical_jersey", "running_shorts",
            false, true, false, false, true, 7,
            "Clean everyday training kit.",
            "Throw on sport sunglasses for instant Kalcer points.");

        var check2 = await memberClient.PostAsync($"/api/v1/activities/{activityId}/kalcer-check", BuildPhotoForm(TinyValidJpeg));
        Assert.Equal(HttpStatusCode.OK, check2.StatusCode);

        var check3 = await memberClient.PostAsync($"/api/v1/activities/{activityId}/kalcer-check", BuildPhotoForm(TinyValidJpeg));
        Assert.Equal(HttpStatusCode.OK, check3.StatusCode);

        var check4 = await memberClient.PostAsync($"/api/v1/activities/{activityId}/kalcer-check", BuildPhotoForm(TinyValidJpeg));
        Assert.Equal(HttpStatusCode.TooManyRequests, check4.StatusCode);
    }
}
