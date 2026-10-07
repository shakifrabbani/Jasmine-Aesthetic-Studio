<?php

declare(strict_types=1);

namespace App\Http\Requests\Testimonial;

use App\Enums\TestimonialStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateTestimonialStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['required', Rule::in([TestimonialStatus::Approved->value, TestimonialStatus::Rejected->value])],
        ];
    }
}
