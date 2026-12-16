<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ScheduleIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>|string> */
    public function rules(): array
    {
        return [
            'community_id' => ['nullable', 'integer', 'exists:communities,id'],
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:scheduled,cancelled,completed'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'period' => ['nullable', 'in:upcoming,past,all'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
