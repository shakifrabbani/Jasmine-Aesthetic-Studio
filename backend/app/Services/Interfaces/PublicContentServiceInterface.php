<?php

declare(strict_types=1);

namespace App\Services\Interfaces;

use App\Models\Branch;
use App\Models\SeoSetting;
use App\Models\WebsiteSetting;
use Illuminate\Database\Eloquent\Collection;

/**
 * The only service in the app read by unauthenticated requests — every
 * method here hardcodes its own public/featured/date-window filter
 * server-side rather than trusting query params, since there's no auth
 * gate behind it to catch a client asking for drafts.
 */
interface PublicContentServiceInterface
{
    /** Aggregate payload for the homepage: hero, why-choose-us, and every featured-item section. */
    public function home(): array;

    /** About page: singleton content + its "about" group feature items. */
    public function about(): array;

    /**
     * No $branchUuid: the salon menu (the website's default). With one: that
     * branch's menu — salon items it hasn't hidden, at its own prices, plus
     * its branch-only items. An unknown/inactive branch gets an empty menu.
     */
    public function services(?string $category, bool $featuredOnly, ?string $gender = null, ?string $branchUuid = null): Collection;

    public function categories(): Collection;

    /** @param  string[]|null  $serviceUuids  when given, only staff qualified for at least one of these services (OR, not AND — a customer picking services from two specialties should still see relevant staff, not an empty list) */
    /** @param  ?string  $branchUuid  only that branch's team (the booking form's branch step) */
    public function staff(bool $featuredOnly, ?array $serviceUuids = null, ?string $branchUuid = null): Collection;

    /** @return Collection<int, Branch> active branches, in display order */
    public function branches(): Collection;

    public function gallery(?string $category, bool $featuredOnly): Collection;

    public function testimonials(bool $featuredOnly): Collection;

    /** Approved reviews only — pending/rejected/hidden never reach the public site. */
    public function reviews(): Collection;

    public function pricingPlans(): Collection;

    /** Currently-running offers only (status active AND within its start/end window). */
    public function offers(): Collection;

    public function faqs(?string $category): Collection;

    public function settings(): WebsiteSetting;

    public function seo(): SeoSetting;

    /** Footer: Quick Links + Services Links + the social handles from settings. */
    public function footer(): array;
}
