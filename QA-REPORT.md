# Jasmine — end-to-end QA report

**Date:** 2–3 December 2026
**Scope:** the public websites (the gateway, Jasmine Aesthetic Studio, Jasmine Skin Clinic), the admin panel (both tabs), the POS desktop app (studio till and Skin Clinic counter), and the Laravel API and its database.
**Where it was tested:** a throwaway SQLite database built from the migrations and seeders for each run, and SQLite in memory for the API's own tests. The live database was never used. On the live site, only pages were read and response headers were checked from outside; nothing was signed in to and no record was changed.
**Previous QA:** `docs/QA-REPORT-2026-11-30.md`. This one adds browser end-to-end tests, a sweep of every API route, the features added since (certificates, website gallery, the domain, POS 2.0.1), and performance measurements of the live site.

> **About the names in the request.** The request names a "Jasmine Skin Polar" website and a "Jasmine Skin Treatment" website. The project has two public websites: **Jasmine Aesthetic Studio** (`/aestheticstudio`) and **Jasmine Skin Clinic** (`/skinclinic`), behind a gateway at `/`. Both, and the gateway, were tested. Section D reports them as "Studio website" and "Clinic website".

---

## A. Project overview

| Part | Technology | Size |
|---|---|---|
| API | Laravel 12.75, PHP 8.3 (CLI) / 8.4 (web), Sanctum tokens | 358 API routes, 72 models, 71 migrations |
| Database | MariaDB 11.8 on Hostinger (live); SQLite for tests | Separate `clinic_*` tables for the clinic |
| Websites | React 19, Vite 8, React Router 7, Tailwind 4 | 19 public pages |
| Admin panel | React 19, React Query, Redux | Studio tab (33 pages) and Skin Clinic tab (27 pages) |
| POS | Electron + React (runs in the browser for tests) | Studio till (works offline) and Skin Clinic counter |

**Access control** (enforced by the API on every request):
- `role:` middleware: Super Admin, Branch Admin, POS login (till), clinic staff.
- `ClinicAccess`: the clinic's role × module matrix.
- `ResolveBranchContext`: branch accounts see only their own branch; clinic accounts never see the studio.

**Tests before this QA:**
- API: 617 PHPUnit tests.
- POS: 86 node tests.
- Admin panel: 15 node tests.
- No browser tests in the repository.

**Phase 1 audit findings** (fixed or listed below):
- All three apps build, with no broken imports.
- All 187 Eloquent relations of the 72 models run against the database.
- No secret, `.env` or key file is in git or its history.
- `npm run lint` failed at the repository root (it linted build output).
- Two unused hooks: `src/hooks/useIsHomeRoute.js`, `src/hooks/useMediaQuery.js`. Left in place, since nothing is deleted without permission.
- Known vulnerabilities in npm and Composer packages.

## B. Test execution summary

Final regression, 3 December 2026, on the code that is now live (details in [test-results/SUMMARY.md](test-results/SUMMARY.md)):

| Suite | Total | Passed | Failed | Blocked | Skipped |
|---|---:|---:|---:|---:|---:|
| Websites, browser: 19 pages × 7 sizes, 14 visitor flows | 33 | 33 | 0 | 0 | 0 |
| Admin panel, browser: sign-in, roles, 270 page openings in 7 accounts, uploads | 16 | 16 | 0 | 0 | 0 |
| POS, browser: studio sale to refund, clinic bill to settlement | 8 | 8 | 0 | 0 | 0 |
| API integration: every route × login, role and bad input | 5 | 5 | 0 | 0 | 0 |
| API (PHPUnit, 4,687 assertions) | 626 | 626 | 0 | 0 | 0 |
| POS logic | 86 | 86 | 0 | 0 | 0 |
| Admin panel logic | 15 | 15 | 0 | 0 | 0 |
| Live security checks from outside (read-only) | 6 | 5 | 0 | 1 | 0 |
| **Total** | **795** | **794** | **0** | **1** | **0** |

The blocked check is E1 below. Static checks:
- `eslint`: 0 errors.
- `oxlint`: 0.
- `npm audit`: 0 for the website and the admin panel.
- `composer audit`: none.

New automated tests from this QA:
- `tests/e2e/`: 6 spec files.
- `tests/integration/`: 1 spec file.
- `tests/performance/`: 2 measuring scripts.
- `backend/tests`: `RateLimitTest`, `PosLeastPrivilegeTest`, `ReviewDeleteTest`, and a SQLite case in `DatabaseConflictsTest`.
- The cases are listed in [test-cases/](test-cases/README.md).

## C. Bug report

Severity follows the request's scale. "Verified" means the failing test was seen to fail before the fix and pass after it, and the full suites were run again.

| ID | Module | Severity | Description |
|---|---|---|---|
| BUG-01 | API / websites | **High** | Rate limit too tight for the public website: content disappeared |
| BUG-02 | API (security) | **High** | A till could reach admin areas: reward points, client edits, the diary, the shared password |
| BUG-03 | Dependencies (security) | **High** | Known vulnerabilities, including JavaScript execution from a crafted PDF |
| BUG-04 | API (security) | Medium | Sign-in endpoints answered 500 to a list instead of an email |
| BUG-05 | Clinic website | Medium | False "coming soon" and the page jumping while loading (CLS 0.42) |
| BUG-06 | Studio website | Medium | Previous business's name on the live site |
| BUG-07 | Studio website | Medium | Menu links to home sections landed in the wrong place |
| BUG-08 | Admin panel | Medium | Skin Clinic POS / Billing unusable on a phone |
| BUG-09 | Admin panel | Medium | PDF certificates broken by the pdf.js update (caught before release) |
| BUG-10 | Studio website | Low | Page scrolled sideways on a 375 px phone |
| BUG-11 | Clinic website | Low | Phone menu stayed open after the back button |
| BUG-12 | Admin panel | Low | POS Lock Screen card cut off on a phone |
| BUG-13 | Admin panel | Low | POS app logo drawn 7 % narrower than itself |
| BUG-14 | Admin panel | Low | Account menu button had no name for screen readers |
| BUG-15 | POS | Low | "Coupon is being checked" note stayed after the check finished |
| BUG-16 | API | Low | Deleting a review that does not exist answered "deleted" |
| BUG-17 | API (SQLite only) | Low | A till's first contact could race into a 500 on SQLite |
| BUG-18 | Tooling / POS | Low | `npm run lint` failed; POS hooks wrote refs during render |
| BUG-19 | Both websites | Medium | On phones under 400 px the hero's "Treatments" button and next-slide arrow were off the screen |

