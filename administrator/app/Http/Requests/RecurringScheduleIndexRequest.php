<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RecurringScheduleIndexRequest extends FormRequest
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
            'active' => ['nullable', 'in:0,1'],
            'frequency' => ['nullable', 'in:daily,weekly,monthly'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
