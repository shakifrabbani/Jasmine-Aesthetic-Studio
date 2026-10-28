<?php

declare(strict_types=1);

namespace App\Enums;

/** How a salary or advance was handed over. */
enum PayrollPaymentMethod: string
{
    case Cash = 'cash';
    case BankTransfer = 'bank_transfer';
    case JazzCash = 'jazzcash';
    case Easypaisa = 'easypaisa';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Cash => 'Cash',
            self::BankTransfer => 'Bank transfer',
            self::JazzCash => 'JazzCash',
            self::Easypaisa => 'Easypaisa',
            self::Other => 'Other',
        };
    }

    /** The expense ledger only knows cash / card / bank transfer / online, so mobile wallets are "online". */
    public function toExpenseMethod(): PaymentMethod
    {
        return match ($this) {
            self::Cash => PaymentMethod::Cash,
            self::BankTransfer => PaymentMethod::BankTransfer,
            self::JazzCash, self::Easypaisa, self::Other => PaymentMethod::Online,
        };
    }

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
