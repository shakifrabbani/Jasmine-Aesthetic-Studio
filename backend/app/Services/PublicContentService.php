<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\CategoryStatus;
use App\Enums\FaqStatus;
use App\Enums\FeatureGroup;
use App\Enums\FooterLinkGroup;
use App\Enums\GalleryStatus;
use App\Enums\OfferStatus;
use App\Enums\PricingPlanStatus;
use App\Enums\ReviewStatus;
use App\Enums\ServiceStatus;
use App\Enums\StaffStatus;
use App\Enums\TestimonialStatus;
use App\Models\Branch;
use App\Models\Category;
use App\Models\Faq;
use App\Models\Gallery;
use App\Models\HomepageSection;
use App\Models\Offer;
use App\Models\PricingPlan;
use App\Models\Review;
use App\Models\SeoSetting;
use App\Models\Service;
use App\Models\Staff;
use App\Models\Testimonial;
use App\Models\WebsiteSetting;
use App\Services\Interfaces\AboutContentServiceInterface;
use App\Services\Interfaces\BranchMenuServiceInterface;
use App\Services\Interfaces\FeatureItemServiceInterface;
use App\Services\Interfaces\FooterLinkServiceInterface;
use App\Services\Interfaces\HeroSlideServiceInterface;
use App\Services\Interfaces\HomepageSectionServiceInterface;
use App\Services\Interfaces\PublicContentServiceInterface;
use App\Services\Interfaces\SeoSettingServiceInterface;
use App\Services\Interfaces\WebsiteSettingServiceInterface;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

final class PublicContentService implements PublicContentServiceInterface
{
    // Bumped (forgetServicesCache) on any catalogue or branch-menu change —
    // changing the version orphans every previously-cached services() result
    // at once, without enumerating each cached filter combination.
    public const string SERVICES_CACHE_VERSION_KEY = 'cache_version:public_services';

    public static function forgetServicesCache(): void
    {
        if (! Cache::has(self::SERVICES_CACHE_VERSION_KEY)) {
            Cache::forever(self::SERVICES_CACHE_VERSION_KEY, 1);
        }

        Cache::increment(self::SERVICES_CACHE_VERSION_KEY);
    }

    public function __construct(
        private readonly HeroSlideServiceInterface $heroSlides,
        private readonly FeatureItemServiceInterface $featureItems,
        private readonly AboutContentServiceInterface $aboutContent,
        private readonly HomepageSectionServiceInterface $homepageSections,
        private readonly WebsiteSettingServiceInterface $websiteSettings,
        private readonly SeoSettingServiceInterface $seoSettings,
        private readonly FooterLinkServiceInterface $footerLinks,
        private readonly BranchMenuServiceInterface $branchMenu,
    ) {}

