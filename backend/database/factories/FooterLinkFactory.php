<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\FooterLinkGroup;
use App\Models\FooterLink;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<FooterLink> */
class FooterLinkFactory extends Factory
{
    protected $model = FooterLink::class;

    public function definition(): array
    {
        return [
            'group' => FooterLinkGroup::QuickLinks->value,
            'label' => $this->faker->words(2, true),
            'url' => '/'.$this->faker->slug(2),
            'display_order' => 0,
        ];
    }
}