### BUG-01 — Rate limit too tight for the public website (High)
- **Module:** API, studio website.
- **Description:** A studio website page makes about ten API calls. The API allowed a visitor 60 calls a minute per IP. Mobile networks in Pakistan put many visitors behind one IP. A few people browsing got errors (429), and the menu, footer and branches vanished from the page. Live runs with the file cache, so the limit applied there: the live answer carries `X-RateLimit-Limit: 60`.
- **Steps to reproduce:** browse five or six studio pages within a minute from one IP.
- **Root cause:**
  - A per-IP limit of 60 a minute.
  - The website asked again for the same settings, footer, SEO and branches on every page.
- **Fix:**
  - API (`AppServiceProvider`): visitors 300 a minute per IP; signed-in accounts 240 a minute each, counted per account. Sign-in (5 a minute) and bookings (6–8 a minute) keep their own limits.
  - Website (`src/services/api/public.js`): identical public reads are reused for a minute.
- **Verification:**
  - The 19-page × 7-size sweep failed with 429s before the fix and passes after it.
  - `RateLimitTest`: browsing allowed, flooding stopped, accounts counted separately.

### BUG-02 — A till could reach admin areas (High, broken access control)
- **Module:** API (security).
- **Description:** The "shared" routes had no role limit. A POS login could, outside the POS app:
  - adjust any client's reward points;
  - create and edit clients;
  - read and change the admin panel's appointment diary;
  - use the admin coupon check;
  - change the profile and password of the shared counter login, locking the other tills out.
- **Steps to reproduce:** sign in with a POS login; `POST /api/v1/customers/{id}/reward-points`, or `POST /api/v1/profile/change-password`.
- **Root cause:** the routes were grouped as shared by every signed-in account.
- **Fix:** these routes are for the Super Admin and Branch Admin (profile also for clinic staff). The till keeps what the POS app calls outside `/pos/*`:
  - client search;
  - the staff list;
  - confirm, cancel and no-show of an appointment.
- **Verification:**
  - `PosLeastPrivilegeTest`: 21 routes refused; the POS's own calls still work; admins keep everything.
  - The API route sweep checks every route with a till's login.
  - The POS end-to-end sales still pass.

### BUG-03 — Known vulnerabilities in dependencies (High)
- **Module:** dependencies (security).
- **Description:**
  - `pdfjs-dist` 5.7: arbitrary JavaScript from a crafted PDF. The admin panel reads uploaded certificate PDFs with it.
  - `axios` < 1.20: prototype pollution and header injection.
  - `react-router` < 7.18.5: XSS and open redirect.
  - `zod`: memory exhaustion.
  - `vite`: development server only.
  - Composer: 33 advisories in 11 packages. The "critical" Laravel one concerns the `token` guard, which this API does not use (it uses Sanctum).
- **Fix:**
  - npm: updates within the existing version ranges, and pdf.js 6.5.
  - Composer: patch and minor updates (Laravel 12.67 → 12.75, Symfony 7.4.x, CommonMark, Flysystem, PhpSpreadsheet 5.12).
  - `platform.php` is pinned to 8.3, the server's CLI version.
- **Verification:**
  - `npm audit`: 0 in the website and the admin panel.
  - `composer audit`: no advisories.
  - All suites pass.
  - The desktop app's remaining advisories are in its installer build tools; see E.

### BUG-04 — Sign-in endpoints answered 500 to a list instead of an email (Medium)
- **Module:** API (security).
- **Description:** `/auth/login`, `/auth/forgot-password` and `/auth/reset-password` answered a server error when the email was sent as a list. Found on the live site with one request.
- **Steps to reproduce:** `POST /auth/login` with `{"email":["a"],"password":{"x":1}}` → 500.
- **Root cause:** the sign-in rate limiter cast the email to text before validation ran.
- **Fix:** anything but text is counted under one shared key, and validation answers 422. Such requests still count toward the 5-a-minute limit.
- **Verification:** `RateLimitTest` (500 before the fix, 422 after, and the 6th attempt answers 429).

### BUG-05 — Clinic website: false "coming soon" and the page jumping while loading (Medium)
- **Module:** clinic website.
- **Description:** On a first visit over a phone network, until the clinic's details arrived:
  - Doctors said "Our doctors will be introduced here soon".
  - Treatments showed placeholder types.
  - Then the real content was swapped in, pushing the page about: layout shift (CLS) 0.42 on Doctors and 0.15 on Treatments. Good is under 0.1.
- **Root cause:** the pages rendered their offline fallbacks while the API was still loading.
- **Fix:**
  - While loading, the pages show placeholders the size of the cards (Packages: the size of its note, since the clinic has no packages online).
  - "Coming soon" appears only when a list really is empty.
  - Treatment categories are one sideways-scrolling row on a phone.
- **Verification:** `site-flows.spec.js` delays the API by 2.5 s. All three pages show no "coming soon" and CLS under 0.1; Packages measured 0.35 before its fix.

### BUG-06 — The previous business's name on the live studio site (Medium)
- **Module:** studio website.
- **Description:** The home page said "The Trending Difference". The About timeline said "Layb's opens a dedicated nail studio". Both were confirmed in the live JavaScript.
- **Fix:** "The Jasmine Difference"; "Jasmine Aesthetic Studio opens its doors".
- **Verification:** build and page sweep.
- **Still open:** the rest of that timeline is listed in E.

