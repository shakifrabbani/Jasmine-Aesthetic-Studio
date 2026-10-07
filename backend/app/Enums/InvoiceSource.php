<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Where an invoice was raised from. Defaults to Admin for every existing
 * creation path (manual invoices, appointment payments); a branch's desktop
 * POS checkout is the one flow that explicitly sets Kiosk — see
 * PosService::checkout(). The stored value stays 'kiosk' (existing rows and
 * filters keep working); it's presented as "POS".
 */
enum InvoiceSource: string
{
    case Admin = 'admin';
    case Kiosk = 'kiosk';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Admin',
            self::Kiosk => 'POS',
        };
    }
}
