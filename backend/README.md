# Jasmine Aesthetic Studio — Backend API

Laravel 12 / PHP 8.3 REST API behind the Jasmine Aesthetic Studio website, the
Super Admin panel, and the per-branch POS desktop app. The multi-branch
model and roles come first below. The module-by-module reference that
follows is the original build log and still applies.

## Multi-branch model & roles

### Roles (`App\Enums\UserRole`)

| Role | Signs in to | Sees / manages |
|---|---|---|
| `super_admin` | Web admin panel (`client: "admin"`) | Every branch: all at once, or one via the `X-Branch` header. Branches, all accounts, catalogue, CMS |
| `branch_admin` | Web admin panel (`client: "admin"`) | Their own branch, always (`X-Branch` ignored): staff, appointments, invoices, expenses, reports, `/my-branch`, and their branch's POS logins |
| `pos_user` (POS login) | Desktop till only (`client: "pos"`) | Their own branch's till. Refused on admin-panel areas (dashboard, finance, reports, users, staff management) |

`POST /auth/login` takes a `client` field: `admin` admits Super and Branch
Admins, `pos` admits POS logins only (each side refuses the other with a
clear message). A till's token (`pos-device`) has **no expiry** — the till
signs in once. Switching a POS login off, resetting its password, deleting
it or deactivating its branch deletes the token, so the till is signed out
on its next request. Deactivated users (`users.is_active = false`) can't
sign in.

### Branch scoping

| Piece | Role |
|---|---|
| `branches` table / `App\Models\Branch` | Name, unique `code` (invoice prefix), city/address/phone/map link, own `business_hours` (falls back to Website Settings), receipt footer, `active`/`inactive` |
| `BelongsToBranch` trait + `BranchScope` | On `Staff`, `Booking`, `Invoice`, `Payment`, `Expense`, `ActivityLog`. Every query is filtered to the current branch automatically; `StaffLeave` / `StaffAttendance` are scoped through their staff member |
| `App\Support\BranchContext` | Request-scoped (`scoped` binding, Octane-safe) holder of "which branch is this request about" |
| `branch.context` middleware (`ResolveBranchContext`) | Locks Branch Admins to their branch; focuses Super Admins on the `X-Branch` uuid (`all` / absent = every branch) |
| `role:super_admin` middleware | Owner-only routes: branches, users, the shared service menu, CMS/marketing |
| `branch.required` middleware | Routes that only make sense for one branch (the POS) |

Shared across branches: services/categories/deals, customers, website/CMS
content, coupons/offers. Owned by one branch: staff, appointments,
invoices (numbered per branch, `{CODE}-{YEAR}-{SEQ}`), payments, expenses,
activity log.

**Which branch does a new record go to?**
`BranchContext::resolveForWrite()` checks, in order: the Branch Admin's own
branch → an explicit `branch_uuid` in the payload → the branch implied by the
chosen staff member or booking → the Super Admin's focused branch → the
single active branch, if there is only one. Otherwise the API returns a
422 "Please choose a branch." Staff must work at the branch they're booked
at.

### Endpoints

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/branches` · `/branches/options` · `/branches/overview` | Super Admin | List / lightweight picker list / per-branch KPIs for the dashboard |
| POST · PUT · DELETE | `/branches[/{uuid}]` | Super Admin | Delete is refused once a branch has any history; deactivate it instead |
| PATCH | `/branches/{uuid}/status` | Super Admin | Deactivating also revokes the branch's POS sessions |
| GET · POST · PUT · DELETE | `/users[/{uuid}]` | Super Admin, Branch Admin | Accounts. The Super Admin manages all; a Branch Admin only their branch's POS logins (anything else 404s; what they create is always a POS login for their branch). `filter[role]` takes a comma list |
| POST | `/users/{uuid}/reset-password` | Super Admin, Branch Admin | Signs that account out everywhere |
| GET · PUT | `/my-branch` | Branch Admin | Their branch's contact details, map link, hours and receipt footer (not name/code/status) |
| GET | `/pos-app` | Super Admin, Branch Admin | Current POS installer version + download URL (`POS_APP_VERSION`, `POS_APP_DOWNLOAD_URL`) |
| GET | `/services` | Any signed-in account | With a branch in context (Branch Admin, POS login, or Super Admin with `X-Branch`): that branch's menu at its prices (`include_hidden=1` adds items it hides). `catalogue=salon` (or no branch): the salon menu |
| POST · PUT · DELETE | `/services[/{uuid}]` | Super Admin, Branch Admin | Super Admin: any item (`branch_uuid` on create = one branch's menu). Branch Admin: creates go on their own branch's menu; salon-menu items → 403, other branches' → 404 |
| PUT · DELETE | `/services/{uuid}/branch-settings` | Super Admin (focused), Branch Admin | A salon-menu item at the branch in context: own `price` / `discount_price`, `is_hidden`; DELETE = back to the salon defaults |
| GET | `/public/services?branch=<uuid>` | Public | That branch's menu at its prices (booking form, POS till). Without `branch`: the salon menu (website default) |
| GET | `/pos/session` | Branch (POS) | Who's signed in, their branch, receipt settings |
| GET | `/pos/summary` | Branch (POS) | Today's / a day's takings, payment-method split, expenses (Z-report) |
| GET | `/pos/team` | Branch (POS) | Branch staff with today's attendance and appointments |
| POST | `/pos/checkout` | Branch (POS) | Walk-in sale: services, customer (optional), staff, discount, payment method. Creates the booking(s), invoice and payment in one transaction |
| POST | `/pos/appointments` | Branch (POS) | Book an appointment at the till |
| POST | `/pos/appointments/{uuid}/checkout` | Branch (POS) | Settle an existing appointment |
| GET | `/public/branches` | Public | Active branches with their effective opening hours (website "Our Branches" + booking form) |

Public bookings (`POST /public/appointments`, `/public/appointments/check-availability`)
take a `branch_uuid`. It can be left out only while one branch is active.
The branch's own opening hours are enforced, and `GET /public/staff?branch=<uuid>`
lists that branch's artists. The old unauthenticated public checkout
endpoint has been **removed**: it let anyone create paid invoices.

### Time zone

The salon runs on `APP_TIMEZONE` (default `Asia/Karachi`). Clients may send
naive local times (website/admin) or UTC instants (POS). `App\Support\SalonTime`
normalises both to salon-local wall time. Every date in a response is
ISO 8601 with the salon's offset (`2026-10-06T14:00:00+05:00`), so date-only
fields keep their calendar day.

### Seeding a real install

`php artisan db:seed` always seeds the essentials, configured from `.env`:

| Variable | Purpose |
|---|---|
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME` | The Super Admin login |
| `SEED_BRANCHES` | `CODE\|Name\|City;CODE2\|Name\|City` (default: `MAIN` + `CITY`) |
| `SEED_BRANCH_ADMIN_DOMAIN` / `SEED_BRANCH_ADMIN_PASSWORD` | One Branch Admin per branch: `{code}@{domain}` |
| `SEED_DEMO_DATA` | `true` adds demo staff, a year of bookings/sales per branch and marketing samples. Keep `false` in production |

It then seeds the nail-service menu (39 services in 6 categories), 4
packages, and the website content. Every seeder can be re-run on its own.

### Tests

```bash
DB_CONNECTION=sqlite DB_DATABASE=":memory:" php artisan test
```

The suite runs on SQLite (the migrations are driver-aware). Multi-branch
coverage lives in `BranchManagementTest`, `UserManagementTest`,
`AuthRolesTest`, `BranchIsolationTest`, `PosTest`, `PublicBranchBookingTest`
and `SalonTimezoneTest`. `Tests\TestCase` creates a default `MAIN` branch
and provides `actingAsSuperAdmin()` / `actingAsBranchAdmin($branch)`.

---

## Local environment

