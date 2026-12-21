<?php

namespace App\Http\Requests;

use App\Enums\CommunityRole;
use App\Models\Community;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateCommunityMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $community = $this->route('community');

        return $user !== null
            && $community instanceof Community
            && Gate::forUser($user)->allows('manageMembers', $community);
    }

    /** @return array<string, array<int, mixed>|string> */
    public function rules(): array
    {
        return [
            'role' => ['required', 'string', Rule::in(array_column(CommunityRole::cases(), 'value'))],
        ];
    }
}
