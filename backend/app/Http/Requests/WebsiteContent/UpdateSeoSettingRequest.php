<?php

declare(strict_types=1);

namespace App\Http\Requests\WebsiteContent;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSeoSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'site_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:500'],
            'keywords' => ['nullable', 'string', 'max:500'],
            'og_image' => ['nullable', 'image', 'max:5120'],
            'favicon' => ['nullable', 'image', 'max:2048'],
            'robots_txt' => ['nullable', 'string'],
            'google_analytics_id' => ['nullable', 'string', 'max:50'],
            'google_search_console_code' => ['nullable', 'string', 'max:255'],
        ];
    }
}
