<?php

declare(strict_types=1);

namespace App\Http\Requests\WebsiteContent;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAboutContentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'title' => ['nullable', 'string', 'max:255'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'new_images' => ['nullable', 'array'],
            'new_images.*' => ['image', 'max:5120'],
            'remove_images' => ['nullable', 'array'],
            'remove_images.*' => ['string'],
            'years_experience' => ['nullable', 'integer', 'min:0'],
            'happy_clients' => ['nullable', 'integer', 'min:0'],
            'expert_staff' => ['nullable', 'integer', 'min:0'],
            'services_count' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
