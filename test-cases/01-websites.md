# Websites: gateway, Aesthetic Studio, Skin Clinic

## Every page at every screen size — `tests/e2e/site-pages.spec.js`

Pages: the gateway `/`; studio `/aestheticstudio` + services, deals,
education, about, book, privacy, terms and an unknown page; clinic
`/skinclinic` + treatments, packages, doctors, gallery, about, contact, book
and an unknown page (19 in all).

Screen sizes: 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844, 375×812.

| ID | Check, on every page at every size | Expected |
|---|---|---|
| WEB-01 | The page renders with its heading and its own content | Heading visible, page text matches the page |
| WEB-02 | Horizontal scroll | The page never scrolls sideways |
| WEB-03 | Pictures (after scrolling the whole page, so lazy ones load) | Every picture loads; none is squashed out of its proportions |
| WEB-04 | Buttons and links | Every visible one has a name (text, label or alt) |
| WEB-05 | Script errors, failed and throttled API calls | None (no exception, console error, 5xx or 429) |
| WEB-06 | Unknown address | The site's own "not found" page, inside the site's layout |

Full-page screenshots at 1440 and 390: `test-results/screenshots/site/`.

## What a visitor does — `tests/e2e/site-flows.spec.js`

| ID | Case | Steps | Expected |
|---|---|---|---|
| WEB-10 | Gateway | Tap the studio card, back, tap the clinic card | Each opens its business |
| WEB-11 | Clinic menu | Tap every menu item; back, back, forward; refresh | Each page opens; history and refresh keep the right page |
| WEB-12 | Clinic phone menu | Open the menu on a phone, tap Doctors; open it again, press back | Navigates and the menu closes, also on back |
| WEB-13 | Clinic links | Follow every link on every page (crawl) | No link leads to "not found" |
| WEB-14 | Clinic contact links | Read every tel:, mailto:, WhatsApp and new-tab link | Well-formed numbers and addresses; new tabs open with `noopener` |
| WEB-15 | Clinic booking | Send empty; then a bad phone; then a good request | Each missing field named; bad phone refused; "Request received"; the receptionist sees it in the clinic's appointments |
| WEB-20 | Studio menu to home sections | From About, tap Staff, Gallery, Pricing, Contact; refresh | Lands on that section of the home page (#team, #gallery, #pricing, #contact) |
| WEB-21 | Studio links | Crawl every link | No "not found" |
| WEB-22 | Studio contact links | As WEB-14 | As WEB-14 |
| WEB-23 | Studio booking | Send empty; pick branch, date, time, name, phone but no service; then a service | Fields named; "select at least one service"; "Request sent!"; the owner sees it in Appointments |
