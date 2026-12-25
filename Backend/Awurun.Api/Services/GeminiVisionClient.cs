using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Awurun.Api.Services;

public record GeminiKalcerAnalysis(
    [property: JsonPropertyName("person_count")] int PersonCount,
    [property: JsonPropertyName("is_full_body_visible")] bool IsFullBodyVisible,
    [property: JsonPropertyName("framing_feedback")] string FramingFeedback,
    [property: JsonPropertyName("shoe_type")] string ShoeType,
    [property: JsonPropertyName("top_type")] string TopType,
    [property: JsonPropertyName("bottom_type")] string BottomType,
    [property: JsonPropertyName("has_sport_sunglasses")] bool HasSportSunglasses,
    [property: JsonPropertyName("has_running_cap_or_headband")] bool HasRunningCapOrHeadband,
    [property: JsonPropertyName("has_hydration_vest_or_belt")] bool HasHydrationVestOrBelt,
    [property: JsonPropertyName("has_crew_running_socks")] bool HasCrewRunningSocks,
    [property: JsonPropertyName("has_sports_watch")] bool HasSportsWatch,
    [property: JsonPropertyName("outfit_color_coordination")] int OutfitColorCoordination,
    [property: JsonPropertyName("roast_comment")] string RoastComment,
    [property: JsonPropertyName("upgrade_tip")] string UpgradeTip
);

public interface IGeminiVisionClient
{
    Task<GeminiKalcerAnalysis> AnalyzeRunningOutfitAsync(
        byte[] imageBytes,
        string mimeType,
        CancellationToken ct = default);
}

