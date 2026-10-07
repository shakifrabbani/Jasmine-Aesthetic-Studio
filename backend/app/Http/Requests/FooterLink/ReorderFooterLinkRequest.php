<?php

declare(strict_types=1);

namespace App\Http\Requests\FooterLink;

use Illuminate\Foundation\Http\FormRequest;

class ReorderFooterLinkRequest extends FormRequest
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
            'uuids.*' => ['required', 'uuid', 'exists:footer_links,uuid'],
        ];
    }
}
