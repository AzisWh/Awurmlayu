using System.Text;
using System.Text.Json;
using Awurun.Api.BackgroundJobs;
using Awurun.Api.Data;
using Awurun.Api.DTOs;
using Awurun.Api.Middleware;
using Awurun.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// Controllers + consistent snake_case JSON + clean 422 validation envelope
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower;
        options.JsonSerializerOptions.DictionaryKeyPolicy = JsonNamingPolicy.SnakeCaseLower;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context.ModelState
                .Where(kvp => kvp.Value?.Errors.Count > 0)
                .ToDictionary(
                    kvp => kvp.Key,
                    kvp => kvp.Value!.Errors.Select(e => string.IsNullOrWhiteSpace(e.ErrorMessage) ? "Invalid value." : e.ErrorMessage).ToArray());

            var payload = new ApiResponse<object?>(false, "Validation failed.", null, errors);
            return new UnprocessableEntityObjectResult(payload);
        };
    });

// OpenAPI + Scalar docs
builder.Services.AddOpenApi();

// Database provider (MySQL default, SQLite supported for local/testing)
if (!builder.Environment.IsEnvironment("Testing"))
{
    var dbProvider = builder.Configuration["Database:Provider"] ?? "MySql";
    var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required.");

    builder.Services.AddDbContext<AppDbContext>(options =>
    {
        if (string.Equals(dbProvider, "Sqlite", StringComparison.OrdinalIgnoreCase))
        {
            options.UseSqlite(connectionString);
        }
        else
        {
            options.UseMySQL(connectionString);
        }
    });
}

// JWT Bearer authentication
var jwtKey = builder.Configuration["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key is required.");
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "Awurun.Api";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "Awurun.Clients";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorization();

// CORS for Vue 3 web client & React Native / Expo dev clients
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "http://localhost:3000", "http://localhost:8081"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("AwurunClients", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

// Domain services
builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<AuthorizationService>();
builder.Services.AddScoped<CommunityMembershipService>();
builder.Services.AddScoped<CommunityService>();
builder.Services.AddScoped<RunningScheduleService>();
builder.Services.AddScoped<OccurrenceGenerationService>();
builder.Services.AddScoped<RecurringScheduleService>();
builder.Services.AddScoped<EventService>();
builder.Services.AddScoped<EventRegistrationService>();
builder.Services.AddScoped<RankedEvaluationService>();
builder.Services.AddScoped<RunningActivityService>();
builder.Services.AddHttpClient<IGeminiVisionClient, GeminiVisionClient>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(30);
});
builder.Services.AddScoped<KalcerCheckService>();

// Background occurrence generator (skip in test environment)
if (!builder.Environment.IsEnvironment("Testing"))
{
    builder.Services.AddHostedService<OccurrenceGenerationBackgroundService>();
}

var app = builder.Build();

// Auto-migrate, seed demo data (dev), and ensure curated routes exist (skip in test environment)
if (!app.Environment.IsEnvironment("Testing"))
{
    var autoMigrate = app.Configuration.GetValue("Database:AutoMigrate", false);
    var seedDemoData = app.Environment.IsDevelopment()
        || app.Configuration.GetValue("Database:SeedDemoData", false);

    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    if (autoMigrate)
    {
        await db.Database.MigrateAsync();
    }

    if (await db.Database.CanConnectAsync())
    {
        if (seedDemoData)
        {
            await DbSeeder.SeedAsync(db);
        }
        else
        {
            try
            {
                await DbSeeder.SeedRecommendedRoutesAsync(db);
            }
            catch (Exception ex)
            {
                app.Logger.LogWarning(ex, "Skipped recommended routes seeding on startup.");
            }
        }
    }
}

// Middleware pipeline
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseCors("AwurunClients");

if (app.Environment.IsDevelopment() || app.Configuration.GetValue("OpenApi:Enabled", false))
{
    app.MapOpenApi();
    app.MapScalarApiReference("/docs", options =>
    {
        options.WithTitle("Awurawurun API (.NET 10)");
    });
}

app.UseAuthentication();
app.UseMiddleware<CurrentUserMiddleware>();
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "Awurun.Api", framework = ".NET 10" }));
app.MapControllers();

app.Run();

public partial class Program { }
