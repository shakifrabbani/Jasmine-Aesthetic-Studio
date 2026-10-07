<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\PaymentMethod;
use App\Enums\PaymentTransactionStatus;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/** @extends Factory<Payment> */
class PaymentFactory extends Factory
{
    protected $model = Payment::class;

    public function definition(): array
    {
        return [
            'invoice_id' => Invoice::factory(),
            'customer_id' => Customer::factory(),
            'amount' => $this->faker->randomElement([50, 100, 150]),
            'method' => $this->faker->randomElement(PaymentMethod::values()),
            'reference' => null,
            'paid_at' => Carbon::today(),
            'status' => PaymentTransactionStatus::Completed->value,
            'notes' => null,
            // Last on purpose — needs invoice_id resolved; see BookingFactory.
            'branch_id' => fn (array $attributes) => Invoice::withoutGlobalScopes()->whereKey($attributes['invoice_id'])->value('branch_id'),
        ];
    }
}
