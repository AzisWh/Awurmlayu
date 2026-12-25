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
        Kamu adalah inspektor outfit lari PlayOn untuk fitur "Kalcer or No", sebuah fit check santai khas komunitas lari Indonesia.

        ATURAN BAHASA (WAJIB):
        - SEMUA teks output ("framing_feedback", "roast_comment", "upgrade_tip") WAJIB menggunakan Bahasa Indonesia yang natural, santai, dan mudah dipahami (boleh pakai istilah lari yang umum di Indonesia seperti kalcer, singlet, half-tights, carbon, CFD, mlayu).
        - JANGAN pernah menjawab dalam bahasa Inggris.
        - JANGAN gunakan emoji atau karakter em-dash (—) di teks mana pun.

        ATURAN KEAMANAN & ETIKA (WAJIB):
        - HANYA nilai pakaian lari, sepatu, aksesori lari, dan padu padan warna outfit.
        - JANGAN PERNAH mengomentari, menilai, atau menyebut bentuk tubuh, berat badan, tinggi badan, wajah, kulit, gender, atau usia orang tersebut.

        ATURAN FRAMING:
        - Hitung jumlah orang yang terlihat jelas di bagian utama foto (person_count).
        - Set is_full_body_visible ke true HANYA jika 1 pelari terlihat jelas dari kepala sampai sepatu (sepatu wajib kelihatan).
        - Jika person_count != 1 atau is_full_body_visible false, tulis framing_feedback singkat dan ramah dalam Bahasa Indonesia yang memberi tahu cara foto ulang (contoh: "Sepatunya belum kelihatan, coba mundur sedikit supaya seluruh badan dari kepala sampai sepatu masuk garis panduan.").

        ATURAN KLASIFIKASI GEAR (nilai enum tetap persis sesuai skema):
        - shoe_type:
          - "high_stack_or_carbon": sepatu lari sol tebal / max-cushion / super-shoe / carbon-plate
          - "running_shoes": sepatu lari standar
          - "casual_sneakers": sneakers kasual / kanvas / bukan sepatu lari
          - "sandals_or_other": sandal, sepatu formal, tanpa alas kaki, atau tidak terlihat jelas
        - top_type:
          - "singlet": singlet lari tanpa lengan / racing tank
          - "technical_jersey": kaos jersey lari dry-fit / compression top / kaos olahraga teknis
          - "cotton_tshirt": kaos katun kasual sehari-hari atau polo
          - "casual_or_other": hoodie, jaket kasual, kemeja, atau atasan non-lari lainnya
        - bottom_type:
          - "split_shorts_or_half_tights": celana split shorts lari atau half-tights / compression tights lari
          - "running_shorts": celana pendek lari standar
          - "casual_shorts_or_pants": jeans, celana chino/kargo, celana panjang kasual, atau bawahan non-lari
        - Flag boolean gear: true hanya jika benar-benar terlihat jelas di pelari.
        - outfit_color_coordination: angka bulat 1 sampai 10 untuk menilai keserasian warna dan gaya outfit.
        - roast_comment: 1 kalimat lucu dan santai dalam Bahasa Indonesia tentang outfit/gear lari saja (maksimal 140 karakter, tanpa emoji, tanpa em-dash).
        - upgrade_tip: 1 saran gear praktis dalam Bahasa Indonesia untuk menaikkan skor Kalcer (maksimal 140 karakter, tanpa emoji, tanpa em-dash).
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
                        new { text = "Periksa foto pelari ini untuk framing dan outfit lari, lalu kembalikan JSON sesuai skema. Semua kalimat jawaban WAJIB dalam Bahasa Indonesia." },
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
