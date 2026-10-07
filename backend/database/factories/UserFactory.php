<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * Defaults to a Super Admin — every pre-branches test signs in as "the
     * salon admin", which is exactly what a Super Admin is now. Use
     * branchAdmin() for a branch-scoped login.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
            'role' => UserRole::SuperAdmin->value,
            'branch_id' => null,
            'is_active' => true,
        ];
    }

    public function branchAdmin(?Branch $branch = null): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => UserRole::BranchAdmin->value,
            'branch_id' => $branch?->getKey() ?? Branch::factory(),
        ]);
    }

    public function posUser(?Branch $branch = null): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => UserRole::PosUser->value,
            'branch_id' => $branch?->getKey() ?? Branch::factory(),
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => ['is_active' => false]);
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }
}
