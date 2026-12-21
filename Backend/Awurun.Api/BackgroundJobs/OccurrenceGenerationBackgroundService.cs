using Awurun.Api.Services;

namespace Awurun.Api.BackgroundJobs;

public class OccurrenceGenerationBackgroundService(
    IServiceScopeFactory scopeFactory,
    ILogger<OccurrenceGenerationBackgroundService> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(12);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var generator = scope.ServiceProvider.GetRequiredService<OccurrenceGenerationService>();
                var generated = await generator.GenerateAllActiveAsync(ct: stoppingToken);
                if (generated > 0)
                {
                    logger.LogInformation("Generated {Count} recurring running schedule occurrences.", generated);
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Failed to generate recurring schedule occurrences.");
            }

            try
            {
                await timer.WaitForNextTickAsync(stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
