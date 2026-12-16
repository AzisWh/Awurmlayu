<?php

namespace App\Http\Requests;

use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

abstract class EventRequest extends FormRequest
{
    /** @return array<string, array<int, mixed>|string> */
    protected function eventRules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:20000'],
            'location_name' => ['required', 'string', 'max:255'],
            'location_address' => ['nullable', 'string', 'max:2000'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90', 'required_with:longitude'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180', 'required_with:latitude'],
            'starts_at_local' => ['required', 'date_format:Y-m-d\TH:i'],
            'ends_at_local' => ['required', 'date_format:Y-m-d\TH:i'],
            'timezone' => ['required', 'string', 'timezone'],
            'registration_starts_at_local' => ['nullable', 'date_format:Y-m-d\TH:i'],
            'registration_ends_at_local' => ['nullable', 'date_format:Y-m-d\TH:i'],
            'capacity' => ['nullable', 'integer', 'min:1'],
            'poster' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->has('timezone') || $validator->errors()->has('starts_at_local')) {
                return;
            }

            $timezone = (string) $this->input('timezone');
            $startLocal = (string) $this->input('starts_at_local');
            $startInTimezone = CarbonImmutable::parse($startLocal, $timezone);
            if ($startInTimezone->format('Y-m-d\\TH:i') !== $startLocal) {
                $validator->errors()->add('starts_at_local', 'The selected local start time does not exist in this timezone.');

                return;
            }
            $start = $startInTimezone->utc();

            if (! $validator->errors()->has('ends_at_local')) {
                $endLocal = (string) $this->input('ends_at_local');
                $endInTimezone = CarbonImmutable::parse($endLocal, $timezone);
                if ($endInTimezone->format('Y-m-d\\TH:i') !== $endLocal) {
                    $validator->errors()->add('ends_at_local', 'The selected local end time does not exist in this timezone.');

                    return;
                }
                $end = $endInTimezone->utc();
                if ($end->lessThanOrEqualTo($start)) {
                    $validator->errors()->add('ends_at_local', 'The event end must be later than its start.');
                }
            }

            $registrationStart = $this->input('registration_starts_at_local');
            $registrationEnd = $this->input('registration_ends_at_local');
            if ($registrationStart && $registrationEnd
                && ! $validator->errors()->has('registration_starts_at_local')
                && ! $validator->errors()->has('registration_ends_at_local')
            ) {
                $registrationStartInTimezone = CarbonImmutable::parse((string) $registrationStart, $timezone);
                $registrationEndInTimezone = CarbonImmutable::parse((string) $registrationEnd, $timezone);
                if ($registrationStartInTimezone->format('Y-m-d\\TH:i') !== $registrationStart
                    || $registrationEndInTimezone->format('Y-m-d\\TH:i') !== $registrationEnd
                ) {
                    $validator->errors()->add('registration_ends_at_local', 'The selected local registration time does not exist in this timezone.');

                    return;
                }
                $registrationStartAt = $registrationStartInTimezone->utc();
                $registrationEndAt = $registrationEndInTimezone->utc();
                if ($registrationEndAt->lessThanOrEqualTo($registrationStartAt)) {
                    $validator->errors()->add('registration_ends_at_local', 'The registration end must be later than its start.');
                }
            }
        });
    }
}
