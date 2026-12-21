<?php

namespace App\Http\Requests;

use App\Enums\CommunityRole;
use App\Models\Community;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreCommunityMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $community = $this->route('community');

        return $user !== null
            && $community instanceof Community
            && Gate::forUser($user)->allows('manageMembers', $community);
    }

    protected function prepareForValidation(): void
    {
        $email = $this->input('email');
        if (is_string($email)) {
            $this->merge([
                'email' => strtolower(trim($email)),
            ]);
        }
    }

    /** @return array<string, array<int, mixed>|string> */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email', 'max:255', 'exists:users,email'],
            'role' => ['required', 'string', Rule::in(array_column(CommunityRole::cases(), 'value'))],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'email.exists' => 'No registered user was found with this email address.',
        ];
    }
}
