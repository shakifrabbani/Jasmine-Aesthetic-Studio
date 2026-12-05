<?php

use App\Http\Controllers\Api\V1\AboutContentController;
use App\Http\Controllers\Api\V1\AppointmentController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BlogCategoryController;
use App\Http\Controllers\Api\V1\BlogPostController;
use App\Http\Controllers\Api\V1\BlogTagController;
use App\Http\Controllers\Api\V1\BranchController;
use App\Http\Controllers\Api\V1\CashRegisterController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\Clinic\ClinicController;
use App\Http\Controllers\Api\V1\Clinic\PublicClinicController;
use App\Http\Controllers\Api\V1\Clinic\PharmacyController;
use App\Http\Controllers\Api\V1\Clinic\ResourceController;
use App\Http\Controllers\Api\V1\CouponController;
use App\Http\Controllers\Api\V1\CustomerController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\ExpenseController;
use App\Http\Controllers\Api\V1\FaqController;
use App\Http\Controllers\Api\V1\FeatureItemController;
use App\Http\Controllers\Api\V1\FinanceDashboardController;
use App\Http\Controllers\Api\V1\FooterLinkController;
use App\Http\Controllers\Api\V1\GalleryController;
use App\Http\Controllers\Api\V1\HeroSlideController;
use App\Http\Controllers\Api\V1\HomepageSectionController;
use App\Http\Controllers\Api\V1\InvoiceController;
use App\Http\Controllers\Api\V1\KioskController;
use App\Http\Controllers\Api\V1\MediaController;
use App\Http\Controllers\Api\V1\MediaFolderController;
use App\Http\Controllers\Api\V1\OfferController;
use App\Http\Controllers\Api\V1\PageSeoController;
use App\Http\Controllers\Api\V1\PaymentController;
use App\Http\Controllers\Api\V1\PayrollAdjustmentController;
use App\Http\Controllers\Api\V1\PayrollController;
use App\Http\Controllers\Api\V1\PayrollPaymentController;
use App\Http\Controllers\Api\V1\PayrollReportController;
use App\Http\Controllers\Api\V1\PosAppController;
use App\Http\Controllers\Api\V1\PosController;
use App\Http\Controllers\Api\V1\PricingPlanController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\PublicAppointmentController;
use App\Http\Controllers\Api\V1\PublicController;
use App\Http\Controllers\Api\V1\PublicReviewController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\ReviewController;
use App\Http\Controllers\Api\V1\SalaryAdvanceController;
use App\Http\Controllers\Api\V1\SalaryProfileController;
use App\Http\Controllers\Api\V1\SeoSettingController;
use App\Http\Controllers\Api\V1\ServiceController;
use App\Http\Controllers\Api\V1\StaffAttendanceController;
use App\Http\Controllers\Api\V1\StaffController;
use App\Http\Controllers\Api\V1\StaffLeaveController;
use App\Http\Controllers\Api\V1\TestimonialController;
use App\Http\Controllers\Api\V1\UserController;
use App\Http\Controllers\Api\V1\WebsiteSettingController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API v1 Routes
|--------------------------------------------------------------------------
|
| All prefixed with /api/v1 and named api.v1.* by routes/api.php.
|
| Access model (multi-branch):
|
|   public                 no auth — the marketing website + guest booking.
|   auth                   every signed-in account. Runs through
|                          `branch.context` (ResolveBranchContext), which pins a
|                          Branch Admin to their own branch and lets a Super
|                          Admin focus one branch via the X-Branch header.
|                          Branch-owned data (staff, appointments, invoices,
|                          payments, expenses, reports, dashboards) is filtered
|                          to that branch automatically by BranchScope.
|   auth + admins          `role:super_admin,branch_admin` — the web admin
|                          panel's own surfaces (dashboards, reports, staff
|                          management, POS logins, branch details); a POS
|                          login (till) gets a 403.
|   auth + super admin     `role:super_admin` — branches, user accounts, the
|                          shared service catalogue, and every website/CMS/
|                          marketing module. Branch Admins get a 403.
|   auth + branch required `branch.required` — the POS, which only makes sense
|                          for one specific branch.
|
| Within a prefix, static segments (/trashed, /export, ...) are always
| registered before {param} routes, even across the shared/super-admin
| split, so "trashed" is never swallowed as if it were a uuid.
|
*/

Route::get('/ping', function () {
    return response()->json([
        'success' => true,
        'message' => 'pong',
        'data' => ['version' => 'v1'],
    ]);
})->name('ping');

Route::prefix('auth')->name('auth.')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:auth')
        ->name('login');
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])
        ->middleware('throttle:auth')
        ->name('forgot-password');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('throttle:auth')
        ->name('reset-password');

    Route::middleware(['auth:sanctum', 'branch.context'])->group(function () {
        Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
        Route::post('/refresh', [AuthController::class, 'refresh'])->name('refresh');
        Route::get('/me', [AuthController::class, 'me'])->name('me');
    });
});

/*
|--------------------------------------------------------------------------
| Skin clinic — its own patients, sales and stock (clinic_* tables), behind
| the same login. ClinicAccess decides who may do what, per request.
|--------------------------------------------------------------------------
*/
Route::prefix('public/clinic')->name('public.clinic.')->group(function () {
    Route::get('/', [PublicClinicController::class, 'show'])->name('show');
    Route::post('/appointments', [PublicClinicController::class, 'book'])->middleware('throttle:6,1')->name('book');
});

