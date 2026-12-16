<?php

namespace App\Console\Commands;

use App\Models\RecurringSchedule;
use App\Services\OccurrenceGenerationService;
use Illuminate\Console\Command;

class GenerateScheduleOccurrences extends Command
{
    protected $signature = 'schedules:generate-occurrences';

    protected $description = 'Generate missing running schedule occurrences for active recurring templates';

    public function handle(OccurrenceGenerationService $generator): int
    {
        $created = 0;
        RecurringSchedule::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->chunkById(100, function ($templates) use ($generator, &$created): void {
                foreach ($templates as $template) {
                    $created += $generator->generate($template);
                }
            });

        $this->info("Generated {$created} schedule occurrence(s).");

        return self::SUCCESS;
    }
}
