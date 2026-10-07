<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Review;

/**
 * The one deliberate write surface under public/reviews — see
 * PublicAppointmentController's docblock for why this is a separate service
 * from PublicContentService rather than a method on it.
 */
interface PublicReviewServiceInterface
{
    /** @param  array{name: string, phone: string, rating: int, comment: ?string}  $data */
    public function submit(array $data): Review;
}
