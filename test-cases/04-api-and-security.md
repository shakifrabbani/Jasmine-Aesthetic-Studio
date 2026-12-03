# API and security

## Every route — `tests/integration/api-routes.spec.js`

The route list is read from `php artisan route:list` when the test API
starts, so new routes are covered without editing the test.

| ID | Case | Expected |
|---|---|---|
| API-01 | Every route without a login | 401 — except the public website (`/public/*`), sign-in, password reset and ping, which are the only public ones |
| API-02 | Every route with a till's login, outside the till's own (`/pos/*`) | 401, 403 or 404 — never data |
| API-03 | Every list with the clinic admin's login (studio lists) and the studio branch admin's (clinic lists) | 403 |
| API-04 | Every route with the owner's login, an id that does not exist, and nonsense input (a script tag, text for numbers, a quote for SQL, a bad date) | 404 or 4xx; never 500; never 200 for a missing record |
| API-05 | Every list with a SQL-like search, `%%%`, sort by password, a giant page size, a negative page, an unknown filter | Never 500; no password, token, SQL error or stack trace in the answer |

## Rate limits — `backend/tests/Feature/RateLimitTest.php`

| ID | Case | Expected |
|---|---|---|
| API-10 | A visitor browsing: 72 public requests in a minute from one IP | All answered; 228 left of 300 |
| API-11 | A visitor flooding: 301 requests | The 301st answers 429 |
| API-12 | Two signed-in accounts behind one IP | Each counted on its own (240 a minute each) |
| API-13 | Sign-in, password reset with a list or a number for the email | 422 (not 500); such requests share one count and hit the 5-a-minute limit |

## Live site, from outside, without signing in (read only)

| ID | Check | Expected |
|---|---|---|
| SEC-01 | `/.env`, `/backend/.env`, `/.git/config`, logs, `/phpinfo.php`, storage folder listings | 403 or 404 (a path the site does not have returns the website's page, not a file) |
| SEC-02 | A request from another website's origin (CORS) | No permission header; preflight refused |
| SEC-03 | Protected API routes | 401 |
| SEC-04 | Security headers | HSTS, `X-Frame-Options: SAMEORIGIN`, `nosniff`, `Referrer-Policy`; no `X-Powered-By` |
| SEC-05 | Error answers | A generic message, no stack trace (`APP_DEBUG=false`) |
| SEC-06 | Accounts with a known default or weak password | **Not run:** reading the live accounts was refused by this session's permissions; see QA-REPORT.md |

The API's own feature tests (`backend/tests/Feature`, 626) cover business
separation, uploads (scripts and fake images refused), IDOR (other branches'
and businesses' records answer 404), passwords never returned, and the
voiding and refunding of bills.
