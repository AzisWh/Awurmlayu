<?php

namespace App\Http\Requests;

class StoreEventRequest extends EventRequest
{
    /** @return array<string, array<int, mixed>|string> */
    public function rules(): array
    {
        return [
            'community_id' => ['required', 'integer', 'exists:communities,id'],
            ...$this->eventRules(),
        ];
    }
}
