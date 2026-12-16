<?php

namespace App\Http\Requests;

use App\Models\RunningSchedule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRunningScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>|string> */
    public function rules(): array
    {
        $schedule = $this->route('schedule');
        $dateRules = $schedule instanceof RunningSchedule && $schedule->recurring_schedule_id !== null
            ? ['sometimes', 'date_format:Y-m-d', Rule::in([$schedule->schedule_date->format('Y-m-d')])]
            : ['required', 'date_format:Y-m-d'];

        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'schedule_date' => $dateRules,
            'start_time' => ['required', 'date_format:H:i'],
            'timezone' => ['required', 'timezone'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:1440'],
            'location' => ['nullable', 'string', 'max:255'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'distance_km' => ['nullable', 'numeric', 'gt:0', 'max:1000'],
            'difficulty' => ['nullable', 'in:beginner,intermediate,advanced'],
        ];
    }
}
