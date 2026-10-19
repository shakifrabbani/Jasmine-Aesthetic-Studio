<?php

namespace Tests;

use App\Models\Branch;
use App\Models\CashSession;
use App\Models\PosCounter;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Sanctum\Sanctum;

abstract class TestCase extends BaseTestCase
{
    /**
     * The branch every database-backed test starts with. A real install is
     * never without one (the seeder creates the first branch), and with
     * exactly one active branch, branch-owned writes need no explicit branch
     * — BranchContext::resolveForWrite() implies it — which is how every
     * pre-multi-branch test keeps working unchanged.
     */
    protected ?Branch $defaultBranch = null;

    protected function setUp(): void
    {
        parent::setUp();

        if (in_array(RefreshDatabase::class, class_uses_recursive(static::class), true)) {
            $this->defaultBranch = Branch::factory()->create(['name' => 'Main Branch', 'code' => 'MAIN']);
        }

        // Production requires an open counter session for every till sale.
        // Tests that exercise the till through posSale() get one; tests about
        // other things that take money at the till (appointment checkout…)
        // don't need to know about drawers. CashRegisterTest turns it back on.
        config(['pos.cash_sessions.required' => false]);
    }

    /** @var array<int, CashSession> one open counter session per branch, for posSale() */
    private array $saleSessions = [];

    /** An open counter session at $branch (its own test counter), opened with Rs 0. */
    protected function openCounterSession(Branch $branch, float $openingCash = 0): CashSession
    {
        $counter = PosCounter::withoutGlobalScopes()->firstOrCreate(
            ['branch_id' => $branch->id, 'device_id' => "test-till-{$branch->id}"],
            ['name' => 'Test Counter'],
        );

        /** @var CashSession */
        return CashSession::withoutGlobalScopes()->firstOrCreate(
            ['open_counter_key' => $counter->id],
            [
                'branch_id' => $branch->id, 'pos_counter_id' => $counter->id, 'business_date' => now()->toDateString(),
                'status' => 'open', 'opened_at' => now(), 'opening_cash' => $openingCash,
            ],
        );
    }

    /**
     * In production every request gets a fresh request scope: a new PHP-FPM
     * process, or Octane flushing scoped instances and releasing the cached
     * controller after each request. A test fires several requests through
     * ONE container and ONE router, so this mirrors that — otherwise the
     * BranchContext one request resolved (held directly, and via the
     * controller Laravel caches on the Route) would leak into the next
     * request and into the test's own Eloquent assertions in between.
     */
    public function call($method, $uri, $parameters = [], $cookies = [], $files = [], $server = [], $content = null)
    {
        $this->resetRequestScope();

        try {
            return parent::call($method, $uri, $parameters, $cookies, $files, $server, $content);
        } finally {
            $this->resetRequestScope();
        }
    }

    private function resetRequestScope(): void
    {
        $this->app->forgetScopedInstances();

        foreach ($this->app['router']->getRoutes() as $route) {
            $route->flushController();
        }
    }

    protected function actingAsSuperAdmin(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    protected function actingAsBranchAdmin(?Branch $branch = null): User
    {
        $user = User::factory()->branchAdmin($branch ?? $this->defaultBranch)->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    /** @var array<int, Staff> one active staff member per branch, for posSale() */
    private array $saleStaff = [];

    /**
     * A till checkout payload with what every bill must carry — the client's
     * name and phone, and an active staff member of $branch (default: the
     * signed-in account's own branch, else the default branch) as Served by —
     * filled in where $payload doesn't set them. A test about one of those
     * fields passes it explicitly.
     */
    protected function posSale(array $payload, ?Branch $branch = null): array
    {
        $ownBranchId = auth('sanctum')->user()?->branch_id;
        $branch ??= ($ownBranchId ? Branch::query()->find($ownBranchId) : null) ?? $this->defaultBranch;
        if (! array_key_exists('cash_session_uuid', $payload)) {
            $cached = $this->saleSessions[$branch->id] ?? null;
            // Still open? (a test may have closed or wiped it since)
            if (! $cached || ! CashSession::withoutGlobalScopes()->whereKey($cached->id)->where('status', 'open')->exists()) {
                $this->saleSessions[$branch->id] = $this->openCounterSession($branch);
            }
            $payload['cash_session_uuid'] = $this->saleSessions[$branch->id]->uuid;
        }

        if (! array_key_exists('staff_uuid', $payload)) {
            $this->saleStaff[$branch->id] ??= Staff::factory()->create(['branch_id' => $branch->id, 'name' => 'Sana (stylist)']);
            $payload['staff_uuid'] = $this->saleStaff[$branch->id]->uuid;
        }

        return $payload + ['name' => 'Test Client', 'phone' => '03001234567'];
    }

    /** A branch till signed in with its POS login. */
    protected function actingAsPosUser(?Branch $branch = null): User
    {
        $user = User::factory()->posUser($branch ?? $this->defaultBranch)->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }
}
