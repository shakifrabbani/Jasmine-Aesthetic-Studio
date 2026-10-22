<?php

declare(strict_types=1);

namespace App\Providers;

use App\Repositories\Eloquent\ActivityLogRepository;
use App\Repositories\Eloquent\BlogCategoryRepository;
use App\Repositories\Eloquent\BlogPostRepository;
use App\Repositories\Eloquent\BlogTagRepository;
use App\Repositories\Eloquent\BookingRepository;
use App\Repositories\Eloquent\BranchRepository;
use App\Repositories\Eloquent\CategoryRepository;
use App\Repositories\Eloquent\CouponRepository;
use App\Repositories\Eloquent\CustomerRepository;
use App\Repositories\Eloquent\DashboardRepository;
use App\Repositories\Eloquent\ExpenseRepository;
use App\Repositories\Eloquent\FaqRepository;
use App\Repositories\Eloquent\FeatureItemRepository;
use App\Repositories\Eloquent\FooterLinkRepository;
use App\Repositories\Eloquent\GalleryRepository;
use App\Repositories\Eloquent\HeroSlideRepository;
use App\Repositories\Eloquent\InvoiceRepository;
use App\Repositories\Eloquent\MediaFolderRepository;
use App\Repositories\Eloquent\MediaRepository;
use App\Repositories\Eloquent\OfferRepository;
use App\Repositories\Eloquent\PaymentRepository;
use App\Repositories\Eloquent\PricingPlanRepository;
use App\Repositories\Eloquent\ProductRepository;
use App\Repositories\Eloquent\ReviewRepository;
use App\Repositories\Eloquent\ServiceRepository;
use App\Repositories\Eloquent\StaffAttendanceRepository;
use App\Repositories\Eloquent\StaffLeaveRepository;
use App\Repositories\Eloquent\StaffRepository;
use App\Repositories\Eloquent\TestimonialRepository;
use App\Repositories\Eloquent\UserRepository;
use App\Repositories\Interfaces\ActivityLogRepositoryInterface;
use App\Repositories\Interfaces\BlogCategoryRepositoryInterface;
use App\Repositories\Interfaces\BlogPostRepositoryInterface;
use App\Repositories\Interfaces\BlogTagRepositoryInterface;
use App\Repositories\Interfaces\BookingRepositoryInterface;
use App\Repositories\Interfaces\BranchRepositoryInterface;
use App\Repositories\Interfaces\CategoryRepositoryInterface;
use App\Repositories\Interfaces\CouponRepositoryInterface;
use App\Repositories\Interfaces\CustomerRepositoryInterface;
use App\Repositories\Interfaces\DashboardRepositoryInterface;
use App\Repositories\Interfaces\ExpenseRepositoryInterface;
use App\Repositories\Interfaces\FaqRepositoryInterface;
use App\Repositories\Interfaces\FeatureItemRepositoryInterface;
use App\Repositories\Interfaces\FooterLinkRepositoryInterface;
use App\Repositories\Interfaces\GalleryRepositoryInterface;
use App\Repositories\Interfaces\HeroSlideRepositoryInterface;
use App\Repositories\Interfaces\InvoiceRepositoryInterface;
use App\Repositories\Interfaces\MediaFolderRepositoryInterface;
use App\Repositories\Interfaces\MediaRepositoryInterface;
use App\Repositories\Interfaces\OfferRepositoryInterface;
use App\Repositories\Interfaces\PaymentRepositoryInterface;
use App\Repositories\Interfaces\PricingPlanRepositoryInterface;
use App\Repositories\Interfaces\ProductRepositoryInterface;
use App\Repositories\Interfaces\ReviewRepositoryInterface;
use App\Repositories\Interfaces\ServiceRepositoryInterface;
use App\Repositories\Interfaces\StaffAttendanceRepositoryInterface;
use App\Repositories\Interfaces\StaffLeaveRepositoryInterface;
use App\Repositories\Interfaces\StaffRepositoryInterface;
use App\Repositories\Interfaces\TestimonialRepositoryInterface;
use App\Repositories\Interfaces\UserRepositoryInterface;
use Illuminate\Support\ServiceProvider;

/**
 * Every domain repository interface → Eloquent implementation binding lives
 * here — one line per module (e.g. UserRepositoryInterface::class =>
 * UserRepository::class), added as that module is built. Kept separate from
 * AppServiceProvider so this list stays a single scannable place rather
 * than getting buried among unrelated bootstrapping concerns.
 */
class RepositoryServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(UserRepositoryInterface::class, UserRepository::class);
        $this->app->bind(BranchRepositoryInterface::class, BranchRepository::class);
        $this->app->bind(DashboardRepositoryInterface::class, DashboardRepository::class);
        $this->app->bind(ActivityLogRepositoryInterface::class, ActivityLogRepository::class);
        $this->app->bind(ServiceRepositoryInterface::class, ServiceRepository::class);
        $this->app->bind(CategoryRepositoryInterface::class, CategoryRepository::class);
        $this->app->bind(StaffRepositoryInterface::class, StaffRepository::class);
        $this->app->bind(ProductRepositoryInterface::class, ProductRepository::class);
        $this->app->bind(StaffAttendanceRepositoryInterface::class, StaffAttendanceRepository::class);
        $this->app->bind(StaffLeaveRepositoryInterface::class, StaffLeaveRepository::class);
        $this->app->bind(CustomerRepositoryInterface::class, CustomerRepository::class);
        $this->app->bind(ReviewRepositoryInterface::class, ReviewRepository::class);
        $this->app->bind(BookingRepositoryInterface::class, BookingRepository::class);
        $this->app->bind(GalleryRepositoryInterface::class, GalleryRepository::class);
        $this->app->bind(TestimonialRepositoryInterface::class, TestimonialRepository::class);
        $this->app->bind(PricingPlanRepositoryInterface::class, PricingPlanRepository::class);
        $this->app->bind(OfferRepositoryInterface::class, OfferRepository::class);
        $this->app->bind(CouponRepositoryInterface::class, CouponRepository::class);
        $this->app->bind(BlogCategoryRepositoryInterface::class, BlogCategoryRepository::class);
        $this->app->bind(BlogTagRepositoryInterface::class, BlogTagRepository::class);
        $this->app->bind(BlogPostRepositoryInterface::class, BlogPostRepository::class);
        $this->app->bind(FaqRepositoryInterface::class, FaqRepository::class);
        $this->app->bind(MediaFolderRepositoryInterface::class, MediaFolderRepository::class);
        $this->app->bind(MediaRepositoryInterface::class, MediaRepository::class);
        $this->app->bind(InvoiceRepositoryInterface::class, InvoiceRepository::class);
        $this->app->bind(PaymentRepositoryInterface::class, PaymentRepository::class);
        $this->app->bind(ExpenseRepositoryInterface::class, ExpenseRepository::class);
        $this->app->bind(HeroSlideRepositoryInterface::class, HeroSlideRepository::class);
        $this->app->bind(FeatureItemRepositoryInterface::class, FeatureItemRepository::class);
        $this->app->bind(FooterLinkRepositoryInterface::class, FooterLinkRepository::class);
    }
}
