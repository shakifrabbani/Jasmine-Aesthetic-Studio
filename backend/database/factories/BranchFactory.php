<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\BranchStatus;
use App\Models\Branch;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Branch> */
class BranchFactory extends Factory
{
    protected $model = Branch::class;

    public function definition(): array
    {
        $area = $this->faker->unique()->randomElement([
            'Gulberg', 'DHA', 'Johar Town', 'Bahria Town', 'Model Town', 'Cantt', 'Faisal Town',
            'Garden Town', 'Wapda Town', 'Township', 'Iqbal Town', 'Valencia',
        ]);

        return [
            'name' => "{$area} Branch",
            'code' => Str::upper(Str::substr(preg_replace('/[^A-Za-z]/', '', $area), 0, 3)).$this->faker->unique()->numberBetween(1, 999),
            'slug' => Str::slug($area).'-'.Str::lower(Str::random(4)),
            'phone' => '+92 3'.$this->faker->numerify('## #######'),
            'email' => null,
            'address' => $this->faker->streetAddress(),
            'city' => 'Lahore',
            'map_url' => null,
            'business_hours' => null,
            'receipt_footer' => null,
            'status' => BranchStatus::Active->value,
            'display_order' => 0,
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['status' => BranchStatus::Inactive->value]);
    }

    /**
     * The branch other factories (staff, bookings, invoices, ...) fall back
     * to when a test doesn't pick one: the first existing branch, created on
     * demand. Keeps every record a test makes in the SAME branch by default
     * — so a factory booking's staff, invoice and payment all agree — while
     * tests that care about isolation pass an explicit branch_id.
     */
    public static function defaultId(): int
    {
        return Branch::withTrashed()->orderBy('id')->value('id') ?? Branch::factory()->create()->getKey();
    }
}