Route::middleware(['auth:sanctum', 'branch.context', 'clinic'])->prefix('clinic')->name('clinic.')->group(function () {
    Route::get('/me', [ClinicController::class, 'me'])->name('me');
    Route::get('/dashboard', [ClinicController::class, 'dashboard'])->name('dashboard');
    Route::get('/reports', [ClinicController::class, 'report'])->name('reports');
    Route::get('/settings', [ClinicController::class, 'settings'])->name('settings');
    Route::put('/settings', [ClinicController::class, 'updateSettings'])->name('settings.update');
    Route::get('/users', [ClinicController::class, 'users'])->name('users');
    Route::post('/users', [ClinicController::class, 'storeUser'])->name('users.store');
    Route::put('/users/{uuid}', [ClinicController::class, 'updateUser'])->name('users.update');
    Route::get('/notifications', [ClinicController::class, 'notifications'])->name('notifications');
    Route::post('/notifications/read', [ClinicController::class, 'readNotifications'])->name('notifications.read');
    Route::get('/audit', [ClinicController::class, 'audit'])->name('audit');
    Route::post('/invoices', [ClinicController::class, 'storeInvoice'])->name('invoices.store');
    Route::get('/patients/{uuid}/medicines-due', [ClinicController::class, 'medicinesDue'])->name('patients.medicines-due');
    // The pharmacy: purchases into batches, supplier payments and returns, returns from patients, reports.
    Route::get('/purchases', [PharmacyController::class, 'purchases'])->name('purchases.index');
    Route::post('/purchases', [PharmacyController::class, 'storePurchase'])->name('purchases.store');
    Route::get('/purchases/{uuid}', [PharmacyController::class, 'showPurchase'])->name('purchases.show');
    Route::post('/purchases/{uuid}/payments', [PharmacyController::class, 'payPurchase'])->name('purchases.pay');
    Route::post('/purchases/{uuid}/returns', [PharmacyController::class, 'returnPurchase'])->name('purchases.return');
    Route::post('/suppliers/{uuid}/payments', [PharmacyController::class, 'paySupplier'])->name('suppliers.pay');
    Route::get('/invoices/{uuid}/returns', [PharmacyController::class, 'saleReturns'])->name('invoices.returns');
    Route::post('/invoices/{uuid}/returns', [PharmacyController::class, 'returnSale'])->name('invoices.return');
    Route::get('/pharmacy-reports/{type}', [PharmacyController::class, 'report'])->name('pharmacy-reports');
    Route::post('/invoices/{uuid}/payments', [ClinicController::class, 'payInvoice'])->name('invoices.pay');
    Route::post('/invoices/{uuid}/void', [ClinicController::class, 'voidInvoice'])->name('invoices.void');
    Route::get('/photos/{uuid}/file', [ResourceController::class, 'photo'])->name('photos.file');
    Route::post('/products/{uuid}/stock', [ResourceController::class, 'adjustStock'])->name('products.stock');
    Route::get('/products/{uuid}/stock', [ResourceController::class, 'stockHistory'])->name('products.stock.history');
    Route::get('/lookup/{resource}', [ResourceController::class, 'lookup'])->name('lookup');

    $resources = implode('|', array_keys(ResourceController::RESOURCES));
    Route::post('/{resource}/reorder', [ResourceController::class, 'reorder'])->where('resource', $resources)->name('reorder');
    Route::get('/{resource}', [ResourceController::class, 'index'])->where('resource', $resources)->name('index');
    Route::post('/{resource}', [ResourceController::class, 'store'])->where('resource', $resources)->name('store');
    Route::get('/{resource}/{uuid}', [ResourceController::class, 'show'])->where('resource', $resources)->name('show');
    Route::put('/{resource}/{uuid}', [ResourceController::class, 'update'])->where('resource', $resources)->name('update');
    Route::delete('/{resource}/{uuid}', [ResourceController::class, 'destroy'])->where('resource', $resources)->name('destroy');
});

