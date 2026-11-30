# Jasmine POS — Aesthetic Studio and Skin Clinic (desktop app)

Electron + React point-of-sale for each branch's counter. **One installer for every branch** — which branch a till belongs to is decided by its **POS login**:

- The Branch Admin downloads the installer and creates POS logins in the web admin panel (*POS Logins & App*).
- The till signs in **once** with a POS login and stays signed in — across restarts — until that login is switched off, its password is reset or it's deleted (any of which signs the till out on its next request).
- A POS login is pinned to its branch server-side and can never see or touch another branch's data. Admin accounts (Super Admin, Branch Admin) are refused here; they use the web admin panel.

Talks to the same backend as the website and admin panel. Every request runs inside the signed-in branch on the server (see `backend/app/Support/BranchContext.php`).

## What the till does

Three screens — the till sells and runs the day's appointments. Everything else (sales history, invoices and voids, expenses, staff and attendance, reports, branch details, the menu itself) is the Branch Admin's, in the web admin panel; the API refuses it to a POS login.

| Screen | |
|---|---|
| **Services** | This branch's menu — pick a category (photo tiles), then its services; search looks through the whole menu → bill: returning-client lookup by phone, "served by" nail tech, editable line prices, custom items, % or flat discount, payment method, cash received + change. Charging issues a real invoice under the branch's numbering (`MAIN-2026-00042`), records the payment and prints the receipt. |
| **Deals & Packages** | This branch's packages — tap one to add it to the bill. |
| **Products** (second tab on *Services*) | This branch's products — a nail stone at 50 rupees, a polish bottle… Tap one to put it on the bill, tap again or use **+ / −** for the quantity (ten stones = `10 × Rs 50`), next to any services or deals. A product shows what is left on the shelf, can't be sold past it while online, and comes off stock when the bill is charged. A coupon takes money off the services on a bill, never its products. |
| **Appointments** | The branch's day: confirm website requests, **check out** (extras, discount, payment → receipt), cancel, mark no-show; book phone/walk-in appointments (staff schedules enforced). |

**Till settings** (gear icon on the account card): receipt printer, auto-print, test print, screensaver delay (+ preview), reload the menu, sign out.

**Screensaver**: left untouched for 15 minutes (5 / 10 / 15 / 30 / 60 min or never, per till), the till shows a branded screensaver — the logo, a clock and this branch's deals and featured services cycling as a spotlight — or the photo/video the Super Admin set as the POS Lock Screen. It's drawn over the till, so a half-built bill is still there; a tap, a key or a real mouse move wakes it. Everything drifts slowly, so nothing burns into the screen. Tap the **logo** in the sidebar to show this client screen straight away (e.g. while a client waits).

Shortcuts: **F11** full screen · **Ctrl+Shift+Q** quit.

## Running in development

```bash
npm install
cp .env.example .env   # VITE_API_URL → your backend, e.g. http://127.0.0.1:8000/api/v1
npm run dev            # Vite on :5175 + the Electron window
```

`npm run dev:vite` runs just the UI in a browser at http://localhost:5175 (handy for UI work — the session then lives in `localStorage` and printing uses the browser dialog). The backend's `CORS_ALLOWED_ORIGINS` must include `http://localhost:5175`.

Seeded POS logins (local dev): `main.pos@trendingnailbar.com` / `PosPass123` (Main Branch), `city.pos@trendingnailbar.com` / `PosPass123` (City Branch).

## Building the installer

```bash
# .env.production → VITE_API_URL=https://<your-domain>/api/v1
npm run dist           # → release/Jasmine-Aesthetic-Studio-POS-Setup-<version>.exe
```

Install the same `.exe` at every branch, then sign in once with a POS login of that branch.

To publish a build for download from the admin panel: upload the `.exe` to the site's `public_html/downloads/` and set `POS_APP_VERSION` / `POS_APP_DOWNLOAD_URL` in the backend `.env` (then `php artisan config:cache`).

