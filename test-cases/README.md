# Test cases

The test cases of the QA of 2 December 2026, by part of the system. Each one
names the automated test that runs it, so a case here is never only on paper.

| File | Part | Runs in |
|---|---|---|
| [01-websites.md](01-websites.md) | Gateway, Jasmine Aesthetic Studio website, Jasmine Skin Clinic website | `tests/e2e/site-*.spec.js` |
| [02-admin-panel.md](02-admin-panel.md) | Admin panel: sign-in, roles, every page | `tests/e2e/admin-*.spec.js` |
| [03-pos.md](03-pos.md) | POS desktop app: studio till and Skin Clinic counter | `tests/e2e/pos-*.spec.js` |
| [04-api-and-security.md](04-api-and-security.md) | API: every route, roles, bad input, rate limits | `tests/integration/*.spec.js`, `backend/tests/Feature/*` |

## How to run

```bash
npx playwright test                       # all browser and API tests (≈ 30 min)
npx playwright test --project=site        # one part: site, admin, pos, integration
npx playwright show-report test-results/html-report

cd backend && php artisan test            # the API's own 621 tests (SQLite in memory)
cd desktop-app && npm test                # POS logic (86)
cd admin-panel && node --test tests/*.test.js   # admin panel logic (15)
```

Playwright builds the three apps and starts the API by itself, on a
throwaway SQLite database made fresh from the migrations and seeders for each
run (`tests/support/start-api.mjs`). It never connects to the live database.
It uses the Microsoft Edge installed on Windows; nothing is downloaded.

The test accounts (`tests/support/config.mjs`) exist only in that throwaway
database.
