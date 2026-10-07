<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AboutContentResource;
use App\Http\Resources\Public\PublicBranchResource;
use App\Http\Resources\Public\PublicCategoryResource;
use App\Http\Resources\Public\PublicFaqResource;
use App\Http\Resources\Public\PublicFeatureItemResource;
use App\Http\Resources\Public\PublicFooterLinkResource;
use App\Http\Resources\Public\PublicGalleryResource;
use App\Http\Resources\Public\PublicHeroSlideResource;
use App\Http\Resources\Public\PublicOfferResource;
use App\Http\Resources\Public\PublicPricingPlanResource;
use App\Http\Resources\Public\PublicReviewResource;
use App\Http\Resources\Public\PublicServiceResource;
use App\Http\Resources\Public\PublicStaffResource;
use App\Http\Resources\Public\PublicTestimonialResource;
use App\Http\Resources\SeoSettingResource;
use App\Http\Resources\WebsiteSettingResource;
use App\Services\Interfaces\PublicContentServiceInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * No auth:sanctum on this entire controller (see routes/api/v1.php) — every
 * action is a read of already-public-filtered content, consumed by the
 * marketing site, not the admin panel.
 */
class PublicController extends Controller
{
    public function __construct(private readonly PublicContentServiceInterface $content) {}

    public function home(): JsonResponse
    {
        $home = $this->content->home();

        return $this->success([
            'hero_slides' => PublicHeroSlideResource::collection($home['hero_slides']),
            'why_choose_us' => PublicFeatureItemResource::collection($home['why_choose_us']),
            'services' => $this->sectionResponse($home['services'], PublicServiceResource::class),
            'team' => $this->sectionResponse($home['team'], PublicStaffResource::class),
            'gallery' => $this->sectionResponse($home['gallery'], PublicGalleryResource::class),
            'testimonials' => $this->sectionResponse($home['testimonials'], PublicTestimonialResource::class),
            'pricing' => $this->sectionResponse($home['pricing'], PublicPricingPlanResource::class),
            'offer' => $home['offer'] ? new PublicOfferResource($home['offer']) : null,
            'faqs' => PublicFaqResource::collection($home['faqs']),
            'contact' => new WebsiteSettingResource($home['contact']),
        ], 'Homepage content retrieved successfully.');
    }

    public function about(): JsonResponse
    {
        $about = $this->content->about();

        return $this->success([
            'content' => new AboutContentResource($about['content']),
            'features' => PublicFeatureItemResource::collection($about['features']),
        ], 'About page content retrieved successfully.');
    }

    public function services(): JsonResponse
    {
        $services = $this->content->services(
            request()->string('category')->value() ?: null,
            request()->boolean('featured'),
            request()->string('gender')->value() ?: null,
            // ?branch=<uuid>: that branch's menu (booking form, POS till).
            request()->string('branch')->value() ?: null,
        );

        return $this->success(PublicServiceResource::collection($services), 'Services retrieved successfully.');
    }

    /** Active branches for the site's "Our Branches" section and the booking form's branch step. */
    public function branches(): JsonResponse
    {
        return $this->success(PublicBranchResource::collection($this->content->branches()), 'Branches retrieved successfully.');
    }

    public function categories(): JsonResponse
    {
        return $this->success(PublicCategoryResource::collection($this->content->categories()), 'Categories retrieved successfully.');
    }

    public function staff(): JsonResponse
    {
        $serviceUuids = request()->array('service') ?: null;
        $branchUuid = request()->string('branch')->value() ?: null;

        return $this->success(
            PublicStaffResource::collection($this->content->staff(request()->boolean('featured'), $serviceUuids, $branchUuid)),
            'Staff retrieved successfully.',
        );
    }

    public function gallery(): JsonResponse
    {
        $gallery = $this->content->gallery(request()->string('category')->value() ?: null, request()->boolean('featured'));

        return $this->success(PublicGalleryResource::collection($gallery), 'Gallery retrieved successfully.');
    }

    public function testimonials(): JsonResponse
    {
        return $this->success(PublicTestimonialResource::collection($this->content->testimonials(request()->boolean('featured'))), 'Testimonials retrieved successfully.');
    }

    public function reviews(): JsonResponse
    {
        return $this->success(PublicReviewResource::collection($this->content->reviews()), 'Reviews retrieved successfully.');
    }

    public function pricing(): JsonResponse
    {
        return $this->success(PublicPricingPlanResource::collection($this->content->pricingPlans()), 'Pricing plans retrieved successfully.');
    }

    public function offers(): JsonResponse
    {
        return $this->success(PublicOfferResource::collection($this->content->offers()), 'Offers retrieved successfully.');
    }

    public function faqs(): JsonResponse
    {
        return $this->success(PublicFaqResource::collection($this->content->faqs(request()->string('category')->value() ?: null)), 'FAQs retrieved successfully.');
    }

    public function settings(): JsonResponse
    {
        return $this->success(new WebsiteSettingResource($this->content->settings()), 'Website settings retrieved successfully.');
    }

    public function seo(): JsonResponse
    {
        return $this->success(new SeoSettingResource($this->content->seo()), 'SEO settings retrieved successfully.');
    }

    public function footer(): JsonResponse
    {
        $footer = $this->content->footer();

        return $this->success([
            'quick_links' => PublicFooterLinkResource::collection($footer['quick_links']),
            'services_links' => PublicFooterLinkResource::collection($footer['services_links']),
            'social_media' => $footer['social_media'],
            'salon_name' => $footer['salon_name'],
            'logo_url' => $footer['logo_url'],
        ], 'Footer content retrieved successfully.');
    }

    /** @param  class-string<JsonResource>  $resourceClass */
    private function sectionResponse(array $section, string $resourceClass): array
    {
        return [
            'title' => $section['title'],
            'description' => $section['description'],
            'button_text' => $section['button_text'],
            'is_active' => $section['is_active'],
            'items' => $resourceClass::collection($section['items']),
        ];
    }
}
