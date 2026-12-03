# Admin panel

## Signing in, and who may open what — `tests/e2e/admin-auth.spec.js`

| ID | Case | Steps | Expected |
|---|---|---|---|
| ADM-01 | Form validation | Sign in empty; a bad email; a wrong password | "Email is required", "Password is required"; "Enter a valid email address"; a failed-sign-in message; stays on sign-in |
| ADM-02 | Sign in, refresh, sign out | Owner signs in; refresh; Account menu → Log out; press back | The panel opens and survives a refresh; sign-out returns to sign-in; the old token answers 401 on the API; back does not show the panel |
| ADM-03 | Direct addresses without signing in | Open `/`, `/invoices`, `/clinic`, `/clinic/patients`, `/clinic/settings`, `/branches` | Each goes to sign-in |
| ADM-04 | Expired or forged session | Put a fake token in the browser, open the panel | Sent to sign-in, and the fake token is removed |
| ADM-05 | Till login on the panel | Sign in with a POS login | "This is a POS login — use it in your branch's POS desktop app"; the API refuses it for the panel too |
| ADM-06 | Clinic receptionist | Read the menu; open Website Gallery, Users, Settings, Audit by address; call their API | Not in the menu; "Not available"; the API answers 403; the studio's data answers 403 |
| ADM-07 | Branch admin | Ask for branches, create a branch, ask for another branch's invoices, ask for clinic patients | 403, 403, only own-branch invoices, 403 |

## Every page in every role's menu — `tests/e2e/admin-pages.spec.js`

The menu is read from the panel itself for each account, so pages added later
are covered automatically.

| ID | Account | Sizes | Expected on every page |
|---|---|---|---|
| ADM-10 | Owner, Aesthetic Studio tab (33 pages) | 1440, 1024, 390 | Opens without a script error, 5xx or 429, error message, sideways scroll, broken or squashed picture, unnamed control, or control cut off at the edge |
| ADM-11 | Owner, Skin Clinic tab (27 pages) | 1440, 1024, 390 | As ADM-10 |
| ADM-12 | Studio branch admin (15 pages) | 1440 | As ADM-10 |
| ADM-13 | Clinic admin (27 pages) | 1440 | As ADM-10 |
| ADM-14 | Clinic receptionist (17 pages) | 1440 | As ADM-10 |
| ADM-15 | Clinic doctor (18 pages) | 1440 | As ADM-10 |
| ADM-16 | Clinic pharmacist (13 pages) | 1440 | As ADM-10 |

Screenshots of the owner's pages at 1440 and 390: `test-results/screenshots/admin/`.

Creating, editing, searching and deleting records, duplicates and validation
for each module are covered by the API's feature tests (`backend/tests/Feature`,
626 tests), which run against the same controllers the panel calls.