public class GeminiVisionClient(
    HttpClient httpClient,
    IConfiguration configuration,
    ILogger<GeminiVisionClient> logger) : IGeminiVisionClient
{
    private const string DefaultModel = "gemini-3.5-flash-lite";

    private static readonly JsonSerializerOptions ParseOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private const string SystemInstructionText = """
        You are PlayOn's running outfit inspector for "Kalcer or No", a playful Indonesian running culture fit check.

        STRICT SAFETY & ETHICS RULES:
        - ONLY inspect clothing, running shoes, running accessories, and color coordination.
        - NEVER comment on, judge, or mention the person's body shape, weight, height, face, skin, gender, or age.
        - NEVER use emojis or em-dash characters in any text field. Keep every message plain, clear, and friendly.

        FRAMING RULES:
        - Count every clearly visible person in the foreground/main scene (person_count).
        - Set is_full_body_visible to true ONLY if a single runner is clearly visible from head to shoes (footwear must be visible).
        - If person_count != 1 or is_full_body_visible is false, write a short, friendly framing_feedback telling the user how to retake the shot in plain everyday words.

        GEAR CLASSIFICATION RULES:
        - shoe_type:
          - "high_stack_or_carbon": thick max-cushion / super-shoe / carbon-plate style running shoes
          - "running_shoes": standard athletic running shoes
          - "casual_sneakers": lifestyle / canvas / skate / non-running sneakers
          - "sandals_or_other": sandals, boots, dress shoes, barefoot, or not clearly visible
        - top_type:
          - "singlet": sleeveless running singlet / racing tank
          - "technical_jersey": moisture-wicking athletic running t-shirt, compression top, or running jersey
          - "cotton_tshirt": everyday casual cotton t-shirt or polo
          - "casual_or_other": hoodie, jacket, button-up shirt, or other casual top
        - bottom_type:
          - "split_shorts_or_half_tights": racing split shorts or athletic running half-tights / compression tights
          - "running_shorts": standard lightweight athletic running shorts
          - "casual_shorts_or_pants": jeans, cargo/chino shorts, trousers, or non-running bottoms
        - Boolean gear flags: true only when clearly visible on the runner.
        - outfit_color_coordination: integer from 1 to 10 rating how cohesive the outfit's colors and styling look.
        - roast_comment: 1 short, witty Indonesian/English running-culture sentence strictly about the outfit/gear (max 140 chars, no emojis, no em dashes).
        - upgrade_tip: 1 fun, practical gear suggestion to boost the Kalcer score (max 140 chars, no emojis, no em dashes).
        """;

    private static readonly object ResponseSchema = new
    {
        type = "OBJECT",
        properties = new
        {
            person_count = new { type = "INTEGER" },
            is_full_body_visible = new { type = "BOOLEAN" },
            framing_feedback = new { type = "STRING" },
            shoe_type = new
            {
                type = "STRING",
                @enum = new[] { "high_stack_or_carbon", "running_shoes", "casual_sneakers", "sandals_or_other" }
            },
            top_type = new
            {
                type = "STRING",
                @enum = new[] { "singlet", "technical_jersey", "cotton_tshirt", "casual_or_other" }
            },
            bottom_type = new
            {
                type = "STRING",
                @enum = new[] { "split_shorts_or_half_tights", "running_shorts", "casual_shorts_or_pants" }
            },
            has_sport_sunglasses = new { type = "BOOLEAN" },
            has_running_cap_or_headband = new { type = "BOOLEAN" },
            has_hydration_vest_or_belt = new { type = "BOOLEAN" },
            has_crew_running_socks = new { type = "BOOLEAN" },
            has_sports_watch = new { type = "BOOLEAN" },
            outfit_color_coordination = new { type = "INTEGER" },
            roast_comment = new { type = "STRING" },
            upgrade_tip = new { type = "STRING" }
        },
        required = new[]
        {
            "person_count",
            "is_full_body_visible",
            "framing_feedback",
            "shoe_type",
            "top_type",
            "bottom_type",
            "has_sport_sunglasses",
            "has_running_cap_or_headband",
            "has_hydration_vest_or_belt",
            "has_crew_running_socks",
            "has_sports_watch",
            "outfit_color_coordination",
            "roast_comment",
            "upgrade_tip"
        }
    };

    public async Task<GeminiKalcerAnalysis> AnalyzeRunningOutfitAsync(
        byte[] imageBytes,
        string mimeType,
        CancellationToken ct = default)
    {
        var apiKey = configuration["Gemini:ApiKey"]?.Trim();
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            logger.LogError("Gemini:ApiKey is not configured.");
            throw new ServiceUnavailableException(
                "Kalcer Check is not set up on the server yet. Please try again later.");
        }

        var model = configuration["Gemini:Model"]?.Trim();
        if (string.IsNullOrWhiteSpace(model))
        {
            model = DefaultModel;
        }

        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent";

        var payload = new
        {
            systemInstruction = new
            {
                parts = new[] { new { text = SystemInstructionText } }
            },
            contents = new[]
            {
                new
                {
                    role = "user",
                    parts = new object[]
                    {
                        new { text = "Inspect this runner photo for framing and running outfit gear, and return strict JSON." },
                        new
                        {
                            inline_data = new
                            {
                                mime_type = mimeType,
                                data = Convert.ToBase64String(imageBytes)
                            }
                        }
                    }
                }
            },
            generationConfig = new
            {
                temperature = 0.2,
                responseMimeType = "application/json",
                responseSchema = ResponseSchema
            }
        };

        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
        request.Headers.Add("x-goog-api-key", apiKey);
        request.Content = new StringContent(
            JsonSerializer.Serialize(payload),
            Encoding.UTF8,
            "application/json");

        HttpResponseMessage response;
        try
        {
            response = await httpClient.SendAsync(request, ct);
        }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning("Gemini Vision request timed out using model {Model}.", model);
            throw new ServiceUnavailableException(
                "The outfit scanner took too long to respond. Please check your connection and try again.");
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "Network error calling Gemini Vision using model {Model}.", model);
            throw new ServiceUnavailableException(
                "We couldn't reach the outfit scanner right now. Please try again in a moment.");
        }

        using (response)
        {
            var rawBody = await response.Content.ReadAsStringAsync(ct);

            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "Gemini Vision returned HTTP {StatusCode} for model {Model}: {Body}",
                    (int)response.StatusCode,
                    model,
                    rawBody.Length > 400 ? rawBody[..400] : rawBody);

                if (response.StatusCode == HttpStatusCode.TooManyRequests)
                {
                    throw new ServiceUnavailableException(
                        "Too many runners are scanning right now. Please wait a few seconds and try again.");
                }

                throw new ServiceUnavailableException(
                    "Our outfit scanner is taking a quick break right now. Please try again in a moment.");
            }

            try
            {
                using var doc = JsonDocument.Parse(rawBody);
                var candidates = doc.RootElement.GetProperty("candidates");
                if (candidates.GetArrayLength() == 0)
                {
                    throw new InvalidOperationException("No candidates returned by Gemini.");
                }

                var parts = candidates[0].GetProperty("content").GetProperty("parts");
                string? jsonText = null;
                foreach (var part in parts.EnumerateArray())
                {
                    if (part.TryGetProperty("text", out var textEl))
                    {
                        var val = textEl.GetString();
                        if (!string.IsNullOrWhiteSpace(val))
                        {
                            jsonText = val.Trim();
                            break;
                        }
                    }
                }

                if (string.IsNullOrWhiteSpace(jsonText))
                {
                    throw new InvalidOperationException("Empty text part returned by Gemini.");
                }

                // Strip accidental markdown code fences if any
                if (jsonText.StartsWith("```", StringComparison.Ordinal))
                {
                    var firstNewline = jsonText.IndexOf('\n');
                    var lastFence = jsonText.LastIndexOf("```", StringComparison.Ordinal);
                    if (firstNewline > 0 && lastFence > firstNewline)
                    {
                        jsonText = jsonText[(firstNewline + 1)..lastFence].Trim();
                    }
                }

                var parsed = JsonSerializer.Deserialize<GeminiKalcerAnalysis>(jsonText, ParseOptions);
                if (parsed is null)
                {
                    throw new InvalidOperationException("Deserialized GeminiKalcerAnalysis was null.");
                }

                return parsed;
            }
            catch (Exception ex) when (ex is not ServiceUnavailableException)
            {
                logger.LogWarning(ex, "Failed to parse Gemini Vision JSON response.");
                throw new ServiceUnavailableException(
                    "We couldn't read that photo clearly. Please retake the photo in brighter lighting and try again.");
            }
        }
    }
}
