<?php

namespace App\Http\Requests;

use App\Enums\CommunityRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CommunityMemberIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>|string> */
    public function rules(): array
    {
        return [
            'member_search' => ['nullable', 'string', 'max:120'],
            'member_role' => ['nullable', 'string', Rule::in(array_column(CommunityRole::cases(), 'value'))],
        ];
    }
}
