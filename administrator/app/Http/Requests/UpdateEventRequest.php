<?php

namespace App\Http\Requests;

class UpdateEventRequest extends EventRequest
{
    /** @return array<string, array<int, mixed>|string> */
    public function rules(): array
    {
        return [
            ...$this->eventRules(),
            'remove_poster' => ['sometimes', 'boolean'],
        ];
    }
}
