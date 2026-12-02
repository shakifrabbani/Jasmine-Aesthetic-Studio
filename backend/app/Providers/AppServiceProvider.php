<?php

declare(strict_types=1);

namespace App\Providers;

use App\Models\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use App\Models\User;
use App\Services\AboutContentService;
use App\Services\ActivityLogService;
use App\Services\AppointmentService;
use App\Services\AuthService;
use App\Services\BlogCategoryService;
use App\Services\BlogPostService;
use App\Services\BlogTagService;
use App\Services\BookingAvailabilityService;
use App\Services\BranchMenuService;
use App\Services\BranchService;
use App\Services\CashRegisterService;
use App\Services\CategoryService;
use App\Services\CouponService;
use App\Services\CustomerService;
use App\Services\DashboardService;
use App\Services\ExpenseService;
use App\Services\ExportService;
use App\Services\FaqService;
use App\Services\FeatureItemService;
use App\Services\FileUploadService;
use App\Services\FinanceDashboardService;
use App\Services\FooterLinkService;
use App\Services\GalleryService;
use App\Services\HeroSlideService;
use App\Services\HomepageSectionService;
use App\Services\Interfaces\AboutContentServiceInterface;
use App\Services\Interfaces\ActivityLogServiceInterface;
use App\Services\Interfaces\AppointmentServiceInterface;
use App\Services\Interfaces\AuthServiceInterface;
use App\Services\Interfaces\BlogCategoryServiceInterface;
use App\Services\Interfaces\BlogPostServiceInterface;
use App\Services\Interfaces\BlogTagServiceInterface;
use App\Services\Interfaces\BookingAvailabilityServiceInterface;
use App\Services\Interfaces\BranchMenuServiceInterface;
use App\Services\Interfaces\BranchServiceInterface;
use App\Services\Interfaces\CashRegisterServiceInterface;
use App\Services\Interfaces\CategoryServiceInterface;
use App\Services\Interfaces\CouponServiceInterface;
use App\Services\Interfaces\CustomerServiceInterface;
use App\Services\Interfaces\DashboardServiceInterface;
use App\Services\Interfaces\ExpenseServiceInterface;
use App\Services\Interfaces\ExportServiceInterface;
use App\Services\Interfaces\FaqServiceInterface;
use App\Services\Interfaces\FeatureItemServiceInterface;
use App\Services\Interfaces\FileUploadServiceInterface;
use App\Services\Interfaces\FinanceDashboardServiceInterface;
use App\Services\Interfaces\FooterLinkServiceInterface;
use App\Services\Interfaces\GalleryServiceInterface;
use App\Services\Interfaces\HeroSlideServiceInterface;
use App\Services\Interfaces\HomepageSectionServiceInterface;
use App\Services\Interfaces\InvoicePdfServiceInterface;
use App\Services\Interfaces\InvoiceServiceInterface;
use App\Services\Interfaces\KioskServiceInterface;
use App\Services\Interfaces\MediaFolderServiceInterface;
use App\Services\Interfaces\MediaServiceInterface;
use App\Services\Interfaces\OfferServiceInterface;
use App\Services\Interfaces\PageSeoServiceInterface;
use App\Services\Interfaces\PaymentServiceInterface;
use App\Services\Interfaces\PosServiceInterface;
use App\Services\Interfaces\PricingPlanServiceInterface;
use App\Services\Interfaces\ProductServiceInterface;
use App\Services\Interfaces\ProductStockServiceInterface;
use App\Services\Interfaces\PublicBookingServiceInterface;
use App\Services\Interfaces\PublicContentServiceInterface;
use App\Services\Interfaces\PublicReviewServiceInterface;
use App\Services\Interfaces\ReportServiceInterface;
use App\Services\Interfaces\ReviewServiceInterface;
use App\Services\Interfaces\SeoSettingServiceInterface;
use App\Services\Interfaces\ServiceCatalogServiceInterface;
use App\Services\Interfaces\StaffAttendanceServiceInterface;
use App\Services\Interfaces\StaffLeaveServiceInterface;
use App\Services\Interfaces\StaffServiceInterface;
use App\Services\Interfaces\TestimonialServiceInterface;
use App\Services\Interfaces\UserManagementServiceInterface;
use App\Services\Interfaces\WebsiteSettingServiceInterface;
use App\Services\InvoicePdfService;
use App\Services\InvoiceService;
use App\Services\KioskService;
use App\Services\MediaFolderService;
use App\Services\MediaService;
use App\Services\OfferService;
use App\Services\PageSeoService;
use App\Services\PaymentService;
use App\Services\PosService;
use App\Services\PricingPlanService;
use App\Services\ProductService;
use App\Services\ProductStockService;
use App\Services\PublicBookingService;
use App\Services\PublicContentService;
use App\Services\PublicReviewService;
use App\Services\ReportService;
use App\Services\ReviewService;
use App\Services\SeoSettingService;
use App\Services\ServiceCatalogService;
use App\Services\StaffAttendanceService;
use App\Services\StaffLeaveService;
use App\Services\StaffService;
use App\Services\TestimonialService;
use App\Services\UserManagementService;
use App\Services\WebsiteSettingService;
use App\Support\BranchContext;
use Carbon\CarbonInterface;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // scoped, not singleton: rebuilt for every request (incl. under
        // Octane), so one request's branch can never bleed into the next.
        $this->app->scoped(BranchContext::class);

        $this->app->bind(FileUploadServiceInterface::class, FileUploadService::class);
        $this->app->bind(AuthServiceInterface::class, AuthService::class);
        $this->app->bind(BranchServiceInterface::class, BranchService::class);
        $this->app->bind(BranchMenuServiceInterface::class, BranchMenuService::class);
        $this->app->bind(UserManagementServiceInterface::class, UserManagementService::class);
        $this->app->bind(PosServiceInterface::class, PosService::class);
        $this->app->bind(CashRegisterServiceInterface::class, CashRegisterService::class);
        $this->app->bind(DashboardServiceInterface::class, DashboardService::class);
        $this->app->bind(ActivityLogServiceInterface::class, ActivityLogService::class);
        $this->app->bind(ServiceCatalogServiceInterface::class, ServiceCatalogService::class);
        $this->app->bind(CategoryServiceInterface::class, CategoryService::class);
        $this->app->bind(StaffServiceInterface::class, StaffService::class);
        $this->app->bind(ProductServiceInterface::class, ProductService::class);
        $this->app->bind(ProductStockServiceInterface::class, ProductStockService::class);
        $this->app->bind(StaffAttendanceServiceInterface::class, StaffAttendanceService::class);
        $this->app->bind(StaffLeaveServiceInterface::class, StaffLeaveService::class);
        $this->app->bind(CustomerServiceInterface::class, CustomerService::class);
        $this->app->bind(ReviewServiceInterface::class, ReviewService::class);
        $this->app->bind(AppointmentServiceInterface::class, AppointmentService::class);
        $this->app->bind(BookingAvailabilityServiceInterface::class, BookingAvailabilityService::class);
        $this->app->bind(GalleryServiceInterface::class, GalleryService::class);
        $this->app->bind(TestimonialServiceInterface::class, TestimonialService::class);
        $this->app->bind(PricingPlanServiceInterface::class, PricingPlanService::class);
        $this->app->bind(OfferServiceInterface::class, OfferService::class);
        $this->app->bind(CouponServiceInterface::class, CouponService::class);
        $this->app->bind(BlogCategoryServiceInterface::class, BlogCategoryService::class);
        $this->app->bind(BlogTagServiceInterface::class, BlogTagService::class);
        $this->app->bind(BlogPostServiceInterface::class, BlogPostService::class);
        $this->app->bind(FaqServiceInterface::class, FaqService::class);
        $this->app->bind(MediaFolderServiceInterface::class, MediaFolderService::class);
        $this->app->bind(MediaServiceInterface::class, MediaService::class);
        $this->app->bind(InvoiceServiceInterface::class, InvoiceService::class);
        $this->app->bind(InvoicePdfServiceInterface::class, InvoicePdfService::class);
        $this->app->bind(PaymentServiceInterface::class, PaymentService::class);
        $this->app->bind(ExpenseServiceInterface::class, ExpenseService::class);
        $this->app->bind(FinanceDashboardServiceInterface::class, FinanceDashboardService::class);
        $this->app->bind(KioskServiceInterface::class, KioskService::class);
        $this->app->bind(ReportServiceInterface::class, ReportService::class);
        $this->app->bind(ExportServiceInterface::class, ExportService::class);
        $this->app->bind(HeroSlideServiceInterface::class, HeroSlideService::class);
        $this->app->bind(FeatureItemServiceInterface::class, FeatureItemService::class);
        $this->app->bind(FooterLinkServiceInterface::class, FooterLinkService::class);
        $this->app->bind(AboutContentServiceInterface::class, AboutContentService::class);
        $this->app->bind(WebsiteSettingServiceInterface::class, WebsiteSettingService::class);
        $this->app->bind(SeoSettingServiceInterface::class, SeoSettingService::class);
        $this->app->bind(HomepageSectionServiceInterface::class, HomepageSectionService::class);
        $this->app->bind(PageSeoServiceInterface::class, PageSeoService::class);
        $this->app->bind(PublicContentServiceInterface::class, PublicContentService::class);
        $this->app->bind(PublicBookingServiceInterface::class, PublicBookingService::class);
        $this->app->bind(PublicReviewServiceInterface::class, PublicReviewService::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureRateLimiting();
        $this->configurePasswordResetUrl();
        $this->configureDateSerialization();
        Sanctum::usePersonalAccessTokenModel(PersonalAccessToken::class);
    }

    /**
     * Every date the API returns is ISO 8601 with the salon's own offset
     * (2026-10-06T14:00:00+05:00), not shifted to UTC. Still an exact
     * instant for `new Date(...)`, and a date-only field (issue date,
     * expense date) keeps its own calendar day when a client reads its
     * first ten characters — in UTC it would read as the previous day.
     */
    private function configureDateSerialization(): void
    {
        Carbon::serializeUsing(static fn (CarbonInterface $date): string => $date->toIso8601String());
    }

    /**
     * 'api' backs the blanket throttle:api middleware applied to every API
     * route (see bootstrap/app.php). 'auth' is deliberately tighter and
     * keyed by IP + the submitted email/phone, not just IP, so one bad actor
     * can't lock out every account sharing their IP (e.g. an office/NAT) —
     * apply it explicitly to login/password-reset routes as they're built.
     */
    private function configureRateLimiting(): void
    {
        // A signed-in account (admin panel, POS) by account; a visitor by IP.
        // A visitor's limit is the higher one: a page of the public website
        // asks for several things at once, and a mobile network puts many
        // visitors behind one IP. At 60 a minute, a few people browsing on the
        // same network got errors in place of the menu, the footer and the
        // branches. Logins and bookings keep their own much tighter limits.
        RateLimiter::for('api', function (Request $request): Limit {
            $user = $request->user();

            return $user !== null ? Limit::perMinute(240)->by('user:'.$user->id) : Limit::perMinute(300)->by('ip:'.$request->ip());
        });

        RateLimiter::for('auth', function (Request $request): Limit {
            // Runs before validation: anything but text (a list, a number) is
            // counted under one key and left for validation to refuse — casting
            // a list to text here was a server error (QA 2026-12-02).
            $given = $request->input('email', $request->input('phone'));
            $identifier = is_string($given) ? Str::lower($given) : '(not text)';

            return Limit::perMinute(5)->by($identifier.'|'.$request->ip());
        });
    }

    /**
     * This is an API-only app — there's no Blade `password.reset` route for
     * Laravel's default ResetPassword notification to link to. Point it at
     * the admin panel's own reset-password page instead, with the token and
     * email as query params for ResetPasswordPage to read and submit back
     * to POST /api/v1/auth/reset-password.
     */
    private function configurePasswordResetUrl(): void
    {
        ResetPassword::createUrlUsing(function (User $user, string $token): string {
            $frontendUrl = rtrim((string) config('app.admin_frontend_url'), '/');

            return "{$frontendUrl}/reset-password?token={$token}&email=".urlencode($user->email);
        });
    }
}
