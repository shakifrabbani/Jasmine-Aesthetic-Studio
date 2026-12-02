<?php

// Runs inside `php artisan tinker` after `migrate:fresh --seed`, on the
// throwaway end-to-end database only (tests/support/start-api.mjs refuses any
// other). Adds what the browser tests sign in with: the clinic's role
// accounts and a till allowed the clinic tab, plus the two price lists.

use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\User;
use Database\Seeders\JasmineClinicProfileSeeder;
use Database\Seeders\JasmineMenuSeeder;
use Illuminate\Support\Facades\Artisan;

if (! str_ends_with((string) config('database.connections.sqlite.database'), 'e2e.sqlite')) {
    throw new RuntimeException('seed-e2e.php only runs on the end-to-end SQLite database.');
}

$password = getenv('E2E_PASSWORD');
Artisan::call('db:seed', ['--class' => JasmineMenuSeeder::class, '--force' => true]);
Artisan::call('db:seed', ['--class' => JasmineClinicProfileSeeder::class, '--force' => true]);

$clinic = [
    'clinic.admin@example.test' => ['Clinic Admin (e2e)', 'admin'],
    'clinic.reception@example.test' => ['Reception (e2e)', 'receptionist'],
    'clinic.doctor@example.test' => ['Doctor (e2e)', 'doctor'],
    'clinic.pharmacy@example.test' => ['Pharmacy (e2e)', 'pharmacist'],
];
foreach ($clinic as $email => [$name, $role]) {
    User::query()->updateOrCreate(['email' => $email], [
        'name' => $name, 'password' => $password, 'role' => UserRole::ClinicStaff->value,
        'clinic_role' => $role, 'branch_id' => null, 'is_active' => true,
    ]);
}

// A second till for the first branch, allowed the Skin Clinic tab.
$main = Branch::query()->orderBy('id')->firstOrFail();
User::query()->updateOrCreate(['email' => 'clinic.counter@example.test'], [
    'name' => 'Counter (e2e)', 'password' => $password, 'role' => UserRole::PosUser->value,
    'pos_clinic' => true, 'branch_id' => $main->id, 'is_active' => true,
]);

// The seeded branch logins get the same test password.
User::query()->whereIn('email', ['main@e2e.example.test', 'city@e2e.example.test', 'main.pos@e2e.example.test'])->get()
    ->each(fn (User $u) => $u->forceFill(['password' => $password])->save());

echo 'e2e seed: '.User::query()->count().' accounts'.PHP_EOL;