Route::middleware(['auth:sanctum', 'branch.context'])->group(function () {
    /*
    |----------------------------------------------------------------------
    | Shared — Super Admin (all/focused branch) and Branch Admin (own branch)
    |----------------------------------------------------------------------
    */

    // Not a till's: a POS login is shared by the counter, and its password is
    // the Branch Admin's to set (QA 2026-12-02).
    Route::middleware('role:super_admin,branch_admin,clinic_staff')->prefix('profile')->name('profile.')->group(function () {
        Route::get('/', [ProfileController::class, 'show'])->name('show');
        Route::patch('/', [ProfileController::class, 'update'])->name('update');
        Route::post('/change-password', [ProfileController::class, 'changePassword'])->name('change-password');
    });

    // The salon-wide dashboard is the owner's. A Branch Admin's home screen
    // is their branch's POS dashboard (kiosk/dashboard below).
    Route::middleware('role:super_admin')->prefix('dashboard')->name('dashboard.')->group(function () {
        Route::get('/stats', [DashboardController::class, 'stats'])->name('stats');
        Route::get('/revenue', [DashboardController::class, 'revenue'])->name('revenue');
        Route::get('/payment-methods', [DashboardController::class, 'paymentMethods'])->name('payment-methods');
        Route::get('/recent-customers', [DashboardController::class, 'recentCustomers'])->name('recent-customers');
        Route::get('/recent-bookings', [DashboardController::class, 'recentBookings'])->name('recent-bookings');
        Route::get('/activities', [DashboardController::class, 'activities'])->name('activities');
        Route::get('/calendar', [DashboardController::class, 'calendar'])->name('calendar');
    });

    // The till: one branch's sales + appointment checkout (desktop POS app).
    // A POS login only sells and runs appointments; the day's figures and
    // the team view are the admin panel's.
    Route::middleware('branch.required')->prefix('pos')->name('pos.')->group(function () {
        Route::get('/session', [PosController::class, 'session'])->name('session');
        Route::middleware('role:super_admin,branch_admin')->group(function () {
            Route::get('/summary', [PosController::class, 'summary'])->name('summary');
            Route::get('/team', [PosController::class, 'team'])->name('team');
        });
        // This branch's products, with what is left on the shelf.
        Route::get('/products', [ProductController::class, 'forPos'])->name('products');
        Route::post('/checkout', [PosController::class, 'checkout'])->name('checkout');
        Route::post('/coupons/check', [PosController::class, 'checkCoupon'])->name('coupons.check');

        // The counter's cash register: Day Open, cash in/out, Counter Close.
        Route::get('/counter', [CashRegisterController::class, 'counter'])->name('counter');
        Route::post('/cash-sessions', [CashRegisterController::class, 'open'])->name('cash-sessions.open');
        Route::get('/cash-sessions/{session}', [CashRegisterController::class, 'summary'])->name('cash-sessions.show');
        Route::post('/cash-sessions/{session}/movements', [CashRegisterController::class, 'movement'])->name('cash-sessions.movements');
        Route::post('/cash-sessions/{session}/close', [CashRegisterController::class, 'close'])->name('cash-sessions.close');

        // Earlier bills still owing, and money collected against them at the till.
        Route::get('/invoices/outstanding', [PosController::class, 'outstanding'])->name('invoices.outstanding');
        Route::post('/invoices/{invoice}/payments', [PosController::class, 'collect'])->name('invoices.collect');
        Route::get('/appointments', [AppointmentController::class, 'index'])->name('appointments.index');
        Route::post('/appointments', [PosController::class, 'book'])->name('appointments.store');
        Route::post('/appointments/{appointment}/checkout', [PosController::class, 'checkoutAppointment'])->name('appointments.checkout');
    });

    // Menus. The salon menu (website default, every branch) is the Super
    // Admin's. Each branch's menu = the salon menu at that branch's own
    // prices/visibility + items only it offers, managed by its Branch Admin
    // (ServiceCatalogService / BranchMenuService enforce who changes what).
    Route::prefix('services')->name('services.')->group(function () {
        Route::get('/categories', [ServiceController::class, 'categories'])->name('categories');

        Route::middleware('role:super_admin')->group(function () {
            Route::get('/trashed', [ServiceController::class, 'trashed'])->name('trashed');
            Route::post('/bulk-delete', [ServiceController::class, 'bulkDelete'])->name('bulk-delete');
            Route::post('/bulk-status', [ServiceController::class, 'bulkUpdateStatus'])->name('bulk-status');
            Route::post('/{service}/restore', [ServiceController::class, 'restore'])->name('restore');
        });

        Route::middleware('role:super_admin,branch_admin')->group(function () {
            Route::post('/', [ServiceController::class, 'store'])->name('store');
            Route::put('/{service}', [ServiceController::class, 'update'])->name('update');
            Route::delete('/{service}', [ServiceController::class, 'destroy'])->name('destroy');

            // A salon-menu item at one branch: own price / hidden there.
            Route::middleware('branch.required')->group(function () {
                Route::put('/{service}/branch-settings', [ServiceController::class, 'updateBranchSettings'])->name('branch-settings.update');
                Route::delete('/{service}/branch-settings', [ServiceController::class, 'resetBranchSettings'])->name('branch-settings.reset');
            });
        });

        Route::get('/', [ServiceController::class, 'index'])->name('index');
        Route::get('/{service}', [ServiceController::class, 'show'])->name('show');
    });

    // Products sold over the counter: one branch's price and stock, managed by
    // the Super Admin (any branch) and a Branch Admin (their own branch).
    Route::middleware('role:super_admin,branch_admin')->prefix('products')->name('products.')->group(function () {
        Route::get('/', [ProductController::class, 'index'])->name('index');
        Route::post('/', [ProductController::class, 'store'])->name('store');
        Route::get('/{product}', [ProductController::class, 'show'])->name('show');
        Route::put('/{product}', [ProductController::class, 'update'])->name('update');
        Route::delete('/{product}', [ProductController::class, 'destroy'])->name('destroy');
        Route::post('/{product}/stock', [ProductController::class, 'adjustStock'])->name('stock');
        Route::get('/{product}/movements', [ProductController::class, 'movements'])->name('movements');
    });

    Route::prefix('categories')->name('categories.')->group(function () {
        Route::middleware('role:super_admin')->group(function () {
            Route::post('/bulk-delete', [CategoryController::class, 'bulkDelete'])->name('bulk-delete');
            Route::post('/bulk-status', [CategoryController::class, 'bulkUpdateStatus'])->name('bulk-status');
            Route::post('/', [CategoryController::class, 'store'])->name('store');
            Route::put('/{category}', [CategoryController::class, 'update'])->name('update');
            Route::delete('/{category}', [CategoryController::class, 'destroy'])->name('destroy');
        });

        Route::get('/', [CategoryController::class, 'index'])->name('index');
        Route::get('/{category}', [CategoryController::class, 'show'])->name('show');
    });

    // The till (POS login) only reads its team (who served / who's booked);
    // managing staff — hiring, schedules, attendance, leave — is admin panel work.
    Route::prefix('staff')->name('staff.')->group(function () {
        Route::get('/', [StaffController::class, 'index'])->name('index');
        Route::get('/{staff}', [StaffController::class, 'show'])->name('show');

        Route::middleware('role:super_admin,branch_admin')->group(function () {
            Route::get('/{staff}/attendance', [StaffAttendanceController::class, 'index'])->name('attendance.index');
            Route::post('/{staff}/attendance', [StaffAttendanceController::class, 'store'])->name('attendance.store');

            Route::post('/', [StaffController::class, 'store'])->name('store');
            Route::put('/{staff}', [StaffController::class, 'update'])->name('update');
            Route::delete('/{staff}', [StaffController::class, 'destroy'])->name('destroy');

            // Pay terms (effective-dated). Money lives under /payroll below.
            Route::get('/{staff}/salary-profile', [SalaryProfileController::class, 'index'])->name('salary-profile.index');
            Route::post('/{staff}/salary-profile', [SalaryProfileController::class, 'store'])->name('salary-profile.store');

            Route::get('/{staff}/leaves', [StaffLeaveController::class, 'index'])->name('leaves.index');
            Route::post('/{staff}/leaves', [StaffLeaveController::class, 'store'])->name('leaves.store');

            // Qualification list, not an appointment assignment — see StaffController::syncServices()'s docblock.
            Route::put('/{staff}/services', [StaffController::class, 'syncServices'])->name('services.sync');

            Route::get('/{staff}/working-hours', [StaffController::class, 'workingHours'])->name('working-hours.index');
            Route::put('/{staff}/working-hours', [StaffController::class, 'updateWorkingHours'])->name('working-hours.update');
        });
    });

    // Not nested under /staff/{staff} — approving/rejecting/cancelling only needs
    // the leave request's own uuid, not its owning staff member's.
    Route::middleware('role:super_admin,branch_admin')->group(function () {
        Route::patch('/leaves/{leave}/status', [StaffLeaveController::class, 'updateStatus'])->name('leaves.update-status');
        Route::post('/leaves/{leave}/cancel', [StaffLeaveController::class, 'cancel'])->name('leaves.cancel');
    });

    // One customer base shared by every branch (a client of one branch is
    // recognised at all of them). Bulk export and deletion stay with the
    // Super Admin.
    Route::prefix('customers')->name('customers.')->group(function () {
        Route::get('/export', [CustomerController::class, 'export'])->middleware('role:super_admin')->name('export');

        // The till looks a client up by phone; it records clients only through a sale (POS checkout).
        Route::get('/', [CustomerController::class, 'index'])->name('index');

        // Editing clients and their reward points is the admin panel's, never a till's (QA 2026-12-02).
        Route::middleware('role:super_admin,branch_admin')->group(function () {
            Route::post('/', [CustomerController::class, 'store'])->name('store');
            Route::get('/{customer}', [CustomerController::class, 'show'])->name('show');
            Route::put('/{customer}', [CustomerController::class, 'update'])->name('update');
            Route::post('/{customer}/reward-points', [CustomerController::class, 'adjustRewardPoints'])->name('reward-points');
            Route::get('/{customer}/reviews', [ReviewController::class, 'forCustomer'])->name('reviews.for-customer');
            Route::get('/{customer}/appointments', [AppointmentController::class, 'forCustomer'])->name('appointments.for-customer');
        });
        Route::delete('/{customer}', [CustomerController::class, 'destroy'])->middleware('role:super_admin')->name('destroy');
    });

    Route::prefix('appointments')->name('appointments.')->group(function () {
        // The admin panel's diary. A till lists and books its day through /pos/appointments,
        // and here only confirms, cancels or marks a no-show (QA 2026-12-02).
        Route::middleware('role:super_admin,branch_admin')->group(function () {
            // Static segments first — {appointment} below would otherwise swallow them.
            Route::get('/calendar', [AppointmentController::class, 'calendar'])->name('calendar');
            Route::get('/available-slots', [AppointmentController::class, 'availableSlots'])->name('available-slots');

            Route::get('/', [AppointmentController::class, 'index'])->name('index');
            Route::post('/', [AppointmentController::class, 'store'])->name('store');
            Route::get('/{appointment}', [AppointmentController::class, 'show'])->name('show');
            Route::put('/{appointment}', [AppointmentController::class, 'update'])->name('update');
            Route::delete('/{appointment}', [AppointmentController::class, 'destroy'])->name('destroy');
            Route::post('/{appointment}/reject', [AppointmentController::class, 'reject'])->name('reject');
            Route::post('/{appointment}/reschedule', [AppointmentController::class, 'reschedule'])->name('reschedule');
            Route::post('/{appointment}/assign-staff', [AppointmentController::class, 'assignStaff'])->name('assign-staff');
            Route::post('/{appointment}/send-reminder', [AppointmentController::class, 'sendReminder'])->name('send-reminder');
        });

        Route::post('/{appointment}/approve', [AppointmentController::class, 'approve'])->name('approve');
        Route::post('/{appointment}/cancel', [AppointmentController::class, 'cancel'])->name('cancel');
        // Completing raises the appointment's bill and /payment takes money
        // on it — admin panel work. A till bills an appointment only through
        // its checkout (/pos/appointments/{appointment}/checkout), which
        // enforces who served, the client and the price rules.
        Route::middleware('role:super_admin,branch_admin')->group(function () {
            Route::post('/{appointment}/complete', [AppointmentController::class, 'complete'])->name('complete');
            Route::post('/{appointment}/payment', [AppointmentController::class, 'recordPayment'])->name('payment');
        });
        Route::post('/{appointment}/no-show', [AppointmentController::class, 'markNoShow'])->name('no-show');
    });

    // Coupons — the only way a bill is discounted. The Super Admin makes the
    // salon's, a Branch Admin their own branch's (CouponPolicy/CouponService).
    // Checking a code records nothing; a use is only ever recorded by the
    // bill it discounts (POST /pos/checkout).
    Route::prefix('coupons')->name('coupons.')->group(function () {
        Route::middleware('role:super_admin,branch_admin')->group(function () {
            // The admin panel's check; a till checks a code against its bill with /pos/coupons/check.
            Route::post('/validate', [CouponController::class, 'validateCoupon'])->name('validate');
            Route::get('/trashed', [CouponController::class, 'trashed'])->name('trashed');
            Route::get('/', [CouponController::class, 'index'])->name('index');
            Route::post('/', [CouponController::class, 'store'])->name('store');
            Route::get('/{coupon}/redemptions', [CouponController::class, 'redemptions'])->name('redemptions');
            Route::get('/{coupon}', [CouponController::class, 'show'])->name('show');
            Route::put('/{coupon}', [CouponController::class, 'update'])->name('update');
            Route::delete('/{coupon}', [CouponController::class, 'destroy'])->name('destroy');
            Route::post('/{coupon}/restore', [CouponController::class, 'restore'])->name('restore');
        });
    });

    Route::middleware('role:super_admin,branch_admin')->prefix('invoices')->name('invoices.')->group(function () {
        // Static segments first — {invoice} below would otherwise swallow them.
        Route::get('/trashed', [InvoiceController::class, 'trashed'])->middleware('role:super_admin')->name('trashed');
        Route::get('/export', [InvoiceController::class, 'export'])->name('export');

        Route::get('/', [InvoiceController::class, 'index'])->name('index');
        Route::post('/', [InvoiceController::class, 'store'])->name('store');
        Route::get('/{invoice}', [InvoiceController::class, 'show'])->name('show');
        Route::put('/{invoice}', [InvoiceController::class, 'update'])->name('update');
        // A branch can't make its own sales disappear — voiding an issued
        // invoice (and bringing one back) is the Super Admin's call.
        Route::delete('/{invoice}', [InvoiceController::class, 'destroy'])->middleware('role:super_admin')->name('destroy');
        Route::post('/{invoice}/restore', [InvoiceController::class, 'restore'])->middleware('role:super_admin')->name('restore');
        // Each branch reverses its own bills (reason required, fully
        // audited); deleting outright stays with the Super Admin above.
        Route::post('/{invoice}/void', [InvoiceController::class, 'void'])->name('void');
        Route::post('/{invoice}/send', [InvoiceController::class, 'send'])->name('send');
        Route::get('/{invoice}/pdf', [InvoiceController::class, 'downloadPdf'])->name('pdf');
        Route::get('/{invoice}/payments', [PaymentController::class, 'forInvoice'])->name('payments');
    });

    // Every counter's sessions (Day Open → Counter Close) and their audit trail.
    Route::middleware('role:super_admin,branch_admin')->prefix('cash-sessions')->name('cash-sessions.')->group(function () {
        Route::get('/', [CashRegisterController::class, 'index'])->name('index');
        Route::get('/{session}', [CashRegisterController::class, 'show'])->name('show');
        Route::post('/{session}/reopen', [CashRegisterController::class, 'reopen'])->name('reopen');
    });

    Route::middleware('role:super_admin,branch_admin')->prefix('payments')->name('payments.')->group(function () {
        Route::get('/', [PaymentController::class, 'index'])->name('index');
        Route::post('/', [PaymentController::class, 'store'])->name('store');
        Route::get('/{payment}', [PaymentController::class, 'show'])->name('show');
        Route::post('/{payment}/refund', [PaymentController::class, 'refund'])->name('refund');
    });

    Route::middleware('role:super_admin,branch_admin')->prefix('expenses')->name('expenses.')->group(function () {
        Route::get('/trashed', [ExpenseController::class, 'trashed'])->name('trashed');
        Route::get('/export', [ExpenseController::class, 'export'])->name('export');

        Route::get('/', [ExpenseController::class, 'index'])->name('index');
        Route::post('/', [ExpenseController::class, 'store'])->name('store');
        Route::get('/{expense}', [ExpenseController::class, 'show'])->name('show');
        Route::put('/{expense}', [ExpenseController::class, 'update'])->name('update');
        Route::delete('/{expense}', [ExpenseController::class, 'destroy'])->name('destroy');
        Route::post('/{expense}/restore', [ExpenseController::class, 'restore'])->name('restore');
    });

    // Staff salary, commission, incentives and payroll. Admins prepare and pay; only the Super Admin
    // approves a payroll, voids one, reverses a payment or cancels an advance.
    Route::middleware('role:super_admin,branch_admin')->prefix('payroll')->name('payroll.')->group(function () {
        Route::get('/reports', [PayrollReportController::class, 'index'])->name('reports.index');
        Route::get('/reports/export', [PayrollReportController::class, 'export'])->name('reports.export');
        Route::get('/preview', [PayrollController::class, 'preview'])->name('preview');

        Route::get('/advances', [SalaryAdvanceController::class, 'index'])->name('advances.index');
        Route::post('/advances', [SalaryAdvanceController::class, 'store'])->name('advances.store');

        Route::get('/adjustments', [PayrollAdjustmentController::class, 'index'])->name('adjustments.index');
        Route::post('/adjustments', [PayrollAdjustmentController::class, 'store'])->name('adjustments.store');
        Route::put('/adjustments/{adjustment}', [PayrollAdjustmentController::class, 'update'])->name('adjustments.update');
        Route::delete('/adjustments/{adjustment}', [PayrollAdjustmentController::class, 'destroy'])->name('adjustments.destroy');

        Route::get('/', [PayrollController::class, 'index'])->name('index');
        Route::post('/', [PayrollController::class, 'store'])->name('store');
        Route::get('/{payroll}', [PayrollController::class, 'show'])->name('show');
        Route::post('/{payroll}/recalculate', [PayrollController::class, 'recalculate'])->name('recalculate');
        Route::post('/{payroll}/submit', [PayrollController::class, 'submit'])->name('submit');
        Route::post('/{payroll}/return-to-draft', [PayrollController::class, 'returnToDraft'])->name('return-to-draft');
        Route::post('/{payroll}/payments', [PayrollPaymentController::class, 'store'])->name('payments.store');

        Route::middleware('role:super_admin')->group(function () {
            Route::post('/{payroll}/approve', [PayrollController::class, 'approve'])->name('approve');
            Route::post('/{payroll}/void', [PayrollController::class, 'void'])->name('void');
            Route::post('/payments/{payment}/reverse', [PayrollPaymentController::class, 'reverse'])->name('payments.reverse');
            Route::post('/advances/{advance}/cancel', [SalaryAdvanceController::class, 'cancel'])->name('advances.cancel');
        });
    });

    Route::middleware('role:super_admin,branch_admin')->prefix('finance')->name('finance.')->group(function () {
        Route::get('/stats', [FinanceDashboardController::class, 'stats'])->name('stats');
        Route::get('/revenue-chart', [FinanceDashboardController::class, 'revenueChart'])->name('revenue-chart');
        Route::get('/expense-chart', [FinanceDashboardController::class, 'expenseChart'])->name('expense-chart');
        Route::get('/profit-chart', [FinanceDashboardController::class, 'profitChart'])->name('profit-chart');
        Route::get('/appointment-chart', [FinanceDashboardController::class, 'appointmentChart'])->name('appointment-chart');
        Route::get('/popular-services', [FinanceDashboardController::class, 'popularServices'])->name('popular-services');
        Route::get('/staff-performance', [FinanceDashboardController::class, 'staffPerformance'])->name('staff-performance');
    });

    Route::middleware('role:super_admin,branch_admin')->prefix('kiosk')->name('kiosk.')->group(function () {
        Route::get('/stats', [KioskController::class, 'stats'])->name('stats');
        Route::get('/dashboard', [KioskController::class, 'dashboard'])->name('dashboard');
    });

    Route::middleware('role:super_admin,branch_admin')->prefix('reports')->name('reports.')->group(function () {
        // Static segment first — {type} below would otherwise swallow it.
        Route::get('/cash-collections', [CashRegisterController::class, 'collections'])->name('cash-collections');
        Route::get('/{type}/export', [ReportController::class, 'export'])->name('export');
        Route::get('/{type}', [ReportController::class, 'show'])->name('show');
    });

    /*
    |----------------------------------------------------------------------
    | Admin panel — Super Admin and Branch Admin
    |----------------------------------------------------------------------
    */
    Route::middleware('role:super_admin,branch_admin')->group(function () {
        // Sign-in accounts. The Super Admin manages every account; a Branch
        // Admin only their own branch's POS logins (UserManagementService).
        Route::prefix('users')->name('users.')->group(function () {
            Route::get('/', [UserController::class, 'index'])->name('index');
            Route::post('/', [UserController::class, 'store'])->name('store');
            Route::get('/{user}', [UserController::class, 'show'])->name('show');
            Route::put('/{user}', [UserController::class, 'update'])->name('update');
            Route::post('/{user}/reset-password', [UserController::class, 'resetPassword'])->name('reset-password');
            Route::delete('/{user}', [UserController::class, 'destroy'])->name('destroy');
        });

        // The current branch POS installer (admin panel download button).
        Route::get('/pos-app', [PosAppController::class, 'show'])->name('pos-app');
    });

    // A Branch Admin's own branch details (contact, hours, receipt footer).
    Route::middleware('role:branch_admin')->prefix('my-branch')->name('my-branch.')->group(function () {
        Route::get('/', [BranchController::class, 'mine'])->name('show');
        Route::put('/', [BranchController::class, 'updateMine'])->name('update');
    });

    /*
    |----------------------------------------------------------------------
    | Super Admin only
    |----------------------------------------------------------------------
    */
    Route::middleware('role:super_admin')->group(function () {
        Route::prefix('branches')->name('branches.')->group(function () {
            Route::get('/options', [BranchController::class, 'options'])->name('options');
            Route::get('/overview', [BranchController::class, 'overview'])->name('overview');

            Route::get('/', [BranchController::class, 'index'])->name('index');
            Route::post('/', [BranchController::class, 'store'])->name('store');
            Route::get('/{branch}', [BranchController::class, 'show'])->name('show');
            Route::put('/{branch}', [BranchController::class, 'update'])->name('update');
            Route::patch('/{branch}/status', [BranchController::class, 'updateStatus'])->name('update-status');
            Route::delete('/{branch}', [BranchController::class, 'destroy'])->name('destroy');
        });

        // A standalone, filterable top-level surface — /customers/{customer}/reviews
        // above stays as-is for CustomerDetailDrawer's nested section.
        Route::prefix('reviews')->name('reviews.')->group(function () {
            Route::get('/trashed', [ReviewController::class, 'trashed'])->name('trashed');

            Route::get('/', [ReviewController::class, 'index'])->name('index');
            Route::patch('/{review}/status', [ReviewController::class, 'updateStatus'])->name('update-status');
            Route::post('/{review}/hide', [ReviewController::class, 'hide'])->name('hide');
            Route::post('/{review}/reply', [ReviewController::class, 'reply'])->name('reply');
            Route::delete('/{review}', [ReviewController::class, 'destroy'])->name('destroy');
            Route::post('/{review}/restore', [ReviewController::class, 'restore'])->name('restore');
        });

        Route::prefix('gallery')->name('gallery.')->group(function () {
            // Static segments first — {gallery} below would otherwise swallow
            // "categories"/"trashed" as if they were a uuid.
            Route::get('/categories', [GalleryController::class, 'categories'])->name('categories');
            Route::get('/trashed', [GalleryController::class, 'trashed'])->name('trashed');
            Route::post('/bulk-upload', [GalleryController::class, 'bulkUpload'])->name('bulk-upload');
            Route::post('/reorder', [GalleryController::class, 'reorder'])->name('reorder');

            Route::get('/', [GalleryController::class, 'index'])->name('index');
            Route::post('/', [GalleryController::class, 'store'])->name('store');
            Route::get('/{gallery}', [GalleryController::class, 'show'])->name('show');
            Route::put('/{gallery}', [GalleryController::class, 'update'])->name('update');
            Route::delete('/{gallery}', [GalleryController::class, 'destroy'])->name('destroy');
            Route::post('/{gallery}/restore', [GalleryController::class, 'restore'])->name('restore');
        });

        Route::prefix('pricing-plans')->name('pricing-plans.')->group(function () {
            // Static segments first — {plan} below would otherwise swallow
            // "trashed" as if it were a uuid.
            Route::get('/trashed', [PricingPlanController::class, 'trashed'])->name('trashed');
            Route::post('/bulk-delete', [PricingPlanController::class, 'bulkDelete'])->name('bulk-delete');
            Route::post('/bulk-status', [PricingPlanController::class, 'bulkUpdateStatus'])->name('bulk-status');
            Route::post('/reorder', [PricingPlanController::class, 'reorder'])->name('reorder');

            Route::get('/', [PricingPlanController::class, 'index'])->name('index');
            Route::post('/', [PricingPlanController::class, 'store'])->name('store');
            Route::get('/{plan}', [PricingPlanController::class, 'show'])->name('show');
            Route::put('/{plan}', [PricingPlanController::class, 'update'])->name('update');
            Route::delete('/{plan}', [PricingPlanController::class, 'destroy'])->name('destroy');
            Route::post('/{plan}/restore', [PricingPlanController::class, 'restore'])->name('restore');
            Route::post('/{plan}/duplicate', [PricingPlanController::class, 'duplicate'])->name('duplicate');
        });

        Route::prefix('offers')->name('offers.')->group(function () {
            Route::get('/trashed', [OfferController::class, 'trashed'])->name('trashed');

            Route::get('/', [OfferController::class, 'index'])->name('index');
            Route::post('/', [OfferController::class, 'store'])->name('store');
            Route::get('/{offer}', [OfferController::class, 'show'])->name('show');
            Route::put('/{offer}', [OfferController::class, 'update'])->name('update');
            Route::delete('/{offer}', [OfferController::class, 'destroy'])->name('destroy');
            Route::post('/{offer}/restore', [OfferController::class, 'restore'])->name('restore');
            Route::post('/{offer}/duplicate', [OfferController::class, 'duplicate'])->name('duplicate');
            Route::post('/{offer}/activate', [OfferController::class, 'activate'])->name('activate');
            Route::post('/{offer}/deactivate', [OfferController::class, 'deactivate'])->name('deactivate');
        });

        Route::prefix('testimonials')->name('testimonials.')->group(function () {
            Route::get('/trashed', [TestimonialController::class, 'trashed'])->name('trashed');
            Route::post('/reorder', [TestimonialController::class, 'reorder'])->name('reorder');

            Route::get('/', [TestimonialController::class, 'index'])->name('index');
            Route::post('/', [TestimonialController::class, 'store'])->name('store');
            Route::get('/{testimonial}', [TestimonialController::class, 'show'])->name('show');
            Route::put('/{testimonial}', [TestimonialController::class, 'update'])->name('update');
            Route::patch('/{testimonial}/status', [TestimonialController::class, 'updateStatus'])->name('update-status');
            Route::post('/{testimonial}/publish', [TestimonialController::class, 'publish'])->name('publish');
            Route::post('/{testimonial}/unpublish', [TestimonialController::class, 'unpublish'])->name('unpublish');
            Route::delete('/{testimonial}', [TestimonialController::class, 'destroy'])->name('destroy');
            Route::post('/{testimonial}/restore', [TestimonialController::class, 'restore'])->name('restore');
        });

        Route::prefix('blog-categories')->name('blog-categories.')->group(function () {
            Route::get('/trashed', [BlogCategoryController::class, 'trashed'])->name('trashed');

            Route::get('/', [BlogCategoryController::class, 'index'])->name('index');
            Route::post('/', [BlogCategoryController::class, 'store'])->name('store');
            Route::get('/{category}', [BlogCategoryController::class, 'show'])->name('show');
            Route::put('/{category}', [BlogCategoryController::class, 'update'])->name('update');
            Route::delete('/{category}', [BlogCategoryController::class, 'destroy'])->name('destroy');
            Route::post('/{category}/restore', [BlogCategoryController::class, 'restore'])->name('restore');
        });

        Route::prefix('blog-tags')->name('blog-tags.')->group(function () {
            Route::get('/all', [BlogTagController::class, 'all'])->name('all');

            Route::get('/', [BlogTagController::class, 'index'])->name('index');
            Route::post('/', [BlogTagController::class, 'store'])->name('store');
            Route::put('/{tag}', [BlogTagController::class, 'update'])->name('update');
            Route::delete('/{tag}', [BlogTagController::class, 'destroy'])->name('destroy');
        });

        Route::prefix('blog-posts')->name('blog-posts.')->group(function () {
            Route::get('/trashed', [BlogPostController::class, 'trashed'])->name('trashed');
            Route::post('/reorder', [BlogPostController::class, 'reorder'])->name('reorder');

            Route::get('/', [BlogPostController::class, 'index'])->name('index');
            Route::post('/', [BlogPostController::class, 'store'])->name('store');
            Route::get('/{post}', [BlogPostController::class, 'show'])->name('show');
            Route::put('/{post}', [BlogPostController::class, 'update'])->name('update');
            Route::delete('/{post}', [BlogPostController::class, 'destroy'])->name('destroy');
            Route::post('/{post}/restore', [BlogPostController::class, 'restore'])->name('restore');
        });

        Route::prefix('faqs')->name('faqs.')->group(function () {
            Route::get('/trashed', [FaqController::class, 'trashed'])->name('trashed');
            Route::post('/reorder', [FaqController::class, 'reorder'])->name('reorder');

            Route::get('/', [FaqController::class, 'index'])->name('index');
            Route::post('/', [FaqController::class, 'store'])->name('store');
            Route::get('/{faq}', [FaqController::class, 'show'])->name('show');
            Route::put('/{faq}', [FaqController::class, 'update'])->name('update');
            Route::delete('/{faq}', [FaqController::class, 'destroy'])->name('destroy');
            Route::post('/{faq}/restore', [FaqController::class, 'restore'])->name('restore');
        });

        Route::prefix('media-folders')->name('media-folders.')->group(function () {
            Route::get('/', [MediaFolderController::class, 'index'])->name('index');
            Route::post('/', [MediaFolderController::class, 'store'])->name('store');
            Route::put('/{folder}', [MediaFolderController::class, 'update'])->name('update');
            Route::delete('/{folder}', [MediaFolderController::class, 'destroy'])->name('destroy');
        });

        Route::prefix('media')->name('media.')->group(function () {
            Route::get('/trashed', [MediaController::class, 'trashed'])->name('trashed');
            Route::post('/bulk-upload', [MediaController::class, 'storeMultiple'])->name('bulk-upload');

            Route::get('/', [MediaController::class, 'index'])->name('index');
            Route::post('/', [MediaController::class, 'store'])->name('store');
            Route::get('/{media}', [MediaController::class, 'show'])->name('show');
            Route::put('/{media}', [MediaController::class, 'update'])->name('update');
            Route::delete('/{media}', [MediaController::class, 'destroy'])->name('destroy');
            Route::post('/{media}/restore', [MediaController::class, 'restore'])->name('restore');
        });

        Route::prefix('hero-slides')->name('hero-slides.')->group(function () {
            Route::get('/trashed', [HeroSlideController::class, 'trashed'])->name('trashed');
            Route::post('/reorder', [HeroSlideController::class, 'reorder'])->name('reorder');

            Route::get('/', [HeroSlideController::class, 'index'])->name('index');
            Route::post('/', [HeroSlideController::class, 'store'])->name('store');
            Route::get('/{heroSlide}', [HeroSlideController::class, 'show'])->name('show');
            Route::put('/{heroSlide}', [HeroSlideController::class, 'update'])->name('update');
            Route::delete('/{heroSlide}', [HeroSlideController::class, 'destroy'])->name('destroy');
            Route::post('/{heroSlide}/restore', [HeroSlideController::class, 'restore'])->name('restore');
            Route::post('/{heroSlide}/activate', [HeroSlideController::class, 'activate'])->name('activate');
            Route::post('/{heroSlide}/deactivate', [HeroSlideController::class, 'deactivate'])->name('deactivate');
        });

        // group=about|why_choose_us — shared by both "About > Features" and "Why Choose Us" admin screens.
        Route::prefix('feature-items')->name('feature-items.')->group(function () {
            Route::get('/trashed', [FeatureItemController::class, 'trashed'])->name('trashed');
            Route::post('/reorder', [FeatureItemController::class, 'reorder'])->name('reorder');

            Route::get('/', [FeatureItemController::class, 'index'])->name('index');
            Route::post('/', [FeatureItemController::class, 'store'])->name('store');
            Route::get('/{featureItem}', [FeatureItemController::class, 'show'])->name('show');
            Route::put('/{featureItem}', [FeatureItemController::class, 'update'])->name('update');
            Route::delete('/{featureItem}', [FeatureItemController::class, 'destroy'])->name('destroy');
            Route::post('/{featureItem}/restore', [FeatureItemController::class, 'restore'])->name('restore');
            Route::post('/{featureItem}/activate', [FeatureItemController::class, 'activate'])->name('activate');
            Route::post('/{featureItem}/deactivate', [FeatureItemController::class, 'deactivate'])->name('deactivate');
        });

        Route::prefix('about-content')->name('about-content.')->group(function () {
            Route::get('/', [AboutContentController::class, 'show'])->name('show');
            Route::put('/', [AboutContentController::class, 'update'])->name('update');
        });

        Route::prefix('homepage-sections')->name('homepage-sections.')->group(function () {
            Route::get('/', [HomepageSectionController::class, 'index'])->name('index');
            Route::get('/{section}', [HomepageSectionController::class, 'show'])->name('show');
            Route::put('/{section}', [HomepageSectionController::class, 'update'])->name('update');
        });

        // group=quick_links|services_links — "Social Links" deliberately lives on website-settings.social_media instead.
        Route::prefix('footer-links')->name('footer-links.')->group(function () {
            Route::get('/trashed', [FooterLinkController::class, 'trashed'])->name('trashed');
            Route::post('/reorder', [FooterLinkController::class, 'reorder'])->name('reorder');

            Route::get('/', [FooterLinkController::class, 'index'])->name('index');
            Route::post('/', [FooterLinkController::class, 'store'])->name('store');
            Route::get('/{footerLink}', [FooterLinkController::class, 'show'])->name('show');
            Route::put('/{footerLink}', [FooterLinkController::class, 'update'])->name('update');
            Route::delete('/{footerLink}', [FooterLinkController::class, 'destroy'])->name('destroy');
            Route::post('/{footerLink}/restore', [FooterLinkController::class, 'restore'])->name('restore');
        });

        Route::prefix('website-settings')->name('website-settings.')->group(function () {
            Route::get('/', [WebsiteSettingController::class, 'show'])->name('show');
            Route::put('/', [WebsiteSettingController::class, 'update'])->name('update');
        });

        Route::prefix('seo-settings')->name('seo-settings.')->group(function () {
            Route::get('/', [SeoSettingController::class, 'show'])->name('show');
            Route::put('/', [SeoSettingController::class, 'update'])->name('update');
        });

        Route::prefix('page-seo')->name('page-seo.')->group(function () {
            Route::get('/', [PageSeoController::class, 'index'])->name('index');
            Route::get('/{page}', [PageSeoController::class, 'show'])->name('show');
            Route::put('/{page}', [PageSeoController::class, 'update'])->name('update');
        });
    });
});