This machine's system PHP is 8.2, which is below this project's `^8.3`
requirement, so a standalone PHP 8.3 + MySQL 8 install lives outside the
project, under `D:\dev-tools\`, and is **not** on the system `PATH`. Every
command below uses full paths for that reason. If your machine already has
PHP 8.3+ and MySQL 8+ on `PATH`, use plain `php`/`composer`/`mysql` instead.

| Tool | Path |
|---|---|
| PHP 8.3.33 | `D:\dev-tools\php83\php.exe` |
| Composer | `D:\dev-tools\composer.phar` (run as `php.exe D:\dev-tools\composer.phar ...`) |
| MySQL 26.7 (satisfies "MySQL 8+") | `D:\dev-tools\mysql\bin\` |

### Database

A local MySQL server runs on `127.0.0.1:3306` (data dir:
`D:\dev-tools\mysql\data`). It is **not** installed as a Windows service —
it's a background process, so it needs to be started manually after a
reboot:

```bash
D:\dev-tools\mysql\bin\mysqld.exe --defaults-file=D:\dev-tools\mysql\my.ini
```

Credentials (real values in your local `.env`, not committed — set your own):

| | |
|---|---|
| Database | `salon_management` (+ `salon_management_test` for the test suite) |
| App user | `salon_app` — least-privilege, scoped to just these two databases |
| Root user | `root` — administrative use only; the app itself never connects as root |

### Running the API

```bash
cd backend
D:\dev-tools\php83\php.exe artisan serve --port=8000
```

The API is then live at `http://127.0.0.1:8000/api/v1/...`. Smoke-test it
with `GET /api/v1/ping`.

### Installing dependencies from scratch

```bash
D:\dev-tools\php83\php.exe D:\dev-tools\composer.phar install
copy .env.example .env
D:\dev-tools\php83\php.exe artisan key:generate
D:\dev-tools\php83\php.exe artisan migrate
D:\dev-tools\php83\php.exe artisan storage:link
```

## Architecture

**Repository + Service + Interface pattern.** Controllers depend on service
interfaces, services depend on repository interfaces, repositories depend on
Eloquent — never the reverse, and never a concrete class where an interface
will do. This is what makes swapping an implementation (or mocking one in a
test) a one-line change in a service provider instead of a hunt-and-replace.

```
Controller → Service (interface) → Repository (interface) → Eloquent Model
```