    public function home(): array
    {
        $sections = $this->homepageSections->all()->keyBy('section_key');

        return [
            'hero_slides' => $this->heroSlides->activeOrdered(),
            'why_choose_us' => $this->featureItems->activeOrderedByGroup(FeatureGroup::WhyChooseUs->value),
            // Every published service appears here — not just ones marked "featured"
            // — same reasoning as the team section below: "Featured" only pins an
            // item to the front (via the is_featured-desc sort), it doesn't gate
            // whether a service the admin published shows up at all.
            'services' => $this->sectionPayload($sections->get('services'), fn (int $limit): Collection => Service::query()
                ->whereNull('branch_id') // the salon menu — branch-only items aren't the website's default
                ->where('status', ServiceStatus::Published)
                ->orderByDesc('is_featured')
                ->orderBy('name')
                ->limit($limit)
                ->get()),
            // Every active staff member appears here — not just ones marked "featured".
            // "Featured on homepage" only pins a member to the front of the slider
            // (via the is_featured-desc sort); it's not a visibility gate, since
            // there's no separate "all staff" page for a non-featured member to
            // otherwise appear on.
            'team' => $this->sectionPayload($sections->get('team'), fn (int $limit): Collection => Staff::query()
                ->whereIn('status', [StaffStatus::Active, StaffStatus::OnLeave])
                ->orderByDesc('is_featured')
                ->orderBy('display_order')
                ->limit($limit)
                ->get()),
            'gallery' => $this->sectionPayload($sections->get('gallery'), fn (int $limit): Collection => Gallery::query()
                ->where('status', GalleryStatus::Published)
                ->where('is_featured', true)
                ->orderBy('display_order')
                ->limit($limit)
                ->get()),
            'testimonials' => $this->sectionPayload($sections->get('testimonials'), fn (int $limit): Collection => Testimonial::query()
                ->with('customer:id,uuid,name')
                ->where('status', TestimonialStatus::Approved)
                ->where('is_published', true)
                ->where('is_featured', true)
                ->orderBy('display_order')
                ->limit($limit)
                ->get()),
            // Every published plan appears here, not just ones marked
            // "featured" — same reasoning as team/staff above: there's no
            // separate "all plans" page for a non-featured one to otherwise
            // appear on, so featured only pins a plan to the front (and
            // PricingCard highlights it as "Most Popular"), it's not a
            // visibility gate.
            'pricing' => $this->sectionPayload($sections->get('pricing'), fn (int $limit): Collection => PricingPlan::query()
                ->where('status', PricingPlanStatus::Published)
                ->orderByDesc('is_featured')
                ->orderBy('display_order')
                ->limit($limit)
                ->get()),
            'offer' => $this->currentOffer(),
            'faqs' => Faq::query()->where('status', FaqStatus::Published)->orderBy('display_order')->limit(8)->get(),
            'contact' => $this->websiteSettings->get(),
        ];
    }

    public function about(): array
    {
        return [
            'content' => $this->aboutContent->get(),
            'features' => $this->featureItems->activeOrderedByGroup(FeatureGroup::About->value),
        ];
    }

    /**
     * The desktop kiosk fetches the full unfiltered list on every screen
     * (Services, Deals & Packages, Book Appointment all load it fresh on
     * mount) — versioned so ServiceCatalogService can invalidate every
     * cached filter combination at once on any write, with a single
     * Cache::forget-equivalent, rather than enumerating every combination
     * of $category/$featuredOnly/$gender that might be cached.
     */
    public function services(?string $category, bool $featuredOnly, ?string $gender = null, ?string $branchUuid = null): Collection
    {
        $version = Cache::get(self::SERVICES_CACHE_VERSION_KEY, 1);
        $key = 'public:services:v'.$version.':'.md5(serialize([$category, $featuredOnly, $gender, $branchUuid]));

        return Cache::remember($key, now()->addMinutes(10), fn () => $this->menuQuery($branchUuid)
            // For pos_price_editable on each item — loaded before caching, so a cached menu never queries per item.
            ->with('menuCategory:id,pos_price_editable')
            ->where('status', ServiceStatus::Published)
            ->inPublishedCategory()
            ->when($category, fn ($query) => $query->where('category', $category))
            ->when($gender, fn ($query) => $query->where('gender', $gender))
            ->when($featuredOnly, fn ($query) => $query->where('is_featured', true))
            ->orderBy('display_order')
            ->orderBy('name')
            ->get());
    }

    public function branches(): Collection
    {
        return Branch::query()->active()->ordered()->get();
    }

    public function categories(): Collection
    {
        return Category::query()->where('status', CategoryStatus::Published)->orderBy('display_order')->orderBy('name')->get();
    }

    public function staff(bool $featuredOnly, ?array $serviceUuids = null, ?string $branchUuid = null): Collection
    {
        return Staff::query()
            ->whereIn('status', [StaffStatus::Active, StaffStatus::OnLeave])
            // The booking form asks for a branch first, then only offers that
            // branch's team; the Team section on the homepage shows everyone.
            ->when($branchUuid, fn ($query) => $query->whereHas('branch', fn ($q) => $q->where('uuid', $branchUuid)->active()))
            ->when($featuredOnly, fn ($query) => $query->where('is_featured', true))
            ->when(
                $serviceUuids,
                // A staff member's Specialization (Staff form -> Specialization,
                // one of the real service Categories) is what gates them here —
                // a hair specialist never shows up for a nail booking, and vice
                // versa. Coarser than the old per-service "Qualified Services"
                // checklist it replaced: matched by category, not exact service,
                // so a booking spanning several services in the same category
                // still surfaces that category's specialists. A staff member
                // with no specialization set simply isn't bookable for anything
                // until one is chosen. Website only — the desktop kiosk never
                // asks for an artist preference at all.
                function ($query) use ($serviceUuids) {
                    $categories = Service::query()->whereIn('uuid', $serviceUuids)->pluck('category')->filter()->unique();
                    $query->whereIn('specialization', $categories);
                },
            )
            ->orderBy('display_order')
            ->get();
    }

