# Deploying Jasmine Aesthetic Studio to Hostinger (shared hosting)

Guide for taking the site live on Hostinger's shared hosting ("Unlimited" plan, hPanel), using Hostinger's free temporary domain. Covers all three apps — public site, admin panel, backend API — on one domain, three subpaths:

```
https://<your-temp-domain>/              public site
https://<your-temp-domain>/admin-panel/  admin panel
https://<your-temp-domain>/backend/      Laravel API (routes at /backend/api/v1/...)
```

Sharing one origin means CORS is a non-issue for this setup (browsers only gate cross-*origin* requests — different subpaths on the same domain don't count).

### Combined homepage and YouTube Shorts (December 2026)

The root homepage now keeps both business entrances and adds a shared discovery page underneath, reading each business's existing public CMS data. Booking links retain the correct business and selected service/treatment. Studio price visibility continues to follow Website Settings.

For this release, upload the backend changes and run `php artisan migrate --force` from the backend directory before serving the new public API. Migration `2026_12_07_100000_create_clinic_youtube_shorts_table` creates the Shorts table and adds the 12 verified channel videos once. Subsequent deployments do not re-add deleted videos. Rebuild and upload both the public website and admin panel.

Manage videos at **Clinic → Management → YouTube Shorts**: add a single YouTube video link, edit its title/link/order, hide it, or delete it. Clinic admins and super admins have access. Published Shorts appear on the combined homepage and clinic homepage. New channel uploads are added through this screen; there is no automatic channel synchronization. YouTube controls whether a video may be embedded; each player also links to YouTube.

Shorts play inline in their cards: mouse hover starts a muted preview and leaving stops it; touch and keyboard users can play/stop explicitly. Only one player loads at a time, and it stops when scrolled out of view or when the browser tab is hidden. Sound is available through the embedded player controls.

Steps 1-2 happen in Hostinger's hPanel and over SSH — nothing here can be run for you, since that needs your account access. Come back with the exact error text if anything fails partway; the seeder/command order below has one known real dependency (noted inline) but hasn't been run against a fresh Hostinger MySQL instance yet, so treat step 5 as "run and report back," not "guaranteed to work first try."

## 1. hPanel — one-time account setup

1. **Databases → MySQL Databases**: create a database and a database user, attach the user to the database with all privileges. Note the four values hPanel gives you: database name, username, password, host (shared hosting usually runs MySQL on the same server as the app, so this is typically `localhost` — confirm what hPanel actually shows you).
2. **Advanced → PHP Configuration**: set the PHP version to **8.3** or higher. `backend/composer.json` requires `"php": "^8.3"` — anything lower won't run.
3. **Advanced → SSH Access**: enable it if it isn't already; note the SSH host, port, and username hPanel gives you.
4. Note your temporary domain (something like `yourname.hostingersite.com`) — that's `<your-temp-domain>` everywhere below.

## 2. Folder layout on the server

Laravel's application code must never be web-reachable (it contains `.env`, source code, etc.) — only its `public/` folder's *contents* get exposed, and even then indirectly:

```
~/                                   (Hostinger account home)
├── laravel_backend/                  <- whole Laravel app uploaded here, NOT under public_html
│   ├── app/ bootstrap/ config/ database/ routes/ storage/ vendor/ .env artisan composer.json ...
│   └── public/                       <- not served directly (see below)
└── public_html/                      <- the actual web root
    ├── index.html, assets/, .htaccess          <- public site build output
    ├── admin-panel/                             <- admin panel build output
    │   ├── index.html, assets/, .htaccess
    └── backend/                                 <- Laravel's public/ contents, index.php adjusted
        ├── index.php                             (modified — see step 3)
        ├── .htaccess                             (copied unchanged from laravel_backend/public/.htaccess)
        └── storage -> ~/laravel_backend/storage/app/public   (symlink — step 4)
```

Upload the whole `backend/` folder (everything — `app/`, `routes/`, `database/`, `storage/`, `.env`, `artisan`, etc.; `vendor/` and `node_modules` aren't needed since Composer will run on the server) to `~/laravel_backend/` via File Manager or SFTP.

## 3. The backend front controller (`public_html/backend/index.php`)

Laravel's stock `public/index.php` assumes the app root is one level up (`__DIR__.'/..'`). Since only this file's *contents* live under `public_html/backend/` while the real app is two levels further up (`~/laravel_backend/`), two lines change:

```php
<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

if (file_exists($maintenance = __DIR__.'/../../laravel_backend/storage/framework/maintenance.php')) {
    require $maintenance;
}

require __DIR__.'/../../laravel_backend/vendor/autoload.php';

/** @var Application $app */
$app = require_once __DIR__.'/../../laravel_backend/bootstrap/app.php';

$app->handleRequest(Request::capture());
```

Create `public_html/backend/index.php` with the content above, and copy `laravel_backend/public/.htaccess` (unchanged — it's just the standard Laravel front-controller rewrite rules) to `public_html/backend/.htaccess`.

## 4. SSH — install and configure

```bash
ssh <your-ssh-username>@<ssh-host> -p <ssh-port>
cd ~/laravel_backend

# 1. Install PHP dependencies (production-only, optimized autoloader)
composer install --no-dev --optimize-autoloader

# 2. Copy backend/.env.production.example (already in the repo) to .env here,
#    then fill in every <PLACEHOLDER> — the hPanel DB credentials from step 1,
#    your real temp domain, and a real SEED_ADMIN_PASSWORD (never the dev default).
#    Edit via SSH (nano/vim) or upload the filled-in file directly.

# 3. Generate a fresh production app key — do NOT reuse your local dev .env's key
php artisan key:generate

# 4. Run migrations
php artisan migrate --force

# 5. Storage symlink — NOT `php artisan storage:link`. That command hardcodes
#    its target as public_path('storage'), which in this split layout is
#    ~/laravel_backend/public/storage — a folder nobody serves. Create the
#    symlink directly where it's actually needed instead:
ln -s ~/laravel_backend/storage/app/public ~/public_html/backend/storage

# 6. Writable directories
chmod -R 775 storage bootstrap/cache
```

> **Cache store:** keep `CACHE_STORE=file` (the example's default). With
> `database`, the API rate limiter's per-request writes deadlock in MySQL
> when the till, admin panel and website are busy at once, and the losing
> request fails with a 500. After any `.env` change: `php artisan config:cache`.
>
> **Stale pages after a deploy:** the `.htaccess` files send the HTML with
> `Cache-Control: no-cache`, so a normal refresh always picks up the new
> build. A tab left open across a deploy keeps the old build until it's
> refreshed.

## 5. Seed the database

Before seeding, fill in these values in the server's `.env`. Every one of them has a placeholder in `.env.production.example`:

| Variable | Set it to |
|---|---|
| `APP_TIMEZONE` | `Asia/Karachi`. Appointment times, business hours and daily reports all use the salon's clock |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME` | The owner's **Super Admin** login for the admin panel. Use a real, strong password |
| `SEED_BRANCHES` | The real branches, as `CODE\|Name\|City` separated by `;`, e.g. `GUL\|Gulberg Branch\|Lahore;DHA\|DHA Branch\|Lahore`. The code is the invoice prefix (`GUL-2026-00001`) and the Branch Admin's login name |
| `SEED_BRANCH_ADMIN_DOMAIN` / `SEED_BRANCH_ADMIN_PASSWORD` | Each branch gets a **Branch Admin** (POS) login `{code}@{domain}`, e.g. `gul@trendingnailbar.com`. Use a real, strong password |
| `SEED_DEMO_DATA` | `false`. `true` fills the database with fake staff, clients and a year of sales, which is only useful for a demo |

Then run one command:

```bash
php artisan db:seed --force
```

This seeds the Super Admin, the branches and their Branch Admins, the nail-service menu (39 services, 6 categories), 4 packages, and the website content. Every seeder can be re-run on its own (`--class=BranchSeeder` etc.) without creating duplicates.

After that, everything is managed in the admin panel: **Branches** (address, phone, map link, hours, receipt footer), **Branch Admins** (create, reset password, deactivate), and **Staff** (each nail artist belongs to one branch). Adding a branch later needs no re-seeding: create it in the admin panel, then create its Branch Admin.

## 6. Build and upload the two frontends

Done on your own machine — Hostinger's shared hosting doesn't need Node.js for this, since these are static builds.

**Public site:**
```bash
# In the repo root, set VITE_API_URL for this build (either edit .env.production
# or export before building):
echo VITE_API_URL=https://<your-temp-domain>/backend/api/v1 > .env.production
npm run build
# Upload the *contents* of dist/ (not the dist folder itself) to public_html/
```

**Admin panel:**
```bash
cd admin-panel
echo VITE_API_URL=https://<your-temp-domain>/backend/api/v1 > .env.production
npm run build
# Upload the *contents* of dist/ to public_html/admin-panel/
# (its /admin-panel/ base path is already baked into the build — see vite.config.js)
```

Both apps' `public/.htaccess` (already in the repo — SPA-fallback rewrite rules) rides along automatically in `dist/` and handles direct visits/refreshes on client-side routes like `/services` or `/admin-panel/appointments`, which would otherwise 404 on a plain static Apache host.

## 7. Roll out the POS at each branch

The POS is a Windows desktop app (`desktop-app/`). It is **one installer for all branches**: the branch is decided by who signs in.

```bash
cd desktop-app
echo VITE_API_URL=https://<your-domain>/backend/api/v1 > .env.production
npm install
npm run dist     # → release/Jasmine-Aesthetic-Studio-POS-Setup-<version>.exe
```

Publish it for download from the admin panel: upload the `.exe` to `public_html/downloads/`, and set in the backend `.env`:

```
POS_APP_VERSION=1.2.0
POS_APP_DOWNLOAD_URL=https://<your-domain>/downloads/Jasmine-Aesthetic-Studio-POS-Setup-1.2.0.exe
```

then run `php artisan config:cache`. Branch Admins now see a **Download POS app** button under *POS Logins & App*.

At each branch: the Branch Admin downloads and installs the app, creates a **POS login** for the till (admin panel → *POS Logins & App*), and signs the till in **once** with it. It stays signed in until that login is switched off, its password reset or it's deleted. Then open **Settings** on the till to choose the receipt printer (80 mm thermal) and turn on auto-print if wanted.

No CORS setup is needed for the tills. The packaged app runs from the fixed origin `app://pos`, which `backend/config/cors.php` always allows. This is the one cross-origin client; the site and admin panel share the API's domain.

## 8. Verify

```bash
curl https://<your-temp-domain>/backend/api/v1/public/settings
```
should return real JSON, not a 500 or 404. Then in a browser:
- `https://<your-temp-domain>/` — public site loads, services/staff/gallery show real data and real photos (confirms the storage symlink + `APP_URL` are both correct — this is the piece most likely to silently break).
- `https://<your-temp-domain>/admin-panel/` — log in with the real `SEED_ADMIN_PASSWORD`, edit something (e.g. a service), confirm it reflects on the public site. Then open **Branches** and fill in each branch's address, phone and map link; these appear on the website's "Our Branches" section.
- Try to log in to the admin panel as a Branch Admin. It must be refused with a message to use the POS app.
- On a till, log in as that branch's Branch Admin, ring up a test sale, and check that it shows only under that branch in the admin panel's branch switcher. Void the test invoice afterwards.

## Not covered by this pass

- **Real outbound email.** `MAIL_MAILER` stays `log` — password-reset links land in `storage/logs/laravel.log` on the server, not in anyone's inbox, until Hostinger's SMTP (hPanel → Emails) is wired in separately.

## Changing the domain

The live site is `https://trendingnailbarbylaybs.com` (moved off the temporary `*.hostingersite.com` address on 2026-10-13). When hPanel changes a site's domain it **renames the site folder** to `~/domains/<new-domain>/` and the old address stops answering at once — so everything that names the old address or the old folder breaks until all of this is done:

1. **Backend `.env`** — `APP_URL`, `FRONTEND_URL`, `ADMIN_FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` (the bare domain and `www.`), `POS_APP_DOWNLOAD_URL`.
2. **Laravel's caches hold the old folder's absolute path** — run `php artisan config:cache && php artisan route:cache && php artisan event:cache && php artisan view:clear && php artisan cache:clear` from the new folder. Until then logs, cache and uploads are written to a re-created copy of the old folder.
3. **The storage link** — `public_html/backend/storage` must point at the new folder. It is a relative link (`../../laravel_backend/storage/app/public`) so the next rename can't break it.
4. **Rebuild all three frontends** with the new `VITE_API_URL` (`.env.production` in the repo root, `admin-panel/` and `desktop-app/`) and upload them: website, admin panel, POS browser preview.
5. **A new POS installer** — the API address is baked into the app, so every till must install the new build. It stays signed in.
6. The domain in `index.html`, `public/sitemap.xml`, `public/robots.txt` and the `VITE_SITE_URL` default (`src/config/site.js`).
