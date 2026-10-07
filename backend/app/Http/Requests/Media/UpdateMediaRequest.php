<?php

declare(strict_types=1);

namespace App\Http\Requests\Media;

use Illuminate\Foundation\Http\FormRequest;

class UpdateMediaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            // "present" (not just "nullable") — the client must always send
            // this key, even as null for "move to unfiled", so the service
            // can tell "not touching the folder" apart from "clear it"
            // (array_key_exists check), same reasoning as Offer's
            // service_uuids handling.
            'folder_uuid' => ['present', 'nullable', 'uuid', 'exists:media_folders,uuid'],
        ];
    }
}