The packaged app serves itself from the fixed origin `app://pos` (not `file://`), which `backend/config/cors.php` always allows — no extra server configuration per till.

## Security notes

- The session token is encrypted at rest with the OS keychain/DPAPI (Electron `safeStorage`) in the app's user-data folder — never in page `localStorage` in the packaged app.
- Switching a POS login off, resetting its password, deleting it, or deactivating the branch signs the till out on its next request.
- Renderer runs with `contextIsolation`, `sandbox` and no Node integration; `electron/preload.cjs` exposes only session storage, preferences and printing.

## Structure

```
electron/
  main.js        window, app:// protocol, encrypted session file, printing IPC
  preload.cjs    window.pos bridge (session, prefs, printers, print, appInfo)
build/           app icon (.ico / .png)
src/
  App.jsx                    sign-in gate → branch picker (Super Admin) → till
  api/client.js, posApi.js   axios client + every endpoint the till uses
  providers/                 Session (sign-in, refresh), Catalog (menu + team), Cart
  screens/                   one file per screen above
  components/                layout, sale (menu, bill, payment), receipt, appointments, ui kit
  lib/                       platform bridge with browser fallback, formatting, menu grouping
```

## Menu categories

The Services screen opens on the menu's categories and shows a category's
services once it is tapped. Everything about the tiles comes from the admin
panel's **Catalogue → Categories**: which categories there are (published
ones only), their order (*Menu position*) and their pictures (the category
image — a square picture shows whole). Changes show on the till after
**Settings → Reload menu**, with no new installer. A service is always filed
under one of those categories; deals (*Deals & Packages*) have their own
screen.

## Products

Products are added in the admin panel (**Operations → Products**) by the Super
Admin (for any branch) or a Branch Admin (their own); each belongs to one branch
with its own price and stock. The till loads them with the menu
(`GET /pos/products`, kept in the offline copy) and sells them on the same bill as
services: `POST /pos/checkout` takes `products: [{uuid, quantity, unit_price}]`
(`service_uuids` may then be empty — a bill of products alone is fine).

- **Stock** is taken with the bill, atomically on the server; the last unit can't be
  sold twice. A refused sale (stock or price changed under the till) refreshes the
  products so the cashier can correct the bill.
- **Offline**, the till sells from its saved shelf counts and queues the bill; if the
  server can't cover it by then the sale is still recorded (the client has the goods),
  stock goes below zero and the bill is flagged for an admin to review.
- **Voiding** a bill puts its products back on the shelf; every change is in the
  product's stock history (admin panel → Products → stock icon).
- Needs POS **1.6.0** or later — older tills don't show products.

## Appointment visibility (1.4.1)

The Appointments tab reads `GET /pos/appointments`, which requires a branch
context. POS logins are locked to their assigned branch by the server, even
if a request asks for another branch. Website requests and POS bookings share
this list on their scheduled date. Every result page is loaded, the tab
refreshes every 30 seconds, and Refresh loads new bookings immediately.
Changing dates or signing out cancels old requests. A newly booked appointment
switches the tab to its date and the Upcoming filter.

Run `npm test` for paging, branch-response and request-race regressions.

## The same service more than once (1.6.1)

A service or deal can be on a bill any number of times, like a product. Every tap on
a service tile puts one more of it on the bill (the tile shows `×N`, with a `−` to
take one back off); the bill line has a quantity stepper, 1 to 20 per line.

`POST /pos/checkout` takes the service once per unit — `service_uuids: [gel, gel, art]`
(with `service_prices` aligned) — and each unit is its own appointment and bill line,
so the staff member is credited for every one, commission is worked out per line and a
coupon discounts each. A bill holds at most 100 services. A tab saved by an older till
(a line without a quantity) counts as one of it.
- Needs nothing new on the server for 1–100 services; the cap needs the 1.6.1 backend.
