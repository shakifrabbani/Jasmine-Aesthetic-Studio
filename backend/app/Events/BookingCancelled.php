<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\Booking;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class BookingCancelled
{
    use Dispatchable, SerializesModels;

    public function __construct(public readonly Booking $booking, public readonly ?string $reason = null) {}
}
