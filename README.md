# Jasmine Aesthetic Studio

Multi-branch salon platform: one public website, one web admin panel (the owner and each branch's admin), one shared API, and a desktop POS app at each branch's counter.

Repository: <https://github.com/shakifrabbani/Jasmine-Aesthetic-Studio>

> This project started from an existing nail-salon codebase. The website copy, service menu, seed data, logos, domain and contact details still describe that salon and are being replaced with Jasmine Aesthetic Studio's own. See [Rebranding checklist](#rebranding-checklist) below.

| App | Path | Stack | Who uses it |
|---|---|---|---|
| Public site | `/` (this root) | React 19 + Vite + Tailwind CSS v4, Framer Motion | Clients: browse the menu, find a branch, book online |
| Admin panel | `admin-panel/` | React 19 + Vite + Redux Toolkit + TanStack Query + Tailwind | **Super Admin** (every branch) and **Branch Admins** (their own branch) |
| Branch POS | `desktop-app/` | Electron + React 19 + Vite + Tailwind | The branch's counter till, signed in once with a **POS login**: sales, appointments, invoices, expenses, team |
| Backend API | `backend/` | Laravel 12 (PHP 8.3) + MySQL, Sanctum tokens | All of the above |

## How the branches work

```
Super Admin (web admin panel)
 ├── creates branches and their Branch Admins (reset / switch off any account)
 ├── manages the shared service menu, deals, website/CMS, marketing
 └── sees every branch — all at once, or click a branch to see only its data
      │
      ├── Main Branch ── Branch Admin (web admin panel, Main Branch only)
      │                    ├── staff, appointments, invoices, expenses, reports, branch details
      │                    ├── downloads the POS app
      │                    └── creates POS logins ── desktop till (signed in once)
      ├── City Branch ── Branch Admin ── POS logins ── desktop till
      └── …
```

- **Roles.** `super_admin` and `branch_admin` sign in to the **web admin panel**; a Branch Admin is locked to their own branch. `pos_user` (a **POS login**, created by the Branch Admin) is the only account the **desktop till** accepts — it signs the till in once and never expires until it's switched off, its password is reset or it's deleted. The API enforces all of this on every request, not just the UI.
- **Data.** Staff, appointments, invoices, payments, expenses and activity logs each belong to a branch. Customers and website content are shared.
- **Menus.** The **salon menu** (Super Admin) is the website's default and is offered at every branch. Each Branch Admin runs their branch's menu on top of it (*Services & Deals*): their own price for — or hiding — a salon-menu item at their branch only, plus services, deals and packages only their branch offers. The website's booking form, the POS till and the admin forms all use the chosen branch's menu and prices.
- **Numbering.** Invoices are numbered per branch (`MAIN-2026-00001`, `CITY-2026-00001`).
- **Website.** Clients choose from the list of branches first; that branch's menu, prices and opening hours drive the rest of the form, and the request lands in that branch's admin.
- **Access changes take effect immediately.** Switching off an account or a POS login, resetting its password or deactivating its branch signs it out everywhere — a till included.

## Getting started (local)

```bash
# Backend API
cd backend
composer install
cp .env.example .env          # set DB_* and the SEED_* values
php artisan key:generate
php artisan migrate --seed    # Super Admin, branches + Branch Admins, nail menu, website content
php artisan serve             # http://localhost:8000

# Public site (this directory)
npm install
cp .env.example .env
npm run dev                   # http://localhost:5173

# Admin panel
cd admin-panel && npm install && cp .env.example .env && npm run dev   # http://localhost:5174

# Branch POS (desktop)
cd desktop-app && npm install && cp .env.example .env && npm run dev
```

Default local logins (from `.env.example`; **change them for production**):

| Login | Email | Password | Where |
|---|---|---|---|
| Super Admin | `admin@trendingnailbar.com` | `TestPass123` | Admin panel |
| Branch Admin, one per seeded branch | `main@trendingnailbar.com`, `city@trendingnailbar.com` | `BranchPass123` | Admin panel |
| POS login, one per seeded branch | `main.pos@trendingnailbar.com`, `city.pos@trendingnailbar.com` | `PosPass123` | POS app |

Set `SEED_DEMO_DATA=true` before seeding to also get demo staff, a year of bookings and sales per branch, and sample marketing content.

Run the backend tests on SQLite (no MySQL needed):

```bash
cd backend
DB_CONNECTION=sqlite DB_DATABASE=":memory:" php artisan test
```

## Documentation

- [`backend/README.md`](backend/README.md): API architecture, multi-branch model, roles, POS endpoints, module reference.
- [`desktop-app/README.md`](desktop-app/README.md): building and installing the POS at a branch, receipt printing.
- [`DEPLOYMENT.md`](DEPLOYMENT.md): production deployment (Hostinger), seeding real branches, POS rollout.

## Project structure

```
.
├── src/            # Public site
├── public/         # Site static assets (favicon, og-image, hero, sitemap)
├── admin-panel/    # Super Admin panel (separate Vite app, served under /admin-panel)
├── desktop-app/    # Branch POS (Electron)
└── backend/        # Laravel API
```

## Rebranding checklist

The project name is updated everywhere. These still belong to the previous salon and need Jasmine Aesthetic Studio's real details:

- **Domain**: `trendingnailbarbylaybs.com` in `src/config/site.js`, `index.html`, `public/sitemap.xml`, `public/robots.txt`, `.env.example` and `DEPLOYMENT.md`. Set `VITE_SITE_URL` and change all of them together.
- **Contact and social**: email, Mall One (Lahore) address, Instagram/Facebook/TikTok links in `src/config/site.js`, `index.html` (structured data) and `backend/database/seeders/WebsiteCmsSeeder.php`; `MAIL_FROM_ADDRESS` in `backend/.env*.example`.
- **Logo and theme**: done. The official mark (`public/assets/jasmine-logo.png` is the supplied original; transparent versions are in each app's `src/assets/brand/`) and the burgundy palette (each app's `src/styles/globals.css`). The supplied logo is 448x258 px: swap in a vector or larger file when available. The previous salon's `logo*.svg` and `favicon*.svg` files are unused and can be removed.
- **Photography**: hero artwork, page banners, service and gallery images are still the previous salon's (magenta, nails).
- **Website copy and menu**: nail-salon wording (hero, about, timeline, academy, services, deals, SEO descriptions) in `src/` and `index.html`, and the seeded service menu/CMS content in `backend/database/seeders/`.
- **Dev seed logins**: default `@trendingnailbar.com` addresses (`AdminUserSeeder`, `BranchSeeder`, `DemoDataSeeder`, `SEED_BRANCH_ADMIN_DOMAIN`).
- **Old deploy bundles**: `deploy-ready/` holds the previous salon's release bundles and server paths; keep them for reference or remove them.