### BUG-07 — Studio menu links to home sections landed in the wrong place (Medium)
- **Module:** studio website.
- **Description:** From another page, tapping Staff, Gallery, Pricing or Contact landed above the section.
- **Root cause:** the page scrolled once, before the sections above had loaded and grown.
- **Fix (`useScrollToHash`):** wait for the section, then keep it in place while the page settles, until the visitor scrolls.
- **Verification:** `site-flows.spec.js` (failed before the fix, passes after it).

### BUG-08 — Admin, Skin Clinic POS / Billing unusable on a phone (Medium)
- **Module:** admin panel.
- **Description:** The second column of treatments and the bill were cut off at the right edge.
- **Root cause:** a CSS grid item (`min-width: auto`) grew to the width of its row of tabs.
- **Fix:** `min-w-0` on the grid items.
- **Verification:**
  - Screenshot review.
  - The admin sweep now also checks for controls cut off at the edge, and passes.

### BUG-09 — Regression caught before release: PDF certificates broken by the pdf.js update (Medium)
- **Module:** admin panel.
- **Description:** pdf.js 6 removed `PDFDocumentProxy.destroy()`. Uploading a certificate PDF would have shown "This PDF could not be read".
- **Fix:** the loading task is destroyed instead.
- **Verification:** `admin-uploads.spec.js` uploads a sample PDF and checks the upright picture on the website.

### BUG-19 — Hero controls off the screen on small phones (Medium)
- **Module:** both websites (shared `HeroCarousel`).
- **Description:** Below about 400 px (iPhone SE and mini, most Android phones at 360 px), the "Treatments" button and the next-slide arrow sat partly off the screen. The hero hides what overflows, so the page did not scroll: the controls were just cut off.
- **Steps to reproduce:** open `/skinclinic` at 375 × 812.
- **Root cause:** the row of slide controls does not wrap and widened its grid column (`min-width: auto`). Adding the two new clinic slides (requested on 3 December) made the row longer, which made it worse.
- **Fix:**
  - The column may shrink.
  - The progress bars are 24 px wide on phones.
- **Verification:**
  - `site-flows.spec.js` checks both heroes at 360, 375 and 390 px.
  - Checked again on the live site after the deploy: 0 controls off the screen.

### BUG-10 to BUG-18 (Low)
| ID | Description and fix | Verified by |
|---|---|---|
| BUG-10 | Studio home scrolled sideways on a 375 px phone (the Visit Us column could not shrink below the email address): `min-w-0`, and the address wraps | Page sweep at 375 px |
| BUG-11 | Clinic phone menu stayed open after the back button: the menu now belongs to the page it was opened on | `site-flows.spec.js` |
| BUG-12 | Admin POS Lock Screen card cut off on a phone: preview and picker stack below the tablet size | Admin sweep at 390 px |
| BUG-13 | Admin POS app logo drawn 7 % narrower than itself: `object-contain` | Admin sweep |
| BUG-14 | Admin account menu button had no name for screen readers on a phone: `aria-label` | `admin-auth.spec.js` |
| BUG-15 | POS: "The coupon is being checked… try again" stayed after the check finished: shown only while it runs | `pos-studio.spec.js` |
| BUG-16 | `DELETE /reviews/{id}` answered "deleted" (and logged it) for a missing review: 404 | `ReviewDeleteTest`, API sweep |
| BUG-17 | A till's first contact could race into a 500 on SQLite (development and tests). The retry list named MySQL's index; SQLite names columns. Matched by columns now. MariaDB (live) was unaffected | `DatabaseConflictsTest`, POS tests in parallel |
| BUG-18 | `npm run lint` failed at the root (it linted build output and an unrelated folder); POS hooks wrote refs during render; a modal backdrop and an unused directive | `npx eslint .`: 0 errors |

## D. Module-wise results

### Gateway and Studio website (`/`, `/aestheticstudio`)
- **Pages:** 10 pages × 7 sizes. No sideways scroll, broken picture, unnamed control or script error after the fixes.
- **Flows:**
  - menu and home-section links;
  - a crawl of every internal link (none leads to "not found");
  - back, forward and refresh;
  - tel:, WhatsApp, email and social links well formed, new tabs with `noopener`;
  - the booking form: required fields, no service, success, and the request seen in the admin panel.
- **Fixed:** BUG-01, BUG-06, BUG-07, BUG-10, BUG-19.
- **Open:** the About timeline's content (E2).

### Clinic website (`/skinclinic`)
- **Pages:** 9 pages × 7 sizes, clean.
- **Flows:**
  - menu, phone menu, back, forward and refresh;
  - links crawl and contact links;
  - booking: every missing field named, a bad phone refused, success seen by the receptionist;
  - certificates and gallery from upload to the website, including video playback;
  - three pages on a slow connection.
- **Fixed:** BUG-05, BUG-11, BUG-19.
- **New on 3 December:** a hero slide with the owner's laser picture, cropped for the arch (a fourth slide was added and then removed at the owner's request).

### Admin panel
- **Sign-in:** empty fields, a bad email and a wrong password are refused; refresh keeps the session; sign-out ends it on the server; the back button does not return to the panel; direct URLs and forged tokens go to sign-in; a till login is refused.
- **Roles:** checked on screen and on the API for a receptionist and a branch admin. Every menu page of 7 accounts opens cleanly (owner at 1440, 1024 and 390 px).
- **Uploads:** certificate PDFs are turned into pictures; gallery photos and videos are uploaded and ordered.
- **Create, edit, search, delete, validation and duplicates** for each module are covered by the API's 626 feature tests, which run the same controllers.
- **Fixed:** BUG-08, BUG-09, BUG-12, BUG-13, BUG-14.

