# Test results — 3 December 2026 (final regression)

All runs on the code at commit `3c7cb58`, against throwaway SQLite databases.
The full report is [../QA-REPORT.md](../QA-REPORT.md).

| Suite | Command | Tests | Passed | Failed | Time |
|---|---|---:|---:|---:|---|
| Websites, browser (Edge) | `npx playwright test --project=site` | 33 | 33 | 0 | 11 min |
| Admin panel, browser | `npx playwright test --project=admin` | 16 | 16 | 0 | 21 min |
| POS, browser | `npx playwright test --project=pos` | 8 | 8 | 0 | 2 min |
| API routes, integration | `npx playwright test --project=integration` | 5 | 5 | 0 | 16 min |
| API, PHPUnit | `cd backend && DB_CONNECTION=sqlite DB_DATABASE=:memory: CACHE_STORE=array php -d variables_order=EGPCS vendor/bin/phpunit` (never plain `php artisan test`: see QA-REPORT.md, E13) | 626 (4,687 assertions) | 626 | 0 | 2 min |
| POS logic | `cd desktop-app && npm test` | 86 | 86 | 0 | < 1 min |
| Admin panel logic | `cd admin-panel && node --test tests/*.test.js` | 15 | 15 | 0 | < 1 min |
| **Total** | | **789** | **789** | **0** | |

What the browser tests cover, in numbers:
- **Websites:** 19 public pages × 7 screen sizes = 133 page checks, plus 14 visitor flows.
- **Admin panel:** 270 page openings across 7 accounts (the owner's 60 pages at 3 sizes), plus sign-in, roles and uploads.
- **API integration:** each of the 334 protected routes checked with no login, a till's login and the owner's (bad ids and input), plus every list with hostile search, sort and paging parameters.

Static checks:
- `npx eslint .`: 0 errors (8 warnings, listed in QA-REPORT.md).
- `oxlint` (admin panel): 0.
- `npm audit`: 0 for the website and the admin panel.
- `composer audit`: no advisories.

Blocked: 1. The live weak-password check (QA-REPORT.md, E1) was not run.

Overview of the screenshots (full-size ones are made by every run in `test-results/screenshots/`):

| File | Shows |
|---|---|
| [overview/site-1440.jpg](overview/site-1440.jpg) | Websites at 1440 px |
| [overview/site-390.jpg](overview/site-390.jpg) | Websites at 390 px |
| [overview/admin-1440.jpg](overview/admin-1440.jpg) | Admin panel at 1440 px |
| [overview/admin-390.jpg](overview/admin-390.jpg) | Admin panel at 390 px |

The HTML report of a run (`npx playwright show-report test-results/html-report`) and the traces of any failure (`test-results/artifacts/`) are made locally and not kept in git.
