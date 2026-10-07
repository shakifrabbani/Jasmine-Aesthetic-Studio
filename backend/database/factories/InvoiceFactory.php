<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\InvoicePaymentStatus;
use App\Models\Customer;
use App\Models\Invoice;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/** @extends Factory<Invoice> */
class InvoiceFactory extends Factory
{
    protected $model = Invoice::class;

    public function definition(): array
    {
        $subtotal = $this->faker->randomElement([100, 150, 200, 300]);

        return [
            'branch_id' => fn () => BranchFactory::defaultId(),
            'invoice_number' => 'INV-'.now()->year.'-'.$this->faker->unique()->numerify('#####'),
            'customer_id' => Customer::factory(),
            'booking_id' => null,
            'issue_date' => Carbon::today(),
            'due_date' => null,
            'subtotal' => $subtotal,
            'discount_amount' => 0,
            'tax_amount' => 0,
            'total' => $subtotal,
            'paid_amount' => 0,
            'payment_status' => InvoicePaymentStatus::Unpaid->value,
            'payment_method' => null,
            'notes' => null,
        ];
    }
}