### POS system
**Studio till, end to end:**
- Day Open with the opening cash.
- Search; cart quantities up and down, and removal.
- The stock limit: the + button stops at stock, and a typed 9 is flagged "Only 5 … in stock".
- A 10 % coupon on services only; totals checked.
- Required client and stylist.
- Cash with change; a double tap makes one sale.
- The receipt: client, items, coupon, change, Print.
- One invoice, payments equal to the total, stock 5 → 3.
- In the admin panel; voided (refund): stock back to 5, today's revenue down by the total; a second void refused.

**Clinic counter, end to end:**
- A treatment and a prescription medicine; a new patient from the till.
- Charge disabled until the prescription is confirmed.
- A discount; a part payment.
- The receipt, with nothing medical on it.
- The rest collected later (an over-payment cannot be recorded).
- Stock 3 → 1; invoice total, discount, paid and status agree.

**Not features of this system** (E9): tax, card processing, partial refunds of a studio bill. Offline sales, the cash register and printing are covered by the POS's 86 logic tests and the API's tests.

**Fixed:** BUG-15, BUG-17.

### Database and APIs
- **Every route:**
  - No login: 401, except the public website, sign-in, password reset and ping.
  - A till outside its own routes: 401, 403 or 404.
  - Studio and clinic accounts: 403 on each other's lists.
  - Bad ids and nonsense input: never 500; never 200 for a missing record.
  - Hostile search, sort and paging: no 500, no password, token, SQL error or stack trace in the answer.
- **Data consistency, checked end to end:**
  - a POS sale appears in the admin's invoices and today's figures;
  - stock follows sales and refunds;
  - booking requests reach the right business;
  - the clinic's invoice agrees with the till.
- **Relations:** 187 of 72 models run against the database.
- **Fixed:** BUG-04, BUG-16, BUG-17.

### Security
- **Fixed:**
  - BUG-02, broken access control: a till could adjust reward points and change the shared password.
  - BUG-03, dependencies, including JavaScript from a crafted PDF.
  - BUG-04, a server error at sign-in.
- **Live from outside, read-only:**
  - `.env`, `.git`, logs and folder listings answer 403 or 404.
  - CORS refuses other websites.
  - Protected routes answer 401.
  - Errors carry a generic message (`APP_DEBUG=false`).
  - Security headers: HSTS, `SAMEORIGIN`, `nosniff`, `Referrer-Policy`.
- **Uploads:** scripts and fake images are refused; a video's type is read from its bytes (API tests).
- **No secrets** in git or its history.
- **Open:** E1 (default passwords not checked on live), E8 (Remote MySQL).

### Performance
Live, first visit with no cache, measured by `tests/performance/live-pages.mjs`:

| Page | Phone (Slow 4G, 4× CPU): FCP / LCP / CLS | Desktop: FCP / LCP / CLS |
|---|---|---|
| Studio home | 3.2 s / 6.6–9 s / 0 | 1.0 s / 1.9 s / 0 |
| Studio services | 0.8 s / 3.5 s / 0.03 | 0.4 s / 1.1 s / 0.02 |
| Clinic home | 0.8 s / 0.8 s / 0.04 | 0.4 s / 1.3 s / 0 |
| Clinic treatments | 0.8 s / 4.4 s / 0.15 → < 0.1 after BUG-05 | 0.4 s / 1.6 s / 0.03 |
| Clinic doctors | 0.8 s / 4.6 s / 0.42 → < 0.1 after BUG-05 | 0.5 s / 2.1 s / 0.37 → < 0.1 |
| Clinic gallery | 1.7 s / 3.8 s / 0.02 | 0.4 s / 1.2 s / 0.07 |

- **Server:** first byte usually 130–250 ms, at times 1–2 s (hosting).
- **Size per page:** JavaScript 170–190 KB (compressed) and fonts 100–137 KB.
- **Pictures:** lazy-loaded below the hero; one 647 KB certificate picture (E5).
- **API:** 16 lists measured at 3 and 25 rows with a fixed number of queries (`QueryBudgetTest`).
- **Accessibility:** every visible control has a name on every page checked; keyboard: Esc and arrows in the lightboxes; the carousel pauses on keyboard focus.

## E. Remaining issues

| # | Item | Why it is open | Recommendation |
|---|---|---|---|
| 1 | Default or weak passwords on live accounts | Not checked. Reading the live accounts' password hashes (read-only, comparing against known defaults such as `TestPass123`, `BranchPass123`, `PosPass123`) was refused by this session's permissions. The seeders create those defaults when `SEED_*` is not set | Grant that check, or change the password of any account created by the seeders on the live site |
| 2 | Studio About timeline | Besides the name, "Month 8: More Branches" and "Year 1: We're Turning 1" read like the previous business's history | The owner to confirm or give Jasmine's own milestones (`src/components/sections/About/AboutTimeline.jsx`) |
| 3 | Installer build tools (`electron-builder`, `tar`) | Advisories in the tools that build the POS installer, not in the app. The fix is a major version and could change the installer | Update with the next POS release and test the installer |
| 4 | POS installer still 2.0.1 | The POS's small fixes (BUG-15, BUG-18) take effect in the next installer. Installed tills keep working: they call only the routes the till keeps (checked end to end) | Build 2.0.2 with the next POS change |
| 5 | Large certificate pictures | One certificate is 647 KB; the grid shows full-size pictures | Store a smaller copy for the grid (needs a column and a re-upload) |
| 6 | Phone load time (LCP) | Studio home 6–9 s and some clinic pages about 4.5 s on Slow 4G; the server's first byte sometimes takes 1–2 s (hosting) | Lighter hero images, fewer font weights, a CDN; see D |
| 7 | Lighthouse | Not installed: the npm registry could not be reached for it | Measured with the same metrics by `tests/performance/` instead |
| 8 | Remote MySQL "Any host" (from the earlier deployment) | A hosting setting | Remove it in hPanel |
| 9 | Not features of this system | No tax on bills; no card gateway (the till records card payments, it does not take them); a studio bill is refunded whole by voiding it (payments can be refunded one by one in the admin panel) | None needed unless the business wants them |
| 10 | Two unused hooks | Not deleted without permission | Delete when convenient |
| 11 | POS `set-state-in-effect` warnings (5) | Correct as written; the rule suggests fewer renders | Refactor only with the POS's next change |
| 12 | First request of a new browser on the host | Hostinger answers a fresh headless browser's first request with 403 (a bot check). Uptime monitors may see it | Allow-list the monitor in hPanel if one is added |
| 13 | `phpunit.xml` points the API's tests at MySQL (`salon_management_test`), with host and password from `backend/.env` — the live server. Plain `php artisan test` would try to connect there. Every run in this QA used SQLite in memory (the command in `test-cases/README.md`) | It is database configuration, which is not changed without the owner's permission | Set `DB_CONNECTION=sqlite` and `DB_DATABASE=:memory:` in `phpunit.xml` (one line each); then `php artisan test` is always safe |

