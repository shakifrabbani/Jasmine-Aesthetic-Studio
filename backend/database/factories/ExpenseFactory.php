<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\ExpenseCategory;
use App\Enums\PaymentMethod;
use App\Models\Expense;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;

/** @extends Factory<Expense> */
class ExpenseFactory extends Factory
{
    protected $model = Expense::class;

    public function definition(): array
    {
        return [
            'branch_id' => fn () => BranchFactory::defaultId(),
            'title' => ucfirst($this->faker->words(3, true)),
            'category' => $this->faker->randomElement(ExpenseCategory::values()),
            'amount' => $this->faker->randomElement([100, 250, 500, 1200]),
            'date' => Carbon::today()->subDays($this->faker->numberBetween(0, 60)),
            'payment_method' => $this->faker->randomElement(PaymentMethod::values()),
            'description' => null,
            'receipt_path' => null,
        ];
    }
}