/*
|--------------------------------------------------------------------------
| Public (no-auth) Website API
|--------------------------------------------------------------------------
|
| Consumed by the public marketing site, not the admin panel — deliberately
| outside the auth:sanctum group above. Every action here only ever reads
| published/active/featured records; none of them can mutate anything.
|
*/
Route::prefix('public')->name('public.')->group(function () {
    Route::get('/home', [PublicController::class, 'home'])->name('home');
    // Not in the spec's explicit endpoint list, but part 2 requires About to
    // be CMS-managed and the site has a dedicated /about page — without this
    // it would have no way to read that content.
    Route::get('/about', [PublicController::class, 'about'])->name('about');
    Route::get('/branches', [PublicController::class, 'branches'])->name('branches');
    Route::get('/services', [PublicController::class, 'services'])->name('services');
    Route::get('/categories', [PublicController::class, 'categories'])->name('categories');
    Route::get('/staff', [PublicController::class, 'staff'])->name('staff');
    Route::get('/gallery', [PublicController::class, 'gallery'])->name('gallery');
    Route::get('/testimonials', [PublicController::class, 'testimonials'])->name('testimonials');
    Route::get('/reviews', [PublicController::class, 'reviews'])->name('reviews');
    Route::get('/pricing', [PublicController::class, 'pricing'])->name('pricing');
    Route::get('/offers', [PublicController::class, 'offers'])->name('offers');
    Route::get('/faqs', [PublicController::class, 'faqs'])->name('faqs');
    Route::get('/settings', [PublicController::class, 'settings'])->name('settings');
    Route::get('/seo', [PublicController::class, 'seo'])->name('seo');
    Route::get('/footer', [PublicController::class, 'footer'])->name('footer');
});

/*
|--------------------------------------------------------------------------
| Public (no-auth) Guest Booking
|--------------------------------------------------------------------------
|
| The one deliberate, narrow exception to the "public/* never mutates
| anything" rule above — a guest appointment *request* (pending until a
| branch approves it). Kept in its own prefix/group (not the `public` group
| above) precisely so that group's own doc comment stays true. Throttled
| since it's the only unauthenticated write surface in the API. Paid till
| checkouts are NOT here — they live behind a login under /pos.
|
*/
Route::prefix('public/appointments')->name('public.appointments.')->group(function () {
    // Stricter — this one writes.
    Route::post('/', [PublicAppointmentController::class, 'store'])->name('store')->middleware('throttle:8,1');
    // Looser — a cheap read-style check, fired every time the customer
    // changes staff/date/time while filling the form.
    Route::post('/check-availability', [PublicAppointmentController::class, 'checkAvailability'])
        ->name('check-availability')
        ->middleware('throttle:30,1');
});

// Same deliberate exception as public/appointments above — a guest review
// submission, kept out of the read-only `public` group.
Route::prefix('public/reviews')->name('public.reviews.')->group(function () {
    Route::post('/', [PublicReviewController::class, 'store'])->name('store')->middleware('throttle:8,1');
});
