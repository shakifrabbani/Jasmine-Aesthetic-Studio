# Jasmine Aesthetic Studio — Admin Panel

React + Vite web admin panel for two kinds of account:

- **Super Admin** — every branch. The topbar branch switcher (or clicking a branch on *Branches*) scopes every list and dashboard to one branch or "All branches"; it's sent to the API as the `X-Branch` header. Also owns branches, admin accounts, the service menu, marketing and the website.
- **Branch Admin** — exactly one branch, enforced by the API. Lands on the branch's **POS Dashboard** (today's till takings by payment method, a 14-day trend, best sellers, sales per nail artist and per POS login, today's appointments, latest bills — `GET /kiosk/dashboard`); the salon-wide dashboard is the Super Admin's and the API refuses `/dashboard/*` to Branch Admins. Manages its staff, appointments, invoices, expenses, reports, *Branch Details* and its menu (*Services & Deals*: its own price for or hiding a salon-menu item, plus items only the branch offers), downloads the POS app and creates the branch's **POS logins** (*POS Logins & App*).

POS logins can't sign in here; they're for the desktop till (`../desktop-app`).

See the [root README](../README.md) for the project overview and [`backend/README.md`](../backend/README.md) for the API.

```bash
npm install
cp .env.example .env
npm run dev
```
