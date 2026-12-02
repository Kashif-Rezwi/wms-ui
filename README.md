# WMS UI

React + TypeScript warehouse workspace.

- UI repository: <https://github.com/Kashif-Rezwi/wms-ui>
- [API repository and setup README](https://github.com/Kashif-Rezwi/wms-api#readme)
- [Design and trade-offs](DESIGN.md) · [AI assistance disclosure](AI_USAGE.md)
- Live Render [UI](https://wms-ui-bs8j.onrender.com),
  [login](https://wms-ui-bs8j.onrender.com/login) and
  [API](https://wms-api-ymqz.onrender.com).

## Implemented scope

Core features provide login/restored sessions, role-aware navigation, the connected
warehouse map/details, transactional Load/Unload dialogs, persisted shuttle
status and an admin/auditor dashboard. Live counts are separate from seven
labelled reproducible history samples and live pallet inspection. Admins can
create users, change roles, reset passwords and disable/re-enable access.
The optional server-active-indicator remains deferred. The reviewed application
is deployed; actual checks and remaining limits are recorded below.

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
own repository root. Hosted direct-route SPA checks are recorded below.

## Focused browser verification

Start the real API and UI independently first. Tests never start a competing
Playwright `webServer`. Use a dedicated local evaluation database, migrated and
seeded with all six `EVAL_ADMIN_*`, `EVAL_AUDITOR_*`, `EVAL_TECHNICIAN_*` username/
password values. Supply the same six variables to the test shell; keep hosted
passwords and shared live data out of ordinary local evaluation. Tests log in/out normally, replacing
tokens for their supplied accounts. Warehouse tests use unique records,
starting counts and cleanup of test-owned pallets; they never reset the database.

```sh
npx playwright install chromium
UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000 \
PLAYWRIGHT_JSON_OUTPUT_FILE=test-results/results.json npm test
```

Before repeating a run, preserve its JSON outside Playwright's `test-results`
output directory, which the next run cleans. An absolute
`PLAYWRIGHT_JSON_OUTPUT_FILE` outside that directory also preserves reports.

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

Administration now has real-API Chromium coverage for a disposable account's
create/role/disable/re-enable/reset flow, current permissions and token
revocation, keyboard containment/Escape/focus restoration and mobile layouts.
The test leaves only its own disabled account record and never changes seed
passwords. Backend reset/login and same-version edit races are recorded in the
API README. An initial 18-test full run passed; the final expanded suite passed **19/19**, zero failed/skipped, in **28.7
seconds**, against that same changed isolated database. The full JSON report
was retained locally at `test-results/slices813.json` (ignored), respecting
`PLAYWRIGHT_JSON_OUTPUT_FILE`. A supplemental isolated-browser check also passed confirmed and lost-response
self-reset: both clear sessionStorage, reject the old password and accept the
new one. It used an extra non-demo admin fixture in the owned test database,
leaving organizer seed passwords unchanged.
The account test also opens a second browser
session to verify current-role navigation and revocation. A stale-edit and real
committed-create/lost-response case confirms deliberate review and no replay.

Interim expanded runs recorded 17 passed/2 failed (a password fixture too similar
to its username; an ambiguous battery locator), then 18 passed/1 failed (a locator
inspected modal-hidden background content). Independent random passwords,
explicit meter/value checks and inspecting the refreshed list after closing the
modal fixed those test errors; assertions were retained. The last failing full
JSON is retained as ignored `test-results/slices813-interim.json`.

Fresh standalone setup passed with new Python/Node dependency environments,
migration/seed, repeat setup preserving live/non-demo state and tokens, ordinary
API restart persistence, and independent UI start/direct `/users` routing.
All API URL aliases, HOST/PORT and full JSON configuration were checked. The
latest UI table/meter changes also passed a fresh standalone npm install/build.
These were working-tree rehearsals, not verification of a published release SHA.

Comprehensive uncertain-response combinations, a distinct timeout browser
case and screen-reader testing remained gaps at that local checkpoint.
The expiry browser check is supplemental to the repeatable 11-test suite;
backend controlled-expiry checks are recorded in the API README. Demo account
access and later hosted checks are recorded below; no hosted credentials are
included here.

## Release preparation and open gates

The optional server-active-indicator is deferred and is not installed. Existing
retry/stale states communicate failures without keepalive or durability promises.

The existing Render static site is configured to deploy `main`; its earlier
`31f3053` deployment failed during `npm ci`; the reviewed implementation then
deployed successfully. The existing UI settings
now use Node 24.14.1, `API_BASE_URL=https://wms-api-ymqz.onrender.com` and the
verified `/*` → `/index.html` rewrite. API production/proxy/CORS/host settings,
`/ready/` and build/start scripts are configured. The existing Free PostgreSQL
18 database expires on 31 December 2026. Hosted checks are recorded below.
The verified hosted usernames are `demo_admin`,
`demo_auditor`, `demo_technician`, with distinct private disposable passwords.
Local credentials always come from the six evaluator variables.

The submission requires the public repository URLs above, a final full
40-character commit SHA for each application, hosted/login URLs, private demo
credentials in their separate fields, `npm test` and primary README path
`README.md`. Exact published source revisions must match the delivered candidate.
The 1 December 23:59 IST deadline passed without submission. Assessment
submission is closed; work continues independently to complete the project.

## Execute-gap corrections — 2 December 2026

Account changes and list refresh are separate outcomes. A post-edit read starts
after the mutation, invalidates older reads and reports a saved change even if
the list refresh fails. Refresh-only retry never resubmits the change. An open
stale/changed dialog blocks submission until a successful refresh, explicit
**Use refreshed account data** review and a separate confirmation with that
version. Draft fields remain available; conflict/uncertainty never replays a write.

Pallet test cleanup verifies the test's original location, UUID, version,
pallet number and barcode. It sends the original preconditions and leaves
changed/replacement stock untouched, including a replacement between its read
and write. Three account recovery regressions and a cleanup race regression
exercise these behaviors against the real API, including mobile keyboard use.

The portable self-reset test uses a separate disposable admin fixture described
in the [API setup README](https://github.com/Kashif-Rezwi/wms-api#current-local-acceptance-checks--2-december-2026).
Supply its `SELF_RESET_ADMIN_USERNAME`/`SELF_RESET_ADMIN_PASSWORD` in addition to
the usual evaluator variables. It never changes supplied demo passwords and
restores the test account's original password after either response outcome.
Without that optional fixture the test explicitly skips; full recorded acceptance
runs supplied it. API concurrency assertions now live in the backend repository,
not just temporary rehearsal scripts. The current backend suite passes 82 tests.

The optional server-active-indicator remains deferred. Production configuration
is now prepared in the API repository: pinned Gunicorn, fail-closed PostgreSQL
mode, trusted-proxy HTTPS and bounded connection timeouts, with a local serving
smoke check. In an owned temporary PostgreSQL 15.14 cluster with TLS, all 82 API
tests and the four concurrency cases also passed without touching hosted data.
The separate hosted PostgreSQL 18 checks are recorded below; future provider
availability, quota headroom and final delivery remain open.

**Final current-candidate results:** fresh standalone dependency/setup/build and
all **82 backend tests passed**. Full real UI/API Chromium runs passed **24/24**,
zero failures/skips/flaky results, in **36.7s** and **34.7s** on the same changed
isolated SQLite database. Reports are ignored
`test-results/execute-closure-fresh.json` and `execute-closure-repeat.json`.
The five added tests cover three account-recovery cases, portable self-reset and
replacement-safe stock cleanup. Mobile, keyboard and earlier session/warehouse/
dashboard assertions remain in the full suite.

An immediate-repeat rehearsal earlier had 21 passes/three sign-in failures,
consistent with aggregate login volume crossing the unchanged 60/minute window.
Its full JSON remains `execute-closure-repeat-interim.json`. The final rehearsal
waited 65 seconds between full runs and observed zero login 429s, without raising
the throttle, resetting data or removing assertions. Allow the rate window when
repeating the entire suite rapidly against one API process. Fresh standalone
rehearsals and local production smoke checks do not establish hosted durability,
provider eligibility or an exact published release's behavior.

## Hosted verification — 2 December 2026

The reviewed source deployed to the existing Free Render UI/API and PostgreSQL
18 database. Health/readiness return 200 JSON, all demo role logins and endpoint
permissions pass, HTTPS/HSTS and exact-origin CORS pass, and direct `/login`,
`/users` and `/dashboard` routes load through the SPA rewrite. The API's ordinary
restart preserved the same token, all stock UUIDs/versions/values and account
state, including a uniquely owned non-demo pallet/account. Cleanup preserved all
eight initial pallets; confirmed test-owned accounts were disabled, not deleted.

Retained hosted evidence is distinguished by report, rather than combining
failures from different runs:

- `render-release-repeat-interim.json`, **06:56:14 UTC**: **21 passed, 2 failed,
  1 skipped** in 178.0s. The administration lifecycle failed at its direct
  dashboard GET with `ECONNRESET` (`admin.spec.ts:44`); the stock-refresh recovery
  case failed in its sign-in helper's five-second A1 expectation
  (`warehouse.spec.ts:16,127`). These are the failures in the packaged full report.
- `render-release-focused.json`, **06:59:38 UTC**: those two scenarios passed
  **2/2** in 41.9s. The earlier 06:49 full run was reported as 21/2/1, but its
  JSON was overwritten. Its different reported failures are historical
  observations, not retained JSON evidence; no missing report was reconstructed.
- `stage6-targeted.json`, **07:40:25 UTC**: administration, stock recovery and
  stale mobile account confirmation passed **3/3** in 55.8s.
- `stage6-full.json`, **07:43:30 UTC**: the unchanged full suite passed **23 tests,
  0 failed, 1 skipped, 0 flaky** in 185.2s using
  `npm test -- --timeout=90000`, one worker and no retries. The intentional skip
  needs the separate local-only disposable self-reset admin; both isolated local
  24/24 runs supplied that fixture and passed it.

These hosted diagnostic runs used a 90-second test allowance; assertion timeouts
and the default evaluator command remain unchanged. Administration took 33.1s
in the targeted run, exceeding the default 25-second test allowance. Do not claim
that default `npm test` passed on the hosted environment. Historical failures
remain disclosed despite the later passing run.

Sixteen authenticated Node/Chromium read probes returned 200 in 131–541ms.
Complete paginated application logs for the two earlier windows contained no
429/5xx or exception/worker-timeout marker; HTTP latency metrics were denied on
the Hobby plan. The dashboard reset had no matching application access entry.
These observations do not prove the transport failures' root cause or future
reliability. No automatic write replay, assertion weakening or throttle change
was used. Reports are retained outside Playwright's cleanup directory with
authentication diagnostics redacted; local full reports remain separate.
Normal evaluator tests use isolated local data, not shared hosted accounts.

Render warns Free API cold starts can take **50 seconds or more**. A 12-second
UI request may time out first: wait and retry; for stock, refresh before another
intent because the previous write may have committed. The Free database's actual
expiry is **31 December 2026, 18:24:01 UTC**, beyond the requested period through
15 December. Authenticated workspace Billing at **07:41 UTC** displayed
**0.92/750 free instance hours**, **13 MB/5 GB bandwidth** and **1/500 pipeline minutes** used;
the pipeline spend limit was $0. These are shared, potentially delayed account
observations, not guarantees. The owner confirms this hosting is card-free;
the existing account payment method was not required for this project. No new
resource, payment method or paid upgrade was added. Future availability is not
guaranteed; assessment submission is closed after the missed deadline.