## F. Final status

**Production readiness:** ready, and live. Every fix above was deployed to jasmineskinclinic.com on 3 December 2026 and checked there afterwards. The website, the admin panel and the API were deployed; no database migration was needed and no record was changed.

Checked after the deploy:
- The API answers `X-RateLimit-Limit: 300`.
- A list for an email answers 422.
- `composer audit` on the server is clean.
- The clinic's hero slides load and fit a 375 px phone.
- The studio says "The Jasmine Difference".
- Doctors no longer flashes "coming soon".
- There are no script or server errors.

**Critical blockers:** none.

**Remaining risks:**
1. Accounts created by the seeders may still have their default passwords. Not checked (E1).
2. The POS installer on the tills is 2.0.1. It keeps working with the tightened API (checked), but BUG-15 reaches the tills only with the next installer (E4).
3. Phone load time on the studio home (E6), and the host's occasional slow first byte.
4. Remote MySQL "Any host" (E8).

**Recommended next steps:**
1. Check or change any default passwords (E1), and remove Remote MySQL "Any host" (E8).
2. Point `phpunit.xml` at SQLite in memory (E13), so the tests can never reach the live database.
3. The owner to confirm the studio's About timeline (E2).
4. With the next POS change: installer 2.0.2 with the newer `electron-builder` (E3, E4).
5. Smaller pictures for the certificate grid, and a lighter studio hero (E5, E6).
6. Run `npx playwright test` before each release; it needs no setup beyond `npm install`.

**Backups made during the deploy** (on the server):
- `~/backup-gallery-202612020852`
- `~/backup-qa-202612030723`

Each holds the replaced backend files and `composer.lock`, from which `composer install` restores the previous vendor.

---

## G. Follow-up, 4 December 2026

Reported by the owner: a booking made on the website did not show on the POS.

| ID | Module | Severity | Description, cause and fix | Verified by |
|---|---|---|---|---|
| BUG-20 | POS (both tabs) | **High** | A website booking for a later day never appeared on the till. The live booking was saved (a pending clinic appointment for the next day). The cause: Appointments opens on today and shows one day, and its "waiting to be confirmed" count was for that day only. Now requests waiting on **any other day from today on** are listed above the day (Confirm there, or Open day). The subtitle counts them all, and the sidebar's Appointments shows the number waiting, refreshed every minute, on any screen | `tests/e2e/pos-appointments.spec.js`: books tomorrow on both websites; checks the sidebar count, the list with the right day and time, Confirm, and the appointment confirmed on its day |
| BUG-21 | POS (Studio) | Medium | After Day Open, the first tap on another menu item was undone: opening the counter finished by sending the screen to Services (also from Deals & Packages). Day Open now sends nowhere; the chosen screen shows once the counter is open | Reproduced with a script (first tap undone, second worked); passes after the fix |
| BUG-22 | API | Medium | Website bookings (studio and clinic), clinic bills, payments, cancellations and clinic records had no retry when two requests met in the database, and answered "An unexpected error occurred". They now run again, as the Studio's checkout already did; a clinic bill keeps its one-bill-per-key rule | Seen on the test database under parallel tests; all 626 API tests pass after the fix |

Also done at the owner's request on 3–4 December:
- The POS's Skin Clinic tab now has the Studio's layout: menu, bill panel, Appointments and Invoices, built from shared parts.
- POS 2.0.2 was built with these changes, and with Electron 43.8.13 from the security update.

Re-run on 4 December:
- POS browser tests: 11 of 11, including the new appointments test.
- POS logic: 88 of 88.
- API: 626 of 626.

Deployed:
- The API to jasmineskinclinic.com. Backup: `~/backup-pos-202612040705`.
- POS 2.0.2 to the admin panel's download link.

## H. Full QA with demo data, 4–5 December 2026

Requested by the owner: audit both modules (Aesthetic Studio = the salon, and Skin Clinic with its pharmacy), fill them with linked demo data, test every feature and workflow, fix what breaks, and report.

**Where it ran:** the isolated test environment only: a throwaway SQLite database built by `tests/support/start-api.mjs`. The live database was not read or written. Every demo record is marked DEMO, and every medical record says "DEMO DATA, fictional record, not a real patient".

### H1. How it was tested

| Layer | Tool | What it covers |
|---|---|---|
| Demo data + functional walkthrough | `tests/demo/studio.mjs`, `tests/demo/clinic.mjs` (run by `tests/demo/run.mjs`) | Every module through its real API, as each role would use it: create, list, open, edit, search, pagination, validation, duplicates, delete or deactivate, status flows, permissions, then POS sales, billing, dispensing, stock and reports, checked against what was entered |
| Database integrity | `tests/demo/integrity.php` (read-only) | Invoice totals against their lines, paid amounts against payments and refunds, payment status, stock against movements, coupon uses, prescriptions against what was billed, orphans, unknown statuses, and module separation |
| Browser (UI) | Playwright, `tests/e2e/` | Websites at 7 screen sizes, every admin page for every role, the POS on both tabs, sign-in and access |
| API | Playwright, `tests/integration/` | All 359 API routes: unknown ids, bad input, odd searches and sorts, no leaks |
| Unit / feature | PHPUnit (636), POS logic (96), admin logic | Rules, calculations, permissions, concurrency |

