<?php

namespace Tests;

use App\Models\Branch;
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

    /** A branch till signed in with its POS login. */
    protected function actingAsPosUser(?Branch $branch = null): User
    {
        $user = User::factory()->posUser($branch ?? $this->defaultBranch)->create();
        Sanctum::actingAs($user, ['*']);

        return $user;
    }
}
