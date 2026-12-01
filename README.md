# WMS UI

React + TypeScript warehouse workspace.

- UI repository: <https://github.com/Kashif-Rezwi/wms-ui>
- [API repository and setup README](https://github.com/Kashif-Rezwi/wms-api#readme)
- [Design and trade-offs](DESIGN.md) · [AI assistance disclosure](AI_USAGE.md)

## Implemented scope

Slices 4–7 provide login/restored sessions, role-aware navigation, the connected
warehouse map/details, transactional Load/Unload dialogs, persisted shuttle
status and an admin/auditor dashboard. Live counts are separate from seven
labelled reproducible history samples. User administration is **Pending**.
server-active-indicator and hosting remain unimplemented.

The API supplies one opaque token per account with eight-hour absolute expiry.
The UI stores token/expiry in same-tab `sessionStorage`, then calls
`GET /api/auth/me/` after reload before showing protected content. Logout/401
clears local session state. Temporary failures retain the token with retry;
restoring or checking the session never renews expiry. An older response cannot
overwrite or clear a newer session. See DESIGN.md for the session states.

## Setup

Tested on **Node.js 24.14.1**, npm **11.11.0**, React **19.3.1**, Vite **8.4.0**
and TypeScript **5.9.3**. Use Node 24; exact dependencies are pinned in
package.json/package-lock.json. From this application root:

```sh
npm install
cp .env.example .env
```

Set the public API origin and desired UI host/port in `.env`, then start the
independent API using its README and your own disposable credentials:

```sh
npm start
```

The default UI address is `http://127.0.0.1:5173`. `HOST` and `PORT` are honoured;
an occupied requested port fails instead of silently moving. Vite also prevents
another CLI dev process for the same project; use a separate temporary checkout
for concurrent verification rather than disrupting an existing server.

The API URL precedence is `API_BASE_URL`, `VITE_API_BASE_URL`, then
`REACT_APP_API_BASE_URL`. Vite reads `.env` and process environment; supplied
process values override the same variable from `.env`. Configure the API's exact
`CORS_ALLOWED_ORIGINS` to include the UI origin. Only the resolved API URL is
exported to browser code; no credentials belong in these public settings.
The URL is embedded at build time, so a changed hosted URL requires rebuilding.

```sh
npm run typecheck
npm run build
```

The API URL must be configured for build/start. This application runs from its
own repository root. Deployment and direct-route SPA hosting remain unverified.

## Focused browser verification

Start the real API and UI independently first. Tests never start a competing
Playwright `webServer`. Use a dedicated local evaluation database, migrated and
seeded with all six `EVAL_ADMIN_*`, `EVAL_AUDITOR_*`, `EVAL_TECHNICIAN_*` username/
password values. Supply the same six variables to the test shell; never use
hosted passwords or a shared live database. Tests log in/out normally, replacing
tokens for their supplied accounts. Warehouse tests use unique records,
starting counts and cleanup of test-owned pallets; they never reset the database.

```sh
npx playwright install chromium
UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000 \
PLAYWRIGHT_JSON_OUTPUT_FILE=test-results/results.json npm test
```

Tests use `UI_BASE_URL`, falling back to `BASE_URL`; this is separate from
Vite's application base path. Chromium runs with one worker and a full JSON
reporter respecting `PLAYWRIGHT_JSON_OUTPUT_FILE`, with failures/skips retained.
An optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` can select an already installed
Chromium-compatible executable; normal evaluator runs use Playwright's browser.
Reports/screenshots are ignored, and traces/videos are off to limit credential
exposure in diagnostic artifacts.

**Results on 1 December 2026:** TypeScript and production build passed. All
**11 Chromium tests passed**, with no skips, using the real local Django API,
normal password hashing and a temporary SQLite database. The checks cover
login/reload validation before protected content, unchanged stored expiry,
logout and real replacement-token 401 cleanup, retryable network/503 failures,
late old-session success/401 despite ineffective cancellation, role routes,
lost logout response and keyboard/layout behavior at 320, 768, 1024 and 1440px.
No page JavaScript errors occurred in the role/navigation checks. A separate
occupied-port check and API-alias/public-environment configuration checks passed.
An interim rerun stopped before login because the harness's busy-port probe
shared an optimizer cache: three tests timed out, one was interrupted and seven
did not run. Separate caches fixed the harness; the final full run passed all
11 tests in 9.3 seconds, with no assertions removed.

Testing used installed Chrome for Testing 151 via the executable-path override.
The verification copy had separate ports/cache and isolated data to preserve an
existing development server. Screenshots and an agent-browser inspection of
the login page supported the focused UI review. Network/timing fault injection
is deliberate; successful authentication and recovery use the real API.
A separate controlled-age check changed only a token in that owned test database;
the real API returned `token_expired`, and browser reload cleared session state
without showing protected content.

**Slices 5–7 results:** the expanded suite passed **16 Chromium tests** with
no failures or skips in 21.4 seconds against the real local API and an isolated
SQLite file. Five warehouse/dashboard checks add real Load/details/Unload with
API persistence assertions, Cancel/Escape, layouts at 320/768/1024/1440px,
other-account changes within five seconds, auditor mutation controls, failed
stock-read recovery and a real committed load whose response is dropped.
That lost-response check observes refresh and exactly one write/revision change;
no request is replayed. Dashboard checks assert the seven exact dated samples
and separate live counts. A preceding 15-test warehouse/session run also passed.
The five warehouse/dashboard tests also passed against the same changed database
without reseeding (12.1 seconds). A final full run passed all 16 in 19.4 seconds
after removing a fixed seeded-B2 assumption; only the permanent A1 structure
is required to establish that the map is loaded.
TypeScript and the production build passed with Radix Dialog 1.3.1.

Focused source review corrected stale-response handling, pending intent loss
across retryable session gates, validation-field feedback and modal focus
restoration. An agent-browser accessibility-tree inspection and warehouse
screenshot supported review; no full accessibility audit is claimed.

Administration/reset races, comprehensive uncertain-response combinations,
a distinct timeout browser case, PostgreSQL, screen-reader testing, full
evaluator reproduction and hosted browser behavior remain gaps.
The expiry browser check is supplemental to the repeatable 11-test suite;
backend controlled-expiry checks are recorded in the API README. Demo usernames
and hosted URLs/password delivery will be documented when hosting is authorized;
no hosted credentials or URLs are claimed here.