    public function gallery(?string $category, bool $featuredOnly): Collection
    {
        return Gallery::query()
            ->where('status', GalleryStatus::Published)
            ->when($category, fn ($query) => $query->where('category', $category))
            ->when($featuredOnly, fn ($query) => $query->where('is_featured', true))
            ->orderBy('display_order')
            ->get();
    }

    public function testimonials(bool $featuredOnly): Collection
    {
        return Testimonial::query()
            ->with('customer:id,uuid,name')
            ->where('status', TestimonialStatus::Approved)
            ->where('is_published', true)
            ->when($featuredOnly, fn ($query) => $query->where('is_featured', true))
            ->orderBy('display_order')
            ->get();
    }

    public function reviews(): Collection
    {
        return Review::query()
            ->with('customer:id,uuid,name')
            ->where('status', ReviewStatus::Approved)
            ->latest()
            ->limit(50)
            ->get();
    }

    public function pricingPlans(): Collection
    {
        return PricingPlan::query()->where('status', PricingPlanStatus::Published)->orderBy('display_order')->get();
    }

    public function offers(): Collection
    {
        $now = Carbon::now();

        return Offer::query()
            ->where('status', OfferStatus::Active)
            ->where('starts_at', '<=', $now)
            ->where('ends_at', '>=', $now)
            ->orderBy('display_order')
            ->get();
    }

    public function faqs(?string $category): Collection
    {
        return Faq::query()
            ->where('status', FaqStatus::Published)
            ->when($category, fn ($query) => $query->where('category', $category))
            ->orderBy('display_order')
            ->get();
    }

    public function settings(): WebsiteSetting
    {
        return $this->websiteSettings->get();
    }

    public function seo(): SeoSetting
    {
        return $this->seoSettings->get();
    }

    public function footer(): array
    {
        $settings = $this->websiteSettings->get();

        return [
            'quick_links' => $this->footerLinks->orderedByGroup(FooterLinkGroup::QuickLinks->value),
            'services_links' => $this->footerLinks->orderedByGroup(FooterLinkGroup::ServicesLinks->value),
            'social_media' => $settings->social_media,
            'salon_name' => $settings->salon_name,
            'logo_url' => $settings->logoUrl(),
        ];
    }

    /** @return array{title: ?string, description: ?string, button_text: ?string, is_active: bool, items: Collection} */
    private function sectionPayload(?HomepageSection $section, Closure $itemsResolver): array
    {
        return [
            'title' => $section?->title,
            'description' => $section?->description,
            'button_text' => $section?->button_text,
            'is_active' => $section?->is_active ?? true,
            'items' => $itemsResolver($section?->item_count ?? 6),
        ];
    }

    private function currentOffer(): ?Offer
    {
        $now = Carbon::now();

        return Offer::query()
            ->where('status', OfferStatus::Active)
            ->where('starts_at', '<=', $now)
            ->where('ends_at', '>=', $now)
            ->orderBy('display_order')
            ->first();
    }

    /** The salon menu, or one active branch's menu (empty for an unknown/inactive one). */
    private function menuQuery(?string $branchUuid): Builder
    {
        if ($branchUuid === null) {
            return Service::query()->whereNull('branch_id');
        }

        $branch = Branch::query()->active()->where('uuid', $branchUuid)->first();

        return $branch
            ? $this->branchMenu->scopeToBranch(Service::query(), $branch)
            : Service::query()->whereRaw('1 = 0');
    }
}