| Folder | Purpose |
|---|---|
| `app/Http/Controllers/Api/V1/` | Thin — validate via a Form Request, delegate to a Service, return via `ApiResponseTrait`. No business logic. |
| `app/Http/Requests/` | Form Request validation classes, one per endpoint that accepts input. |
| `app/Http/Resources/` | `JsonResource` classes — the exact shape of API output, decoupled from DB columns. |
| `app/Services/` + `Services/Interfaces/` | Business logic. Orchestrates one or more repositories, fires events, wraps multi-step writes in a DB transaction. |
| `app/Repositories/Eloquent/` + `Repositories/Interfaces/` | Data access only. `BaseRepository` gives every repository CRUD plus `?search=`, `?filter[column]=`, `?sort_by=`/`?sort_dir=` out of the box (see below) — a concrete repository just declares which columns are whitelisted for each. |
| `app/Traits/` | Cross-cutting concerns mixed into models/controllers (`ApiResponseTrait`, `HasUuid`). |
| `app/DTOs/` | Typed data-transfer objects for passing structured data between layers instead of loose arrays. |
| `app/Enums/` | PHP 8.1+ backed enums (e.g. an appointment's status) — added as each module needs one. |
| `app/Actions/` | Single-purpose, invokable classes for one discrete unit of work reused across services. |
| `app/Observers/` | Model lifecycle hooks (e.g. auto-logging changes to `activity_logs`) — added alongside the models that need them. |
| `app/Policies/` | Authorization rules, one per model, registered via Laravel's policy auto-discovery. |
| `app/Exceptions/ApiExceptionHandler.php` | Maps every exception type to the same JSON envelope — wired from `bootstrap/app.php`'s `withExceptions()` (Laravel 11+ no longer uses `app/Exceptions/Handler.php`). |
| `app/Providers/RepositoryServiceProvider.php` | Every `XxxRepositoryInterface::class => XxxRepository::class` binding, one line per module. |
| `routes/api.php` → `routes/api/v1.php` | API versioning. `routes/api.php` only includes version files; bumping to v2 means adding `routes/api/v2.php`, not touching v1. |

### The JSON envelope

Every response — success or failure — has the same top-level shape, from
`App\Traits\ApiResponseTrait` (used by every controller via the base
`Controller` class):

```jsonc
// success
{ "success": true, "message": "...", "data": { /* ... */ } }

// paginated list — `data` is just the page's items; paging info is separate
{ "success": true, "message": "...", "data": [ /* ... */ ], "meta": { "current_page": 1, "per_page": 15, "total": 42, "last_page": 3, "from": 1, "to": 15 } }

// error
{ "success": false, "message": "...", "errors": { /* optional, e.g. validation errors */ } }
```

### List endpoints: search, filter, sort, paginate

Any endpoint backed by `BaseRepository::paginate()` supports, out of the
box:

- `?search=keyword` — LIKE-matched against that repository's `$searchable` columns
- `?filter[column]=value` — equality match against `$filterable` columns
- `?sort_by=column&sort_dir=asc|desc` — against `$sortable` columns (falls back to the repository's default if the column isn't whitelisted)
- `?page=2` — standard Laravel pagination

### Images & file uploads

`FileUploadServiceInterface` (bound to `FileUploadService`) is the only way
any module should touch `Storage`. `uploadImage()` decodes the file with
Intervention Image, downscales it if it's wider than `$maxWidth`, re-encodes
it to WebP, and stores it — so a 12MB phone photo becomes a small, uniform
`.webp` regardless of what a client uploaded. `delete()` is a safe no-op on
`null`, so callers don't need to guard every "replace this image" call.

### UUIDs

Primary keys stay auto-increment integers internally (cheap joins/indexes).
Any model that's addressed from the API/URL — not an internal pivot/lookup
table — adds a `use HasUuid;` plus a `uuid` column in its migration, which
makes route-model-binding resolve by UUID automatically and keeps sequential
IDs out of every response and URL.

### Security defaults already in place

- Every `/api/*` route is throttled (`api` rate limiter: 60 req/min, keyed
  by user ID or IP) — apply the tighter `auth` limiter (5 req/min, keyed by
  IP + submitted email/phone) explicitly to login/password-reset routes.
- CORS (`config/cors.php`) allow-lists only known frontend origins
  (`FRONTEND_URL`, plus `CORS_ALLOWED_ORIGINS` for extra comma-separated
  domains) rather than `*`.
- The app's DB user (`salon_app`) is scoped to just its own two databases —
  the app never connects as `root`.
- Sanctum issues Bearer tokens (matching the frontend's
  `Authorization: Bearer <token>` pattern in `src/services/api/client.js`),
  not cookie-based SPA sessions — so there's no CSRF-cookie dance to wire up.

## What's built so far

### Module 1 — Setup & Foundation

- Laravel 12.65 on PHP 8.3, MySQL 8+ (`salon_management`), Sanctum installed
- Global JSON response envelope + global exception handling
- API versioning (`/api/v1/...`)
- CORS, rate limiting, storage linking
- Repository pattern base class (search/filter/sort/paginate built in)
- Image upload service (compress + convert to WebP)
- UUID trait for public-facing resource identifiers
- Full folder architecture scaffolded, ready for the next module

### Module 2 — Authentication

Login, logout, token refresh, forgot/reset password, change password, and
self-service profile — all Sanctum Bearer tokens, no cookies/CSRF.

| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| POST | `/auth/login` | — | `{email, password, remember?}` → `{user, token, expires_at}`. `throttle:auth` (5/min). |
| POST | `/auth/forgot-password` | — | Always responds 200, even for an unknown email (see below). `throttle:auth`. |
| POST | `/auth/reset-password` | — | `{token, email, password, password_confirmation}`. `throttle:auth`. |
| POST | `/auth/logout` | ✔ | Revokes only the current request's token. |
| POST | `/auth/refresh` | ✔ | Revokes the current token, issues a new one with renewed expiry. |
| GET | `/auth/me` | ✔ | The authenticated user. |
| GET | `/profile` | ✔ | Same payload as `/auth/me`. |
| PATCH | `/profile` | ✔ | `{name, email}` — email uniqueness ignores the current user. |
| POST | `/profile/change-password` | ✔ | `{current_password, password, password_confirmation}`. |

**Token lifetime & "remember me".** A normal login issues a token valid for
8 hours; `remember: true` issues one valid for 30 days. Sanctum has no
refresh-token concept, so `/auth/refresh` revokes-and-reissues, giving a
sliding session. Which duration to renew for is read back from the token's
**name** (`admin-panel-session` vs `admin-panel-remember`) — *not* an
ability, because every token carries the `*` wildcard and Sanctum's `can()`
treats `*` as satisfying any ability check, so a `remember` ability would
never actually distinguish anything.

**Token revocation rules.** Logout kills just the current token. Changing a
password kills every *other* token (you stay signed in where you are).
Resetting a password kills *all* tokens, including the current one — a reset
means the account may have been compromised.

**No user enumeration.** `/auth/forgot-password` deliberately has no
`exists:users,email` rule and ignores the broker's status, so an unknown
email and a real one produce byte-identical responses. Don't "improve" this
by validating existence.

**Password reset links.** This is an API-only app with no Blade
`password.reset` route, so `AppServiceProvider::configurePasswordResetUrl()`
points Laravel's `ResetPassword` notification at the admin panel instead:
`{ADMIN_FRONTEND_URL}/reset-password?token=…&email=…`. In local dev
`MAIL_MAILER=log`, so the link lands in `storage/logs/laravel.log` rather
than an inbox. Laravel's broker also throttles resends to one per 60s per
user.

**Password rules** (`ResetPasswordRequest` / `ChangePasswordRequest`):
min 8 chars, mixed case, at least one number — mirrored client-side by the
admin panel's Zod schemas so the user gets the same verdict without a
round-trip.

**Seeding a first admin.** `AdminUserSeeder` (deliberately *not* using
`WithoutModelEvents`, which would suppress the `HasUuid` boot hook and
insert a user with a null `uuid`):

```bash
D:\dev-tools\php83\php.exe artisan db:seed --class=AdminUserSeeder
```

Defaults to `admin@trendingnailbar.com` / `TestPass123`, overridable with
`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME`.

### Module 3 — Domain schema & Dashboard

The core salon data model, plus read-only aggregation endpoints powering the
admin dashboard.

**Tables.** `customers`, `staff`, `services`, `bookings`, `activity_logs` —
all with `uuid` public identifiers and soft deletes (except `activity_logs`,
which is append-only).

**How revenue works.** A `booking` snapshots its own `price` at booking time
rather than joining to `services.price`. Revenue is
`SUM(bookings.price) WHERE status = 'completed'`, so raising a service's
catalogue price never rewrites last quarter's numbers. `BookingStatus` is a
backed enum with exactly three cases — `pending`, `completed`, `cancelled` —
which is why the dashboard's three status counts always sum to the total.
*(Widened to five cases in Module 8 — `approved`/`rejected` added between
`pending` and `completed` — the revenue formula and "completed" trigger
below are unaffected.)*

**Endpoints** (all `auth:sanctum`, all read-only):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/dashboard/stats` | The 9 headline figures. One grouped query over bookings, not nine separate counts. |
| GET | `/dashboard/revenue?months=12` | Revenue + booking count per calendar month, oldest first. Months with no bookings are emitted as zeroes so the chart has no gaps. Clamped to 24. |
| GET | `/dashboard/recent-customers?limit=5` | Includes `bookings_count` and `total_spent`. |
| GET | `/dashboard/recent-bookings?limit=5` | Eager-loads customer/staff/service. |
| GET | `/dashboard/activities?limit=8` | Activity feed. |
| GET | `/dashboard/calendar?year=&month=` | Bookings grouped by `Y-m-d`; defaults to the current month. |

Split into one endpoint per panel (rather than one fat payload) so the
frontend caches and refetches each section independently.

`DashboardRepository` is deliberately its own repository rather than methods
spread across per-model repositories: these are cross-entity reporting
queries belonging to the dashboard use-case, not to any one model's data
access.

**Demo data.**

```bash
D:\dev-tools\php83\php.exe artisan db:seed --class=DemoDataSeeder
```

Generates 12 months of plausible history (~60 customers, 6 staff, 12
services, ~300 bookings with a gentle upward revenue trend). It **truncates**
those tables first, so it's safe to re-run and won't stack duplicates. Like
`AdminUserSeeder` it avoids `WithoutModelEvents`, since `HasUuid` and
`Booking`'s reference generator both hang off `creating` events.

Not built yet at this point: write endpoints for these entities. Services
got its write endpoints in Module 4 below; bookings/customers/staff are
still read-only via the dashboard.

### Module 4 — Services Management

Full CRUD for the service catalogue: create/edit/delete/restore, featured
flag, draft/published/archived status, image upload, SEO fields, slug,
discount pricing, search/filter/pagination, bulk delete, bulk status.

**Endpoints** (all `auth:sanctum`): `GET /services` (paginated, `?search=`,
`?filter[status|category|is_featured]=`, `?sort_by=`), `GET
/services/categories`, `GET /services/trashed`, `POST /services`, `GET|PUT
/services/{uuid}`, `DELETE /services/{uuid}` (soft), `POST
/services/{uuid}/restore`, `POST /services/bulk-delete`, `POST
/services/bulk-status`.

**Two things worth knowing if you touch this module:**
- **Update uses method-spoofing for image uploads.** PHP never populates
  `$_FILES` on a real PUT/PATCH body — only POST. The route is `PUT`, but a
  client sending a new image must POST with a `_method=PUT` field instead of
  issuing a literal PUT. See `ServiceController`'s docblock.
- **Empty-string vs. omitted matters for nullable fields.** A multipart form
  has no way to send a literal `null` — clearing `discount_price` arrives as
  `""`. Both `StoreServiceRequest`/`UpdateServiceRequest` normalize that to
  `null` in `prepareForValidation()`; without it, `""` fails the `numeric`
  rule outright instead of being treated as "not provided."

**Fixed as part of this module (affects every repository, not just
Services):** `BaseRepository::create()` didn't `fresh()` the model after
insert, so any column relying on a SQL `DEFAULT` rather than an explicit
value (e.g. a boolean flag omitted from a create request) came back `null`
in the response instead of the column's real default. Now fixed at the base
class.

**Also added:** `ActivityLogService` (+ repository) — a small reusable
logger any future write-module can inject to record to `activity_logs`,
which is what feeds the dashboard's Recent Activity panel. Services already
logs create/update/delete/restore/bulk actions through it.

Not built yet at this point: staff, customers, bookings, appointments,
gallery, blog CRUD. Staff got its CRUD in Module 6 below.

### Module 5 — Categories

Full CRUD for `categories`: create/edit/delete, image upload, slug,
draft/published/archived status, search, pagination, bulk delete. Same
shape as Module 4 (Services) — `CategoryService`, `CategoryRepository`,
method-spoofed `PUT` for image swaps, `prepareForValidation()` normalizing
`""` → `null` for the optional slug. No restore/bulk-status — only what was
asked for this entity. **Not yet linked to Services** — `services.category`
is still a free-text string, not a foreign key into this table. Left that
way deliberately (wasn't asked for); flagging it here since it's the kind of
inconsistency worth fixing once both modules' shapes are settled.

### Products and stock

Things sold over the counter next to services and deals (a nail stone at 50 rupees,
sold ten at a time). A product belongs to **one branch** (`products.branch_id`) with
its own price and stock; the Super Admin adds it for any branch (`branch_uuid`), a
Branch Admin for their own, and another branch's product is a 404.

| Method | Path | Notes |
|---|---|---|
| GET/POST | `/products` | Admin: list (`filter[stock]=low\|out`, `filter[is_active]`, `search`) / add (opening `stock_quantity`). |
| GET/PUT/DELETE | `/products/{uuid}` | Edit never touches the stock level or the branch. Delete is soft: bills and history stay. |
| POST | `/products/{uuid}/stock` | `{type: restock\|adjustment, change: ±n, note}` — the only manual stock change. |
| GET | `/products/{uuid}/movements` | The stock ledger, newest first (who, when, which bill). |
| GET | `/pos/products` | The till: this branch's active products with what is left. |

- **Stock** only moves through `ProductStockService`: one conditional `UPDATE` (never a
  locking read — MariaDB answers those with error 1020) plus a `product_stock_movements`
  row. Never below zero, except an offline sale the client already took away, which is
  recorded and flagged (`invoices.review_reason`).
- **Selling:** `POST /pos/checkout` accepts `products: [{uuid, quantity, unit_price}]`
  next to (or instead of) `service_uuids`. `unit_price` is the price the till showed:
  a change since is refused online and kept-and-flagged offline. Invoice lines carry
  `product_id` and `quantity`.
- **Coupons** discount the services on a bill, never its products.
- **Voiding** a bill returns its units once (computed from the ledger, so repeating it
  gives nothing back twice). A bill that sold products is voided, not deleted, and its
  product lines are read-only in the admin invoice edit.
- `branch:purge`, `salon:fresh-start` and `data:clear-test` all know about products
  (the last one puts the tryout's sold units back on the shelf).

### Module 6 — Staff Management

CRUD for `staff` (photo, designation, experience, salary, specialization,
working hours, status) plus two owned sub-resources: `staff_attendances`
(mark/list daily attendance) and `staff_leaves` (request + approve/reject,
with one side effect worth knowing about below). Search, filter, pagination
— no bulk actions or restore for this entity, matching what was asked.

**Schema notes:**
- `staff.title` was renamed to `designation` — same column, same seeded
  values ("Senior Stylist", …), just matching the terminology this module
  was specified with.
- `staff.is_active` (boolean) was replaced by a `status` enum (`active` /
  `inactive` / `on_leave`) — same reasoning as Services' status enum in
  Module 4.
- `staff_attendances` has a unique `(staff_id, date)` constraint; marking
  the same day twice **updates** that record rather than erroring
  (`StaffAttendanceRepository::markAttendance()` uses `updateOrCreate`).

**Approving a leave request has a side effect.** If the approved leave's
date range covers today, `StaffLeaveService::updateStatus()` also flips that
staff member's `status` to `on_leave` — a one-time write at approval time,
*not* a value derived live on every read. There is no scheduled job to flip
it back to `active` once the leave period ends (no scheduler infrastructure
exists yet) — do that manually via the staff edit form until one does. If
you build a scheduler for anything else later, this is a natural candidate
to wire into it.

Not built yet: customers, bookings, appointments, gallery, blog CRUD, or
roles/permissions — `User` has no role column, so every authenticated user
has full access. Those are separate modules.

### Module 7 — Customer Management

CRUD for `customers` (name, phone, email, notes, membership tier), plus
reward points, review moderation, and CSV export. Appointment history and
invoices are *not* separate resources here — they're views onto the
bookings a customer owns, served by Module 8's endpoints below.

**Schema.** `customers` gained `membership_tier` (`MembershipTier` enum:
`none`/`bronze`/`silver`/`gold`, default `none`) and `reward_points`
(unsigned int, default 0). A new `reviews` table: `customer_id` (cascade
delete), `booking_id` (nullable, `nullOnDelete` — a review survives its
booking being removed), `rating` (tinyint), `comment` (nullable text),
`status` (`ReviewStatus` enum: `pending`/`approved`/`rejected`).

**Endpoints** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/customers` | Paginated, `?search=`, `?filter[membership_tier]=`, `?sort_by=`. Every row includes `bookings_count` and `total_spent` (completed bookings only) via `withCount`/`withSum` — not N+1'd per row. |
| GET | `/customers/export` | Streamed CSV (`response()->streamDownload()`), not written to disk first. Same filters as the list endpoint apply. |
| POST | `/customers` | |
| GET / PUT | `/customers/{uuid}` | |
| DELETE | `/customers/{uuid}` | Soft delete. |
| POST | `/customers/{uuid}/reward-points` | `{delta, reason}` — `delta` can be negative (redemption). Rejects with 422 if it would take the balance below zero. Logged to `activity_logs` with the reason and direction ("12 points added to/deducted from"). |
| GET | `/customers/{uuid}/reviews` | |
| GET | `/customers/{uuid}/appointments` | Defined on `AppointmentController` (Module 8) but nested here since it's the customer detail view's data source. |
| PATCH | `/reviews/{uuid}/status` | Approve/reject. Not nested under `/customers/{customer}` — same reasoning as `leaves.update-status` in Module 6: the review's own uuid is enough. |
| DELETE | `/reviews/{uuid}` | |

**Reward points are adjusted, never set directly.** `POST
.../reward-points` takes a signed `delta` + a required `reason`, not a raw
new balance — so every change has an audit trail explaining *why*, and the
negative-balance guard has one enforcement point instead of needing to be
re-checked wherever `reward_points` might otherwise be written directly.

**Bug fixed as part of this module:** `DashboardRepository::stats()` still
queried `staff.is_active`, a column Module 6 removed when it replaced that
boolean with a `status` enum — `/dashboard/stats` was throwing a 500
(`Unknown column 'is_active'`) the whole time Module 6 was "done." Found
while smoke-testing this module's dashboard activity feed, fixed to filter
on `status = StaffStatus::Active->value`. Confirmed via `grep -rn
"is_active" app/` that no other stale reference survived the Module 6
rename.

Not built yet at this point: bookings/appointments write endpoints
(read-only via the dashboard). Those are Module 8, immediately below.

### Module 8 — Appointment Module

Write endpoints for `bookings` — the full lifecycle from booking through
payment — plus a calendar view. This is what turns Module 3's read-only
dashboard bookings into an actual scheduling tool.

**Booking lifecycle.** `BookingStatus` widened from 3 cases to 5:
`pending → approved → completed`, with `rejected`/`cancelled` as terminal
off-ramps. Widening an existing enum column isn't something Laravel's
schema builder supports directly, so the migration uses a raw `ALTER TABLE
... MODIFY status ENUM(...)` statement.

**Invoice & payment are columns on `bookings`, not their own table** —
`payment_status` (`PaymentStatus` enum: `unpaid`/`paid`/`refunded`),
`payment_method`, `paid_at`, `invoice_number` (unique), `reminder_sent_at`.
Same reasoning Module 3 used for `booking.price`: one booking = one
invoice, and a join table for a 1:1 relationship buys nothing. An
`invoice_number` is minted the first time a booking is either completed or
paid, whichever happens first (`AppointmentService::generateInvoiceNumber()`),
and is then stable — completing an already-invoiced booking, or paying for
one, doesn't mint a second number.

**Reward points are earned automatically on completion** — not something
the spec asked for explicitly, but a natural consequence of Module 7
adding a `reward_points` balance at all. Rate is 1 point per 10 currency
units of the booking's `price`
(`AppointmentService::POINTS_PER_CURRENCY_UNIT`), awarded once, guarded by
a `$wasAlreadyCompleted` check so re-completing an already-completed
booking (e.g. a duplicate click) can't double-pay.

**Reminders** go through `AppointmentReminderNotification`
(`Notification::route('mail', ...)`), same `MAIL_MAILER=log` local setup as
password reset — no SMS/push gateway wired up. Throws a `RuntimeException`
(→ 422) if the customer has no email on file, rather than silently no-oping.

**Endpoints** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/appointments` | Paginated, `?search=`, `?filter[status\|payment_status\|staff_id\|customer_id\|service_id]=`, `?sort_by=`. Eager-loads customer/staff/service — never N+1'd. |
| GET | `/appointments/calendar` | `?year=&month=` (defaults to current month). Bookings grouped by `Y-m-d`, same shape as Module 3's dashboard calendar. |
| POST | `/appointments` | `{customer_uuid, service_uuid, staff_uuid?, scheduled_at, notes?}`. Snapshots the service's current price onto the booking. |
| GET / PUT | `/appointments/{uuid}` | |
| POST | `/appointments/{uuid}/approve` | |
| POST | `/appointments/{uuid}/reject` | `{reason?}` |
| POST | `/appointments/{uuid}/cancel` | `{reason?}` |
| POST | `/appointments/{uuid}/complete` | Mints an invoice number if unset; awards reward points once. |
| POST | `/appointments/{uuid}/assign-staff` | `{staff_uuid?}` — `null` unassigns. |
| POST | `/appointments/{uuid}/payment` | `{payment_status, payment_method?}`. Sets `paid_at` and mints an invoice number (if unset) when marking `paid`. |
| POST | `/appointments/{uuid}/send-reminder` | |

**Bug fixed as part of this module:** `BookingRepository`'s
`$searchable = ['reference']` meant `?search=` only matched the booking's
own reference code — searching by customer name (the natural way a
receptionist would look for "John's appointment") silently returned zero
results, despite "Search" being an explicit requirement. Fixed by
overriding `applySearch()` to also match the related customer's
name/phone and the service's name via `orWhereHas()`, rather than adding
those columns to `$searchable` (which only works for columns on
`bookings` itself, not related tables).

Not built yet: gallery, blog CRUD, or roles/permissions. Customers and
appointments are now both fully read/write — the dashboard (Module 3) and
these two modules read/write the same underlying tables.

### Module 9 — Gallery

CRUD for `galleries` (single-photo upload, edit, delete/restore) plus a
dedicated bulk-upload endpoint for adding many photos in one request.

**Schema.** `galleries`: `title`, `description` (nullable), `category`
(free-text — same reasoning as `services.category`: this table was
purpose-built for the Services catalogue in Module 5, so a gallery's own
taxonomy, e.g. "Before/After" or "Salon Interior", isn't a subset of
service categories and doesn't belong linked to that table), `image_path`
(required — unlike Services, a gallery item without a photo isn't
meaningful), `is_featured`, `status` (`GalleryStatus`: `draft` /
`published` / `archived`), soft deletes.

**Endpoints** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/gallery` | Paginated, `?search=` (title/category), `?filter[status\|category\|is_featured]=`, `?sort_by=`. |
| GET | `/gallery/categories` | Distinct categories in use, for the filter dropdown — same pattern as `/services/categories`. |
| GET | `/gallery/trashed` | |
| POST | `/gallery` | `{title, description?, category, is_featured?, status, image}` — `image` required. |
| POST | `/gallery/bulk-upload` | `{images[], category, status, is_featured?}` — see below. |
| GET / PUT | `/gallery/{uuid}` | Update's `image` is optional (keeps the existing one if omitted); same POST-with-`_method=PUT` spoofing as Services when replacing it. |
| DELETE | `/gallery/{uuid}` | Soft delete. |
| POST | `/gallery/{uuid}/restore` | |

**Bulk upload doesn't collect a title per file.** An admin dropping in 15
photos at once shouldn't have to type 15 titles first — `category`,
`status`, and `is_featured` are shared across the whole batch, and each
item's title is derived from its own filename
(`GalleryService::titleFromFilename()`: strip the extension, `-`/`_` →
spaces, Title Case). Individual items can be renamed afterwards through
the regular single-item update endpoint. Capped at 20 files per request
(`BulkUploadGalleryRequest`).

### Module 10 — Testimonials

CRUD for `testimonials` — client quotes for the salon's marketing site,
each tied to an existing customer, with their own moderation status
independent of Module 7's booking-linked Reviews.

**Schema.** `testimonials`: `customer_id` (FK, cascade delete), `content`
(text), `image_path` (nullable — a dedicated photo for the testimonial
itself; customers have no photo column of their own in this app, only
staff do, so this isn't duplicating anything), `rating` (1–5), `is_featured`,
`status` (`TestimonialStatus`: `pending` / `approved` / `rejected`), soft
deletes (no restore endpoint exposed, same as Categories in Module 5 —
wasn't asked for, but the row is recoverable at the DB level if ever
needed).

**How this differs from Module 7's Reviews:** Reviews are booking-linked,
listed only nested under a customer (`/customers/{customer}/reviews`), and
feed an internal moderation queue. Testimonials are a first-class,
independently searchable/paginated list of curated marketing quotes — no
`booking_id`, and each one is manageable on its own top-level page.

**Endpoints** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/testimonials` | Paginated, `?search=` (content, or the linked customer's name/phone — see below), `?filter[status\|is_featured\|rating]=`, `?sort_by=`. Eager-loads the customer. |
| POST | `/testimonials` | `{customer_uuid, content, rating, is_featured?, status, image?}`. |
| GET / PUT | `/testimonials/{uuid}` | Same optional-image-replace + `_method=PUT` spoofing as Gallery/Services. |
| PATCH | `/testimonials/{uuid}/status` | `{status}` — `approved` or `rejected` only (mirrors `UpdateReviewStatusRequest`; a testimonial doesn't get manually reset back to `pending`). |
| DELETE | `/testimonials/{uuid}` | |

**`TestimonialRepository::applySearch()` was written to match the related
customer's name/phone from the start** — not just the `content` column —
because Module 8's `BookingRepository` shipped with exactly that gap
(searchable only by its own `reference` column) and needed a follow-up fix
once real testing showed searching by customer name returned nothing. Same
class of repository, same fix, applied up front this time instead of
after the fact.

### Module 11 — Content & Marketing Management

Three brand-new entities (Pricing Plans, Offers, Coupons) plus two additive
extensions to already-shipped modules (Testimonials gained scheduling/
publishing controls; Reviews gained a standalone moderation surface). The
extensions are deliberately *additive* — new columns, new endpoints — not
redesigns; see each subsection for exactly what changed.

This module also introduces, for the first time in the project:
**Policies** (`app/Policies/`, one per new entity — `PricingPlanPolicy`,
`OfferPolicy`, `CouponPolicy`), wired via `$this->authorize()` in each
controller (the base `Controller` now pulls in Laravel's
`AuthorizesRequests` trait). Every ability currently returns `true`
unconditionally — there's still no roles/permissions system (see Module 6's
note) — so these are the correct extension point for when one lands, not a
functional access boundary today; `auth:sanctum` middleware is what
actually keeps unauthenticated requests out, and is what the "guest cannot
access X" tests below actually exercise. It also introduces real **Model
Factories** (`database/factories/`) for the first time — used both by the
new `ContentMarketingSeeder` and by the automated test suite (see
"Testing" below); `Customer`, `Service`, `Testimonial`, and `Review` gained
`HasFactory` too, since none had a factory before.

#### 1. Pricing Plans

Full CRUD for `pricing_plans`, plus reorder, duplicate, and bulk actions —
no image field (not in the spec), so create/update are plain JSON, not
multipart.

**Schema.** `name`, `slug` (unique), `short_description`, `description`
(HTML, from the frontend's rich text editor), `price`, `billing_period`
(`BillingPeriod` enum: `monthly`/`quarterly`/`yearly`/`one_time`),
`currency` (free string, default `AED`), `features` (JSON array of
strings), `is_popular`, `badge_text`, `cta_text`, `cta_url`,
`display_order`, `status` (`PricingPlanStatus`: `draft`/`published`/
`archived`), `is_featured`, `seo_title`, `seo_description`, soft deletes.

**Endpoints** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/pricing-plans` | Paginated, `?search=` (name/slug), `?filter[status\|billing_period\|is_featured\|is_popular]=`. Default sort is `display_order` ascending, not `created_at` — plans render in a curated order on the public pricing page, not creation order. |
| GET | `/pricing-plans/trashed` | |
| POST | `/pricing-plans` | `features` validated as an array of strings. |
| GET / PUT | `/pricing-plans/{uuid}` | |
| DELETE | `/pricing-plans/{uuid}` | Soft delete. |
| POST | `/pricing-plans/{uuid}/restore` | |
| POST | `/pricing-plans/{uuid}/duplicate` | Copies everything; forces `status=draft`, `is_popular=false`, `is_featured=false` on the copy — a duplicate is a starting point to tweak, not a second live "Most Popular" plan. |
| POST | `/pricing-plans/reorder` | `{uuids}` — sets `display_order` to each uuid's index in the array. |
| POST | `/pricing-plans/bulk-delete` | `{uuids}` |
| POST | `/pricing-plans/bulk-status` | `{uuids, status}` |

#### 2. Offers

Full CRUD for `offers`, plus activate/deactivate, duplicate, and a
computed availability. Banner + thumbnail images mean create/update are
multipart, same `_method=PUT` spoofing trick as Services/Gallery.

**Schema.** `name`, `slug`, `description`, `discount_type` (shared
`DiscountType` enum — see below), `discount_value`, `starts_at`/`ends_at`
(datetime), `banner_image_path`, `thumbnail_path`, `coupon_code`
(free-text, optional — see "Offers vs. Coupons" below), `usage_limit`,
`usage_count`, `min_order_value`, `status` (`OfferStatus`:
`active`/`inactive` — the admin's manual on/off switch), `is_featured`,
`display_order`, `cta_text`, `cta_url`, soft deletes. Many-to-many with
`services` via `offer_service` (empty = applies to all services).

**"Automatically determine: Upcoming/Active/Expired" is a computed
value, never stored.** `Offer::availability()` folds `status` and the two
dates into one of four values — `inactive` (status manually off,
regardless of dates), `upcoming` (before `starts_at`), `active` (inside
the window and `status=active`), `expired` (after `ends_at`). This is the
one badge the admin UI actually shows; the raw `status`/dates stay
separately editable underneath it. "Schedule Offer" from the spec is
satisfied by this — set a future `starts_at` and it reads `upcoming` until
that date arrives — rather than a separate cron/queue mechanism, since no
scheduler infrastructure exists yet (same gap noted in Module 6).

**Offers vs. Coupons — two different things, both named similarly.**
`offers.coupon_code` is just a free-text label attached to a promotion
("show `SUMMER25` on the banner"); it has no validation, usage tracking,
or redemption logic of its own. Module 3 below (Coupons) is the real,
independently redeemable code system. They're deliberately separate
tables, matching how the spec itself splits them into two numbered
sections rather than one.

**Endpoints** (all `auth:sanctum`, no bulk actions — not in the spec for
this entity):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/offers` | Paginated, `?search=` (name/slug/coupon_code), `?filter[status\|discount_type\|is_featured]=`. Eager-loads `services`. |
| GET | `/offers/trashed` | |
| POST | `/offers` | Multipart. `discount_value` capped at 100 when `discount_type=percentage`. `service_uuids[]` optional. |
| GET / PUT | `/offers/{uuid}` | Both images independently optional-replace. |
| DELETE | `/offers/{uuid}` | Soft delete. |
| POST | `/offers/{uuid}/restore` | |
| POST | `/offers/{uuid}/duplicate` | Forces `status=inactive`, resets `usage_count=0` on the copy. |
| POST | `/offers/{uuid}/activate` \| `/deactivate` | |

**Bug fixed during this module:** `display_order` is `NOT NULL DEFAULT 0`
— but MySQL's column default only applies when a column is *omitted* from
an `INSERT`, not when an explicit `NULL` is given, which is exactly what
an empty "Display Order" field becomes after Laravel's
`ConvertEmptyStringsToNull` middleware runs. `PricingPlanService::create()`
already guarded against this (`$data['display_order'] ??= ...`);
`OfferService` didn't, and creating an offer with the field left blank
threw a 500 (`Column 'display_order' cannot be null`). Caught by the E2E
browser test, fixed by adding the same `??= 0` coalesce to both
`create()` and `update()`.

#### 3. Coupons

A complete, independently redeemable coupon system — `coupons`,
`coupon_service` (applicable-services pivot, same convention as
`offer_service`), and `coupon_redemptions` (an append-only usage log, not
just a counter — needed because "Per Customer Limit" requires answering
*which* customer used a code, not just how many times total).

**Schema.** `code` (unique, always stored upper-cased), `discount_type`
(shared `DiscountType` enum), `discount_value`, `min_amount`,
`max_discount` (caps a percentage payout), `starts_at`/`expires_at`
(both nullable — a coupon with no dates never expires), `usage_limit`,
`usage_count`, `per_customer_limit`, `status` (`CouponStatus`:
`active`/`inactive`), soft deletes.

**`DiscountType` is shared between Offer and Coupon** — the one deliberate
exception to this codebase's usual one-enum-per-entity convention (see
e.g. `GalleryStatus` vs. `CategoryStatus`, same shape, kept separate).
Here it's genuinely the same concept referenced from two places, not two
domains that happen to look alike.

**Validation logic lives in `CouponService`, not the controller — and
`validate()` and `redeem()` are deliberately two different methods.**
`validate()` is a pure dry-run: checks exists → `status=active` → within
`starts_at`/`expires_at` → `usage_count < usage_limit` → `order_amount >=
min_amount` (if both given) → per-customer count `< per_customer_limit`
(if a customer + limit are given) → computes the discount (percentage or
fixed, capped by `max_discount`). It records nothing. `redeem()` calls
`validate()` first and, only if still valid, wraps
`CouponRepository::recordRedemption()` in a transaction (increments
`usage_count`, inserts a `coupon_redemptions` row). Both endpoints return
`200` either way — "valid: false, reason: …" is a successful answer to
"is this code usable", not an HTTP error.

**Endpoints** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/coupons` | Paginated, `?search=` (code), `?filter[status\|discount_type]=`. |
| GET | `/coupons/trashed` | |
| POST | `/coupons` | Plain JSON (no image field on this entity). `code` normalized to uppercase. |
| GET / PUT | `/coupons/{uuid}` | |
| DELETE | `/coupons/{uuid}` | Soft delete. |
| POST | `/coupons/{uuid}/restore` | |
| POST | `/coupons/validate` | `{code, customer_uuid?, order_amount?}` → `{valid, reason, discount_amount, coupon}`. No side effects. |
| POST | `/coupons/redeem` | Same shape; records usage if valid. |

#### 4. Testimonials — extended (Module 10, not rebuilt)

Added: `position` (nullable string — "Regular Client", "CEO, Acme Co."),
`display_order`, `is_published` (boolean). `is_published` is deliberately
**separate from `status`** (`pending`/`approved`/`rejected`, unchanged) —
a testimonial's moderation state and its live-site visibility are two
different questions; `TestimonialService::publish()` throws (→ 422)
if the testimonial isn't `approved` yet, so publishing still requires
going through moderation first.

New endpoints: `GET /testimonials/trashed`, `POST
/testimonials/{uuid}/restore` (soft deletes already existed from Module
10; only the restore endpoint was missing), `POST
/testimonials/{uuid}/publish` \| `/unpublish`, `POST
/testimonials/reorder` (identical shape/semantics to the Pricing Plans
one).

#### 5. Reviews — extended (Module 7, not rebuilt)

Reviews previously only existed nested under a customer
(`/customers/{customer}/reviews`, still unchanged, still used by
`CustomerDetailDrawer`). This adds a standalone, filterable, top-level
surface plus three capabilities the table genuinely didn't support before:

- **Soft deletes** — the `reviews` table had none; `deleteByUuid()` was
  quietly doing a hard delete. Restore wasn't just unbuilt, it was
  impossible. Now `SoftDeletes` + a `deleted_at` column.
- **`admin_reply`** (text) + `replied_at` (datetime) — new columns.
- **A fourth `ReviewStatus` case, `hidden`** — additive; `status` is a
  plain `VARCHAR`, not a real MySQL `ENUM`, so this needed zero migration,
  just a new enum case.

**Endpoints** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/reviews` | Paginated. `?filter[rating\|status]=` (direct columns), `?filter[service]=<service-uuid>` (via `whereHas('booking', …)` — a relation filter `BaseRepository::applyFilters()` can't express, so `ReviewRepository` overrides it), `?date_from=`/`?date_to=` (top-level params, not under `filter[]`, matching how `?search=` sits outside it too). Eager-loads customer + booking→service. |
| GET | `/reviews/trashed` | |
| PATCH | `/reviews/{uuid}/status` | Unchanged — still `approved`/`rejected` only. |
| POST | `/reviews/{uuid}/hide` | Sets `status=hidden`. A dedicated verb rather than widening the status-update endpoint's allowed values, matching how Approve/Reject/Hide are presented as peer actions in the spec. |
| POST | `/reviews/{uuid}/reply` | `{admin_reply}` → sets `admin_reply` + `replied_at`. |
| DELETE | `/reviews/{uuid}` | Now genuinely soft. |
| POST | `/reviews/{uuid}/restore` | |

### Testing

The first automated backend test suite in this project — `tests/Feature/`
now has `PricingPlanTest`, `OfferTest`, and `CouponTest` (36 tests, 114
assertions, all passing), covering CRUD, validation, authentication
(`auth:sanctum` — the real access boundary today, see the Policies note
above), image uploads, filters, pagination, and — the two pieces of
business logic this module actually needed proving — coupon expiration/
usage-limit/per-customer-limit enforcement and offer availability
computation.

> **Superseded:** the suite now runs on SQLite again. The MySQL-only
> migration statements were made driver-aware, so use
> `DB_CONNECTION=sqlite DB_DATABASE=":memory:" php artisan test` (see
> "Tests" at the top of this file). MySQL still works if you point
> `DB_*` at `salon_management_test`.

### Demo data

```bash
D:\dev-tools\php83\php.exe artisan db:seed --class=ContentMarketingSeeder
```

Truncates and reseeds `pricing_plans`, `offers`, `coupons`,
`testimonials`, and `reviews` (safe to re-run). Uses the new model
factories rather than raw inserts, unlike `DemoDataSeeder` — reuses
existing seeded customers/services/bookings rather than creating new
ones, so re-running it doesn't inflate those tables' counts.

### Module 12 — Website Content Management

Blog CMS, Blog Categories, Blog Tags, FAQ Management, Gallery (extended,
not rebuilt), and a new Media Library — five sub-systems under one
request. New tables: `blog_categories`, `blog_tags` + `blog_post_tag`
pivot, `blog_posts`, `faqs`, `media_folders`, `media`. `galleries` gained
`alt_text`/`caption`/`display_order` (extension, not a rebuild — Module 9
untouched otherwise).

**Non-obvious decisions:**
- `BlogPost::isDue()` is computed, never auto-transitioned — no scheduler
  infrastructure exists in this project, so a `scheduled` post past its
  `publish_date` just shows an "is_due" flag for an admin to act on
  manually, same pattern as `Offer::availability()` in Module 11.
- Gallery's `category` was tightened from free text to a fixed
  `GalleryCategory` enum (Hair/Makeup/Nails/Spa/Facial/Bridal/Salon/Other)
  — non-breaking since the table was empty at the time.
- Media Library uses `FileUploadService::uploadFile()` (preserves original
  format) rather than `uploadImage()` (WebP conversion) — deliberate,
  since a media library's whole point is serving the file an admin
  actually uploaded.
- `StoreBlogPostRequest`/`UpdateBlogPostRequest` accept `featured_image`/
  `og_image` (file upload) **or** `featured_image_path`/`og_image_path`
  (a path already in the Media Library, picked via the frontend's
  `MediaPicker`) — a real upload wins if both are somehow sent.

**Endpoints** (all `auth:sanctum`): `/blog-categories`, `/blog-tags`,
`/blog-posts` (+ `/reorder`), `/faqs` (+ `/reorder`), `/media-folders`,
`/media` (+ multi-upload), `/gallery/reorder` — full CRUD + search/
filter/pagination/soft-delete/restore on each, following the same shape
as every prior module's endpoint tables above.

**Testing:** `tests/Feature/BlogPostTest.php`, `FaqTest.php`,
`MediaTest.php` — 72/72 passing as of this module.

**Demo data:** `D:\dev-tools\php83\php.exe artisan db:seed --class=WebsiteContentSeeder`

### Module 13 — Salon Operations Management

Extends, not rebuilds, Staff/Customer/Appointment (Modules 6–8) with the
booking engine, scheduling, and CRM depth the original build didn't
cover. New tables: `staff_service` (qualification pivot),
`staff_working_hours` (per-weekday start/end/break + `is_available`).
`bookings` gained `ends_at` (auto-calculated, never client-supplied) and
a `no_show` status case (MySQL `ENUM` widened via the same `MODIFY`
pattern as Module 8/10). `customers` gained `profile_image_path`,
`date_of_birth`, `gender`, `address`, `city`, `status` — fields the new
spec's Customer Management section required that the original Module 7
build never had.

**Booking conflict-prevention (`BookingAvailabilityService`)** — every
create/update/reschedule/assign-staff runs `assertBookable()` inside a
`DB::transaction()` that **row-locks the target staff record first**
(`lockForUpdate()` on `staff`, not just the overlap query on `bookings`):
locking only existing conflicting bookings doesn't stop two concurrent
requests from both booking the *same first-ever* slot, since neither sees
a conflict to lock. Locking the staff row serializes every booking
attempt against that staff member instead, closing the race properly.
Checks (in order): service is `published`, staff isn't on approved leave
that date, a `staff_working_hours` row exists and is available for that
weekday, the slot falls fully inside its start/end and outside its break,
and no other non-cancelled/rejected/no-show booking overlaps. Failures
surface as a normal 422 `ValidationException` on the `scheduled_at`
field — not a bespoke exception type — so the existing frontend
field-error plumbing (`applyApiErrors`) picks it up for free.

**Non-obvious decisions:**
- "Approve" and the spec's separate "Confirm" verb were treated as the
  same action — `BookingStatus` keeps its original 5 cases plus
  `no_show` (6 total), not a new `confirmed` state, to avoid a breaking
  semantic change to a lifecycle Module 8 already shipped and the
  frontend already depends on.
- Leave `cancel` is a distinct endpoint from the existing `approve`/
  `reject` status-update one (`UpdateLeaveStatusRequest` still only
  accepts those two values) — cancelling an *approved* leave that covers
  today reverts `staff.status` back to `active`, mirroring how approving
  it flipped the status in the first place.
- `GET /appointments/available-slots` (used by the frontend's Quick
  Booking wizard) reuses the exact same working-hours/break/overlap logic
  as `assertBookable()`, stepped every 15 minutes — one source of truth
  for "is this bookable," not two.
- Reschedule is a separate, narrower endpoint from the general `update()`
  — it only ever changes the time (keeping service/staff/price), so
  drag-and-drop on the calendar doesn't have to round-trip a whole edit
  form.
- Booking-confirmation/cancellation/reschedule now fire through real
  `App\Events\Booking*` → `App\Listeners\Send*Notification` →
  `App\Notifications\Booking*Notification`, mail-only, deliberately
  **not** `ShouldQueue` — `QUEUE_CONNECTION=database` in this project but
  no worker runs in dev, so a queued listener would sit in the `jobs`
  table forever. Matches the pre-existing `AppointmentReminderNotification`
  send pattern.

**Endpoints added** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| PUT | `/staff/{staff}/services` | Replaces the staff member's whole qualification list. |
| GET/PUT | `/staff/{staff}/working-hours` | Full weekly schedule, replace-not-patch semantics. |
| POST | `/leaves/{leave}/cancel` | Distinct from the approve/reject status endpoint. |
| POST | `/appointments/{appointment}/reschedule` | Time-only move, full conflict re-check. |
| POST | `/appointments/{appointment}/no-show` | |
| DELETE | `/appointments/{appointment}` | Was missing entirely before this module. |
| GET | `/appointments/available-slots` | `?staff_uuid=&service_uuid=&date=` → open 15-min slots. |

**Testing:** `tests/Feature/StaffOperationsTest.php`,
`AppointmentBookingTest.php` — 29 new tests covering qualification
assignment, working-hours validation, leave cancel + the on/off-leave
status side effect, booking success, auto end-time calculation, every
conflict-rejection path (unpublished service, double-booking, outside
hours, unscheduled day, break overlap, staff on leave), back-to-back
bookings with no gap, available-slots filtering, reschedule (success +
conflict), no-show freeing its slot, soft-delete, and customer history
scoping. Full suite: **101/101 passing.**

**Demo data:** re-running `DemoDataSeeder` now also gives all 6 seeded
staff Mon–Sat 09:00–18:00 schedules (13:00–14:00 break) and a
designation-based qualification list (e.g. "Nail Artist" → Nails/Beauty
services).

Not built yet: roles/permissions (every Policy in this project, old and
new, is still a no-op-`true` scaffold — there's no user-role model to
check against). Every other domain in the spec is now fully read/write.

### Module 14 — Finance and Reporting

Invoices (full CRUD + PDF + email), Payments (partial/full/refund), Expenses
(CRUD + receipt upload), a Finance dashboard, 9 report types, and CSV/Excel/
PDF export. New tables: `invoices`, `invoice_items`, `payments`, `expenses`.
Two new Composer packages — **`barryvdh/laravel-dompdf`** (invoice + report
PDFs) and **`phpoffice/phpspreadsheet`** (Excel export) — neither existed in
this project before; flagged here since every other dependency decision in
this README has been.

**Deliberately NOT built on top of `bookings.invoice_number`/
`payment_status`/`paid_at`** (Module 8's existing lightweight fields) — the
spec's Invoice needs Subtotal/Discount/Tax/Total/Paid/Remaining and
multi-item breakdowns a single string column can't hold. The two systems
now coexist: `bookings.invoice_number` still mints itself the same way for
quick in-appointment payment recording (untouched), while `invoices` is a
separate, fuller ledger an admin creates explicitly (optionally linked to
a `booking_id`).

**Financial calculations are 100% server-side** (the spec's explicit,
repeated requirement) — `InvoiceService::computeTotals()` derives
subtotal/discount/tax/total from the submitted `items` array and
`discount_amount`/`tax_rate` every time; whatever a client sends for
`subtotal`/`total` directly is silently ignored, never trusted. Discount is
clamped to `[0, subtotal]` so a total can never go negative. Tax is a rate
(%) applied to the post-discount base, not a flat amount, to match how
real invoicing works — the column stores the computed `tax_amount`, not
the rate.

**Invoice numbers** are `INV-{year}-{5-digit sequence}`, minted inside the
same transaction as the insert — `InvoiceRepository::maxSequenceForYear()`
row-locks (`lockForUpdate()`) the matching rows before computing
`max + 1`, so two concurrent creates in the same year can't collide. Same
race-condition discipline as Module 13's staff-row lock for double-booking.

**Payments never overpay an invoice.** `PaymentService::record()` locks the
parent `invoices` row first, re-sums non-refunded payments inside that
lock, and rejects (422 on `amount`) anything that would push the total
above the invoice's `total`. `invoices.paid_amount`/`payment_status`/
`payment_method` are **only ever written by
`InvoiceService::recalculateBalance()`**, called from inside the same
transaction as every payment record/refund — never set directly by a
request. A refund flips that payment's own `status` to `refunded` (no
separate reversing ledger row) and re-syncs the invoice; if every payment
on an invoice ends up refunded, `payment_status` becomes `refunded`
specifically (not `unpaid`), so "never paid" and "paid then refunded" stay
distinguishable.

**"Revenue" reuses Module 3's exact existing definition** (`SUM(bookings.
price) WHERE status = 'completed'`, bucketed by `scheduled_at`) rather than
inventing a second, conflicting one — the Finance dashboard's `/finance/*`
endpoints are additive, `/dashboard/*` from Module 3 is untouched. Payments/
Invoices track a *different*, complementary thing: cash actually collected,
which is exactly why "Outstanding Payments" (recognized revenue not yet
paid) is a meaningful, non-zero card on the dashboard.

**A real bug caught by the test suite, not by reading code:** three report
aggregations (`customers`, `staff-performance`, `service-performance`)
join `bookings` against `customers`/`staff`/`services` — all three of
which now have their *own* `status` column (from Modules 7/13/4
respectively). `->where('status', 'completed')` compiled to ambiguous SQL
the moment the join was added ("Column 'status' in where clause is
ambiguous"); fixed by qualifying every one as `bookings.status`. Worth
remembering for any future report/query that joins two tables that both
happen to have a `status` column.

**Endpoints** (all `auth:sanctum`):

| Method | Endpoint | Notes |
|---|---|---|
| GET/POST | `/invoices`, `/invoices/{uuid}` | Standard CRUD + `/trashed`, `/{uuid}/restore`. |
| POST | `/invoices/{uuid}/send` | Emails the customer a PDF copy (mail-only, same log-driver convention as every other notification in this app). |
| GET | `/invoices/{uuid}/pdf` | Streams the invoice PDF. |
| GET | `/invoices/{uuid}/payments` | This invoice's payment history. |
| GET | `/invoices/export` | CSV, respects the list's current filters. |
| GET/POST | `/payments`, `/payments/{uuid}` | |
| POST | `/payments/{uuid}/refund` | |
| GET/POST | `/expenses`, `/expenses/{uuid}` | + `/trashed`, `/{uuid}/restore`, `/export` (CSV). |
| GET | `/finance/stats` | Today/week/month/total revenue, expenses, profit, outstanding payments. |
| GET | `/finance/{revenue,expense,profit,appointment}-chart` | 12-month (configurable) series for the dashboard charts. |
| GET | `/finance/popular-services`, `/finance/staff-performance` | Ranked bar-chart data. |
| GET | `/reports/{type}` | `type` ∈ revenue, appointments, customers, staff-performance, service-performance, expenses, payments, profit-loss, coupons. Shared filters: `date_from`, `date_to`, `staff_uuid`, `service_uuid`, `customer_uuid`, `payment_method`, `status`. |
| GET | `/reports/{type}/export?format=csv\|xlsx\|pdf` | One generic `ExportService` writes all three formats from the same flattened headers+rows shape. |

**Testing:** `tests/Feature/InvoiceTest.php`, `PaymentTest.php`,
`ExpenseTest.php`, `FinanceReportTest.php` — 45 new tests covering
server-side subtotal/discount/tax computation (including the
"client-sent total is ignored" case), discount clamping, sequential
invoice numbering, partial/full/multi-payment accumulation, overpayment
rejection, refund (full and one-of-many-partial), double-refund
rejection, all 9 reports' aggregation correctness, revenue/profit/
outstanding-payments accuracy, and CSV/Excel/PDF export. Full backend
suite: **146/146 passing.**

**Demo data:** `D:\dev-tools\php83\php.exe artisan db:seed --class=FinanceSeeder`
(run `DemoDataSeeder` first — it needs existing customers/services).
Generates ~25 invoices across paid/partial/unpaid states and ~2 years of
categorized expenses.

Not built yet: roles/permissions (unchanged from every prior module —
still no user-role model). Every domain in the spec is now fully
read/write.