The full step-by-step log, with ID, steps, expected and actual result for each step, is in `test-results/demo/TESTING-LOG.md`.

### H2. Demo data inserted (actual counts from the database)

| Studio | Count | Skin Clinic & pharmacy | Count |
|---|---|---|---|
| Staff (manager, stylist, beautician, makeup artist, receptionist), with week schedules, salary and commission terms | 5 | Doctors & staff (2 dermatologists, aesthetic physician, nurse, receptionist, manager) | 6 |
| Attendance marks (present, late, absent, half day) | 25 | Patients (with DOB, allergies, history; fictional) | 30 |
| Services on the menu (Jasmine menu + 1 demo, then deleted) | 79 | Treatments (24 + DEMO Dermaplaning) | 25 |
| Customers | 20 | Appointments (consultation, treatment, follow-up) | 25 |
| Appointments | 20 | Consultations (8 with prescribed medicines) | 12 |
| Bookings, including services sold at the till | 50 | Skin assessments / treatment sessions / follow-ups | 5 / 4 / 6 |
| POS invoices (cash, card, bank, online; coupon; part-paid) | 22 | Invoices (consultation, treatments, package, medicines, discounts, part and full payments) | 41 |
| Invoices from completed appointments | 5 | Pharmacy items in 8 categories (2 expired, 3 near expiry, 3 low) | 30 |
| Products with stock | 8 | Purchases (restocks with a purchase price) | 5 |
| Expenses (rent, electricity, salaries, products, maintenance, marketing) | 6 | Prescribed medicines / dispensing lines | 11 / 8 |
| Payroll run with commission | 1 | Clinic expenses | 4 |

### H3. Results

| Area | Tests | Passed | Failed |
|---|---|---|---|
| Studio walkthrough (demo data + every feature) | 39 | 39 | 0 |
| Clinic & pharmacy walkthrough | 29 | 29 | 0 |
| Database integrity checks | 28 | 28 | 0 |
| Browser: websites | 33 | 33 | 0 |
| Browser: POS (both tabs, prescription dispensing) | 14 | 14 | 0 |
| Browser: admin panel, every page per role | 16 | 16 | 0 (3 runs were cut short by the test machine: its API timed out, and once the PC went to sleep. Each test then passed on its own) |
| API sweep, 359 routes | 5 | 5 | 0 |
| PHPUnit | 636 | 636 | 0 |
| POS logic | 96 | 96 | 0 |

