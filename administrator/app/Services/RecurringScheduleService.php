<?php

namespace App\Services;

use App\Models\Community;
use App\Models\RecurringSchedule;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class RecurringScheduleService
{
    public function __construct(private readonly OccurrenceGenerationService $generator) {}

    /** @param array<string, mixed> $data */
    public function create(Community $community, User $creator, array $data): RecurringSchedule
    {
        $template = DB::transaction(function () use ($community, $creator, $data): RecurringSchedule {
            $data['weekdays'] = $data['frequency'] === 'weekly' ? array_values(array_map('intval', $data['weekdays'])) : null;
            $data['day_of_month'] = $data['frequency'] === 'monthly' ? $data['day_of_month'] : null;

            return $community->recurringSchedules()->create($data + ['created_by' => $creator->id]);
        });

        if ($template->is_active) {
            $this->generator->generate($template);
        }

        return $template;
    }

    /** @param array<string, mixed> $data */
    public function update(RecurringSchedule $template, array $data): RecurringSchedule
    {
        $data['weekdays'] = $data['frequency'] === 'weekly' ? array_values(array_map('intval', $data['weekdays'])) : null;
        $data['day_of_month'] = $data['frequency'] === 'monthly' ? $data['day_of_month'] : null;

        DB::transaction(function () use ($template, $data): void {
            $template->fill($data);
            $template->save();
        });

        $template->refresh();
        if ($template->is_active) {
            $this->generator->generate($template);
        }

        return $template;
    }

    public function setActive(RecurringSchedule $template, bool $active): RecurringSchedule
    {
        $template->is_active = $active;
        $template->save();

        if ($active) {
            $this->generator->generate($template);
        }

        return $template->refresh();
    }
}
