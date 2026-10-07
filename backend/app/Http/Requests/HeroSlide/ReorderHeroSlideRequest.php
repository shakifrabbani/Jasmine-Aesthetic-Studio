<?php

declare(strict_types=1);

namespace App\Http\Requests\HeroSlide;

use Illuminate\Foundation\Http\FormRequest;

class ReorderHeroSlideRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'uuids' => ['required', 'array', 'min:1'],
            'uuids.*' => ['required', 'uuid', 'exists:hero_slides,uuid'],
        ];
    }
}