The application logged no server errors during the walkthrough (0 entries in the test API's error log).

| Module | Feature | Status | Result |
|---|---|---|---|
| Studio | Branch & settings | PASS | Branch, hours and settings load |
| Studio | Services | PASS | Create, edit price, search, validation, delete |
| Studio | Staff | PASS | 5 created; schedules, attendance, salary and commission; duplicate email and empty name refused |
| Studio | Customers | PASS | 20 created; search, open, edit, pagination; duplicate phone refused; only the Super Admin deletes |
| Studio | Appointments | PASS | 20 booked inside staff hours; the break overlap is refused; pending, approved, completed, cancelled, no-show and rejected all reached and kept |
| Studio | Inventory | PASS | Restock and adjustment recorded; negative stock refused; sales take stock off (checked per product) |
| Studio | POS billing | FIXED & RETESTED | 22 sales; the same sale sent twice makes one invoice; part payment then the rest collected. BUG-23 below |
| Studio | Coupons | PASS | 10% coupon applied; uses = redemptions |
| Studio | Expenses, payroll | PASS | 6 expenses (a zero amount is refused); payroll with commission Rs 2,050 |
| Studio | Reports | PASS | Finance stats and all 9 report types answer with the demo figures |
| Studio | Permissions | PASS | The till gets 403 on expenses, payroll and reports |
| Clinic | Profile & settings | PASS | Saved |
| Clinic | Doctors & staff | PASS | 6 created and found by search |
| Clinic | Patients | PASS | 30 with file numbers P-00001…; search, open, edit, validation, pagination |
| Clinic | Doctor appointments | PASS | 25; completed 10, cancelled 4, no-show 3, confirmed 4, pending 4 |
| Clinic | Medical records | PASS | Consultations with prescriptions, assessments, sessions and follow-ups, on the patient's file |
| Clinic | Medical privacy | PASS | The counter gets 403 on consultations and assessments |
| Clinic | Treatments & packages | PASS | Create, edit; a duplicate name is refused |
| Clinic | Billing | PASS | 41 invoices; totals worked out by the server; over-payment refused; one invoice per key; a doctor can't bill, the counter can't cancel |
| Pharmacy | Medicine inventory | PASS | 30 items; low, expired and near-expiry flagged |
| Pharmacy | Purchases | PASS | Restock with price; the cost price follows |
| Pharmacy | Medicine dispensing | PASS | The patient's due medicines billed against the prescription; stock down; counted as given |
| Pharmacy | Stock management | PASS | Adjustment needs a reason; no negative stock; expired and over-stock sales refused; a cancelled bill puts stock back and refunds |
| Pharmacy | Reports | PASS | Sales, cost, profit, purchases, shelf value, expiry, prescriptions |

### H4. Bug found and fixed

| ID | Module | Severity | Description, cause and fix | Verified by |
|---|---|---|---|---|
| BUG-23 | POS (Studio), API | **High** | POS checkout (`PosService`) sold a **draft** service, and one priced "on request" with no price as a Rs 0 line. A bill whose services came to Rs 0 then answered **500**: a division by zero when spreading the discount. Fix: a draft or archived service is refused (flagged for review on an offline sale, as other menu changes are); a line with no price asks for one; the discount spread is guarded. On the live menu no published service had a Rs 0 price, so no live sale was affected. | New PHPUnit test; demo walkthrough re-run; commit `945b611` |

### H5. What the application does not have (decisions needed, not invented)

These were asked for in the test plan but don't exist. They involve pharmacy, accounting or clinic rules that are the owner's to decide, so they were not built on assumption.

| # | Missing | What exists now | Decision needed |
|---|---|---|---|
| 1 | Pharmacy **batches**: batch number, batch expiry, first-expiry-first-out | One expiry date per item; an expired item can't be sold | Track batches? (A larger change: stock per batch) |
| 2 | **Suppliers, purchase orders, purchase invoices, purchase returns, supplier balances** (pharmacy and salon) | Restock with quantity, purchase price and a note (supplier or invoice number); purchases appear in reports | Is a supplier ledger needed? |
| 3 | Medicine fields: generic name, brand, unit, manufacturing date | Name, code (SKU), category, price, cost, stock, low level, expiry, prescription flag | Which fields? |
| 4 | **Tax** on clinic bills and on POS sales | The Studio's admin-made invoices take a tax rate; POS and clinic bills have no tax | Rate and where it applies |
| 5 | **Partial returns** (some items of a bill) | Cancel a whole bill (stock back, refund); refund a payment | Allow item returns? |
| 6 | Appointment statuses **checked-in / in progress** | Studio: pending → approved → completed (or cancelled, no-show, rejected). Clinic: pending → confirmed → completed (or cancelled, no-show, rescheduled) | Add them? |
| 7 | Per-doctor consultation fee; "served by" (doctor) on a clinic bill | A consultation is billed at the price the counter types | Fixed fee per doctor? |
| 8 | Duplicate patient warning | Patients may share a phone (families); each gets their own file number | Warn on a shared phone? |

### H6. Waiting for the owner's approval

- **BUG-23 fix on the live site.** Held for approval on 4 December; deployed on 5 December with the pharmacy work, after the owner asked (I5).
- **A new POS installer.** It would carry this week's POS changes: the website theme, the clinic bill tabs, prescription dispensing and category pictures. The installer is built only when the owner asks.

### H7. Production readiness

**READY WITH MINOR ISSUES.**
- Every implemented feature in both modules, including the pharmacy, passed with demo data, the data checks and the full regression suites.
- The one bug found (BUG-23) is fixed and retested.
- What stands between this and "READY" is not a defect. It is:
  - the BUG-23 deploy and the new POS installer, both waiting for approval (H6);
  - the business decisions in H5, which shape features the application doesn't have yet.

### H8. Demo logins (isolated test environment only)

These accounts exist only in the throwaway test database. They never exist on the live site. The password for all of them is the test password in `tests/support/config.mjs`.

| Role | Email |
|---|---|
| Super Admin (both businesses) | e2e.owner@example.test |
| Studio branch admin | main@e2e.example.test |
| Studio till (POS login) | main.pos@e2e.example.test |
| Till allowed the clinic tab | clinic.counter@example.test |
| Clinic admin | clinic.admin@example.test |
| Doctor | clinic.doctor@example.test |
| Receptionist | clinic.reception@example.test |
| Pharmacist | clinic.pharmacy@example.test |

To rebuild the demo:
1. Start `node tests/support/start-api.mjs`.
2. Run `node tests/demo/run.mjs`.

## I. Pharmacy: packs, batches, purchases and returns (5 December 2026)

Requested by the owner: a proper pharmacy. Medicines are bought in packs, stored, priced, sold or dispensed by the tablet, strip or box, and returned, with batches and expiry tracked throughout.

### I1. What the system had before (audit)

| Area | Before | Problem |
|---|---|---|
| Medicine record | Name, code, free-text category, one price, cost, stock, one expiry, prescription flag | No generic name, brand, strength, form, barcode, MRP or tax |
| Packaging | None: every item had a single unit | No tablet, strip or box conversion; no price per pack |
| Suppliers and purchases | Only a "restock" (quantity, price, note) | No supplier, purchase invoice, batch, payment or supplier balance |
| Batches and expiry | One expiry per item | Stock in different batches couldn't be told apart; nothing was sold first-expiry-first-out |
| Returns | Only cancelling a whole bill | No return of some items or a quantity; no return to the supplier |
| Reports | One summary | No stock, batch, expiry, purchase, profit or supplier reports |

### I2. What was built

**Medicine form** (Admin → Pharmacy), in sections:
- Basic information: name, generic name, brand, manufacturer, strength, dosage form, category, code, barcode, prescription flag, status, description.
- Packaging and selling prices:
  - the base unit stock is counted in (tablet, capsule, ml, tube, vial…) and its price;
  - each pack it comes in (strip of 10, box of 100, carton of 12…), with its own selling price and purchase price;
  - a per-base-unit preview, a suggested price, and warnings for a price below cost or above the MRP.
- Cost, limits and tax: cost, MRP, lowest price, tax %, low-stock level.
- Opening stock, entered as a batch with its number and expiry.
- Rules: no box size is assumed. The same name and strength can't be entered twice. Changes to a price or cost are kept in a history.

**Batches and stock**
- Every stock figure is in base units and lives in batches, each with its own expiry, cost and supplier. An item's stock is the sum of its batches.
- Stock going out is taken first expiry, first out, split across batches when needed. An expired batch is never sold.
- Every change is a movement recorded per batch, with its type, reference, pack and user:
  - opening, purchase, sale, dispensing, purchase return, sales return, count correction, damage, expired write-off.
- Corrections, damage and write-offs need a reason.

**Purchases** (Admin → Purchases)
- A supplier invoice is entered line by line: pack, number of packs, price per pack, discount, tax, batch number, manufacturing date and expiry.
- Packs are converted to base units: 10 boxes × 100 = 1,000 tablets, at the cost of one tablet after discount and tax. The newest purchase sets the item's cost price.
- The supplier can be paid against an invoice or on account. Stock can be sent back to the supplier from its batch.

**Suppliers** (Admin → Suppliers): contact details and what is owed to each:
- opening balance + purchases − returns − payments.
- A **Pay** button records a payment on account (added and deployed on 5 December, with `7e46742`).

**Admin → POS / Billing** sells by the pack too: a medicine sold in packs opens a chooser (tablet, strip, box). Search covers the generic name, brand, code and barcode. Browser test: 4 of 4.

**POS, Pharmacy tab**
- Search by name, generic name, brand, code or barcode.
- A medicine sold in packs opens a pack picker: tablet, strip or box, each with its price and the quantity still available from good stock.
- One bill can hold several packs and several medicines. A prescription written in strips is billed in strips.

**Bills**
- Each line keeps its pack, the pack's size, its price, cost and tax, and the batches it came from.
- A new price never changes an old bill.

**Returns from patients** (Admin → Invoices → a bill):
- Return by item, quantity and condition.
- Only unopened stock goes back to the shelf, into the batch it came from. Opened, damaged or expired stock does not.
- Money is refunded up to what was paid; the rest of the value lowers what is owed.
- Cancelling the bill later puts back only what was not already returned.

**Reports** (Admin → Pharmacy Reports), 17 of them, each from the records, with CSV download:
- stock and valuation: current stock, stock by category, stock by batch, low stock, expiring, expired, valuation;
- purchases: purchases, purchase returns, what is owed to suppliers;
- sales: medicine sales, dispensing on prescription, returns from patients, profit by item, daily sales, monthly sales;
- stock movements.

Money is kept apart: charged, discount share, tax, returns, net sales, cost (from the batches sold) and gross profit.

### I3. Database changes

All additive; nothing was deleted or reset.

- **New tables:**
  - `clinic_product_units`, `clinic_product_price_history`;
  - `clinic_suppliers`, `clinic_supplier_payments`;
  - `clinic_purchases`, `clinic_purchase_items`, `clinic_purchase_returns`, `clinic_purchase_return_items`;
  - `clinic_batches`, `clinic_invoice_item_batches`;
  - `clinic_sales_returns`, `clinic_sales_return_items`.
- **New columns:**
  - `clinic_products`: details, base unit, MRP, tax, "needs packaging review";
  - `clinic_invoice_items`: pack, pack size, base quantity, tax, returned quantity;
  - `clinic_invoices`: tax, returned amount;
  - `clinic_stock_movements`: batch, reference, pack;
  - `clinic_prescription_items`: pack and base quantity.
- **Indexes:** barcode; batches by item and expiry; movements by reference.
- **Existing data:**
  - Existing stock becomes an OPENING batch per item.
  - Existing medicines are flagged "Set up its packs", because their packs couldn't be guessed.
  - At the time of the deploy, the live database had 0 medicines.

### I4. Test results

| Suite | Tests | Passed | Failed |
|---|---|---|---|
| PHPUnit (14 new pharmacy tests: owner's scenarios S1–S10, FEFO split, purchase and sales returns, prices on old bills, validation, permissions, duplicates, the 17 reports) | 650 | 650 | 0 |
| POS logic (packs, prescriptions in packs) | 98 | 98 | 0 |
| Admin logic (incl. the guard below) | 16 | 16 | 0 |
| POS browser (new: pharmacy by the pack) | 17 | 17 | 0 |
| Admin browser, every page for every role (incl. Purchases, Suppliers, Pharmacy Reports) | 16 | 16 | 0 |
| Demo walkthrough on the isolated API (studio 39, clinic & pharmacy 36) | 75 | 75 | 0 |
| Database integrity (stock = batches = movements; each sale fully from batches, none expired; purchases and returns add up; prescriptions in base units) | 32 | 32 | 0 |

**Pharmacy demo data in the isolated database:**
- 30 medicines in 8 categories, all with packs;
- 3 suppliers;
- 4 purchase invoices, giving 31 batches (Cetirizine in 2 batches at 2 prices);
- 2 medicines with expired stock and 3 near expiry;
- sales by the pack;
- 8 lines dispensed against prescriptions;
- 1 purchase return and 2 returns from patients.

**Bug found and fixed during the work (BUG-24, would have been High):**
- A constant was used by the medicine form's field list before it existed when the module loaded. It blanked every admin page.
- The browser tests caught it before it was deployed. It was fixed, and a unit test now guards it.

### I5. Deployed on 5 December

- API and migration to jasmineskinclinic.com.
  - Backup first: `~/backup-pharmacy-202612050852`, which holds the full database dump and the files that were replaced.
  - Also deployed: BUG-23 (the POS checkout fix) and the clinic changes since 4 December.
- Admin panel.
- Checked live:
  - the new tables are present;
  - existing records are unchanged;
  - the public API answers;
  - the admin panel loads with no errors.

### I6. Known limitations and decisions for the owner

- **POS 2.0.3** was built on 5 December at the owner's request.
  - Installer: `Jasmine-POS-Setup-2.0.3.exe`, sha256 `7db4dcd4…3d41`.
  - It is in the admin panel's download link, and the server reports 2.0.3. `.env` backup: `~/env-backup-before-pos-2.0.3-*`.
  - Each shop PC installs it over 2.0.2. Its bills stay on the till.
- **Tax** is 0% unless a medicine has a rate, and it is added on top of the bill. The rate, and whether tax applies to medicines at all, is the owner's decision.
- **Returns** can be made by the clinic admin or the pharmacist, not the counter (the same as cancelling a bill). The rule is the owner's to change.
- **Not built:**
  - **Purchase orders** sent before goods arrive. A purchase is recorded when the goods are received.
  - **Stock transfers** between branches. The clinic has a single branch.
