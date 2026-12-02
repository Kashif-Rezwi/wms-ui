# WMS design

**Implemented:** login/restored sessions, connected warehouse map and
pallet details, Load/Unload dialogs, shuttle status and the live/sample dashboard.
Versioned account administration/reset/revocation is also implemented. The
existing Render deployment is live;
[README hosted evidence](README.md#hosted-verification--2-december-2026) records
actual checks and remaining delivery limits. The
[API README](https://github.com/Kashif-Rezwi/wms-api#readme) owns endpoint,
field, validation and error contracts and identifies implemented API routes.

## Interpretation and architecture

Build a small, explainable warehouse workbench. Everyone inspects stock and
shuttle data; technicians move pallets, auditors inspect occupancy/history,
and admins also manage access. A1 is a transient transfer point; the other
24 locations each store one pallet. Operations complete immediately.

Choose React 19, strict TypeScript, Vite, React Router in declarative mode,
native fetch and small React contexts. Use Radix Dialog for modal behavior,
native form controls, CSS and a small SVG chart with a text equivalent.
Node.js 24.14.1, React 19.3.1, Vite 8.4.0 and React Router 7.18.7 are exercised
with strict TypeScript and an npm lockfile. Radix Dialog 1.3.1 supplies modal
focus/containment; no extra state, styling or component platform was added.
[Vite](https://vite.dev/guide/), [React Router](https://reactrouter.com/start/declarative/installation),
[Radix Dialog](https://www.radix-ui.com/primitives/docs/components/dialog)

Django REST Framework provides authentication, permissions and serializers,
using Django account/password helpers. SQLite serves local evaluation;
Render hosts the UI and API separately with managed PostgreSQL 18. Hosted
files are ephemeral, so SQLite is not hosted storage. Migrations/seed, HTTPS
and ordinary restart persistence are verified on the existing resources;
provider limits and remaining delivery gates are recorded in README.md.

An API client handles token headers, envelopes and errors. AuthProvider owns
session restoration/validation and the `sessionStorage` token. WarehouseProvider
owns snapshots, refresh and pending stock intent, remaining
mounted across routes and retryable session gates within a session generation.
Pages compose map/details, stock/admin dialogs, shuttle, dashboard and users.
There is no Redux, mutation queue, offline stock store or scheduled worker.

## Models and relationships

- Django User has one Profile holding the authoritative application role,
  version for edits and optional demo ownership. Staff/superuser flags do
  not bypass application permissions.
- A user has at most one opaque Token, with creation time used for expiry.
- Singleton WarehouseState holds revision and initialization state. All 25
  Locations belong to it and retain a version counter, including when empty.
- A current Pallet has a UUID and one storage Location. Unload deletes it;
  reuse of its number/barcode is allowed afterward, with a new UUID on load.
- One read-only Shuttle stores identifier, status and battery percentage.
- There is no movement log or history table; the sample chart is independent
  of persisted current stock.

The API enforces capacity, valid locations, trimmed required text, positive
whole quantities and case-sensitive uniqueness of current pallet numbers
and barcodes. Mirror its documented type/length/quantity limits in forms.
Server validation is authoritative. Quantity counts units, not occupied slots.
A1 cannot have a stored pallet, and rejected changes leave stock unchanged.

## Authentication and current-role access

Login returns an opaque token, `expires_at` and current user. Its lifetime is
**eight hours from issue**, without sliding renewal. Send
`Authorization: Token ...` over HTTPS and retain the token in `sessionStorage`.
Restore it after a page reload in the same tab, then call `GET /api/auth/me/`
to validate the session and fetch current permissions before showing protected
content. Restoration and validation never extend the original expiry.
Login replaces the user's previous token; multiple simultaneous sessions for
the same account are not supported.
Different users can remain active together. There is no JWT or refresh flow.

Every protected request checks expiry, activation and the current database
role. Admins have every feature; auditors inspect common data/dashboard;
technicians inspect common data and Load/Unload. Only admins manage accounts.
UI navigation/actions reflect this, while backend permissions also deny direct
API attempts. Role changes keep the token but change access on the next check;
deactivation and password reset revoke it. Login/reset ordering prevents an
old-password login racing a reset from minting a new valid token afterward.

Logout deletes only the presented token, then clears the stored/in-memory
token, local identity, drafts and private data. Clear locally even if its
response is lost; server revocation is then unconfirmed until a later login
replaces the token or it expires.
A `401` clears stored/in-memory session state and offers login. Temporary
network failures, timeouts or server errors retain the token and show retryable
feedback rather than signing out. During restoration, keep protected content
hidden until `/me/` succeeds; Retry validates the same token, which may have
expired or been revoked meanwhile. Browser storage adds no backend persistence.
A `403` refreshes identity and returns an unauthorized page to the warehouse.
Neither `401` nor `403` means the server is inactive. Requests already in
flight are not retroactively cancelled.

The implemented session states are **signed out**, **signing in**,
**validating**, **authenticated** and **retryable**. Reload starts in validating,
with no cached user/role shown. A successful `/me/` opens the workspace; a
temporary failure retains the token and offers retry or deliberate sign-out.
Background identity checks run every two seconds while visible and on focus;
successful background checks keep the current page mounted. Failed validation
withholds protected content until recovery. No read changes the stored expiry.

Each login/logout/401 cleanup advances a session generation. Old responses
cannot alter a newer session even if aborting their request has no effect.
Logout clears local state immediately; a lost response reports unconfirmed
server logout only if that same signed-out generation is still current.
The API client has a 12-second request timeout and never automatically retries.

Admins create auditor/technician accounts, change those roles, reset passwords
and disable/re-enable access. There is no public signup or admin promotion.
Self-disable/demotion and removing the last active admin are rejected.
Self password reset is allowed with an explicit sign-out warning. New/reset
password policy and organizer seed-password handling remain distinct, as
specified in the API contract. No passwords/tokens enter logs or URLs.

## Stock integrity, conflicts and uncertain outcomes

Capture the selected location version for every intent; Unload also captures
the pallet UUID. The server's short atomic transaction first writes the
singleton, then re-reads actor access and location state. It validates the
precondition, changes stock and increments that location version. Database
constraints protect occupancy and identifiers; failure rolls back revision
and stock. This deliberately serializes a tiny warehouse on SQLite/PostgreSQL.

A snapshot reads locations, optional pallets and joined revision in one SQL
statement; counts derive from those same rows. Prepare mutation snapshots
inside the transaction, then respond after commit. Separate count/revision
queries could describe different moments. Ignore older response revisions.

Load collects pallet number, barcode, item name, quantity and a free destination.
Unload confirms the selected pallet/location and removes it through A1 with
no separate clear step. Disable duplicate stock submissions in that tab while
pending. Success adopts the returned snapshot and announces the result.
Show `400` field errors; on `409`, refresh and explain the changed slot or
identifier conflict while retaining entered values.

**Never automatically retry a mutation.** A timeout/abort, lost response,
non-JSON proxy error or unexpected 5xx may follow a committed operation.
Mark the intent unconfirmed and fetch fresh state. Compare location version,
pallet UUID and details; report what is currently visible without claiming
who caused it. Other operations can obscure the result. If inconclusive,
say so and require a deliberate fresh intent. Never silently put a newer
version onto the old request. Versions reject stale replay even after a slot
is emptied and reused; UUIDs protect a replacement pallet from an old Unload.

No idempotency ledger or movement audit trail is included. It cannot reconstruct
every lost-response sequence, making refresh/reconciliation essential.
Versioned account edits also refresh before a deliberate retry; an uncertain
self-password reset clears the session and asks the user to sign in.

## History: completed-day reproducible samples

Choose the allowed **sample history** instead of stock-change tracking.
Return the seven completed UTC dates before today, excluding today.
For each Gregorian date with ordinal `n` (1 January AD 1 is 1), use
`occupied = (n * 7 + 3) % 25` and `free = 24 - occupied`.
The source is labelled `synthetic_samples_v1`; dates are ascending.

The same completed date keeps its value after midnight or reseeding. This
needs no history table, event log, cron, future fixture rows or writes during
auditor reads. Real accounts, stock and shuttle values remain persistent.
Samples are illustrative and independent of current stock; the last sample
need not match live counts.

The dashboard separates **Live now** cards from **Sample history — seven
completed UTC days**. Explain the distinction next to the chart. Give each
bar exact dated values through labels/tooltips and an accessible text/table
equivalent, with occupied/free legend. Real historical analytics are deferred.

## Responsive screens, navigation and dialogs

Use a light warehouse workbench with system fonts, clear borders, strong text
contrast and restrained accents. Green/free and red/occupied states include
text or icons; A1 has a distinct transfer treatment. No external font or
decorative animation is necessary.

- `/login`: labelled username/password form, generic failed-login message,
  submitting state and retry-after feedback. Return to an allowed internal
  route after login, defaulting to `/warehouse`.
- `/warehouse`: live counts/freshness, full 5×5 map and legend, permitted Load
  action, selected-location details and Unload confirmation. Place map/details
  side by side on wide screens and stack on narrow ones. Keep five columns
  visible at 320px with readable codes and targets about 44px. Storage cells
  are native buttons with code/state labels, visible focus and `aria-pressed`;
  A1 is noninteractive information. Avoid an incomplete ARIA grid scheme.
- `/dashboard`: admin/auditor live cards, sample chart and live pallet list.
  Stack content on mobile; tables wrap or become cards without page overflow.
- `/shuttle`: all-role identifier, textual status and labelled battery bar
  with exact percentage. No editing or simulation.
- `/users`: admin account list and create/role/reset/disable actions. Display
  username, role and access state. Use versioned edits and explicit reset or
  removal confirmations; never display stored passwords.

The shared header shows identity/role and logout. Show permitted navigation,
wrap it on small screens, mark the current page and offer a main-content skip
link. Static hosting serves the SPA entry for direct UI paths, including
the login URL; API paths stay on the API origin.

Dialogs have titles/descriptions, persistent labels, inline errors, an error
summary and a focus target for the first invalid field. Use Radix's modal
focus containment, Escape and restoration, then verify them in this app.
Dialogs fit mobile viewports, scroll internally and retain visible actions;
initial Unload focus is Cancel. Escape/Cancel dismisses the presentation but
cannot undo an in-flight server operation. Keep pending intent outside the
dialog until confirmed or reconciled. Administration dialogs stay open while
saving to retain their outcome context; uncertain/conflicting results refresh
the list and require a deliberate new action.

## Loading, stale state and five-second freshness

Poll warehouse and identity every **two seconds** while authenticated and
visible, with one outstanding read per resource. Warehouse and dashboard
reads use this same visible two-second polling interval. Refresh immediately on
entry/focus, confirmed mutations and conflicts. Refresh dashboard live counts
and shuttle values on their visible pages. Verify another active session's
change appears within five seconds under normal conditions using actual
two-context tests, not a timer-only assertion.

Cancel/ignore obsolete reads on route/session changes. An older GET must not
replace a newer mutation snapshot. On resume, refresh before enabling writes.
Background reads retain loaded content. Show last successful update time;
mark stale after a read failure or over five seconds without success, and
disable stock submission until fresh state returns.

Initial reads show labelled loading; initial failures show an explanation and
Retry. Business errors stay with their page/form. Announce user results and
status transitions without narrating every background poll. Respect reduced
motion; check keyboard use and contrast at desktop and mobile widths.

The optional integration is currently deferred while release gates remain open.
The agreed later integration uses the candidate's pre-existing MIT
[server-active-indicator](https://github.com/Kashif-Rezwi/server-active-indicator)
as a shared, non-blocking server-active banner targeting public `/health/`.
It indicates reachability only, separately from stock refresh and `/ready/`.
It cannot repair cold starts, quota suspension, database expiry or business
errors, and its Retry never resubmits a stock action. Pin/attribute the actual
package and verify browser behavior later; core features do not depend on it.

## Setup, evaluation and focused verification

Both applications run from their repository roots. Map `API_BASE_URL` first,
then `VITE_API_BASE_URL`, then `REACT_APP_API_BASE_URL` into one public API URL.
Never expose all environment values. `HOST`/`PORT` control the UI server;
fail on a busy requested port. Tests use `UI_BASE_URL`, then `BASE_URL`;
Vite's application base path is unrelated. Only the resolved public API URL is
exported; automatic `VITE_*` exposure is disabled. Requested ports are strict.
The API README owns migration/seed/environment details; the UI README records
actual install/build/browser checks and remaining gaps.

Fresh setup reads all six `EVAL_*` credentials, initializes 25 locations, one
shuttle and eight demo pallets. Repeating seed updates only owned accounts
and never resurrects unloaded stock or resets ordinary data. Historic samples
need no database seed. No universal password, destructive default reset or
public test-reset endpoint is provided.

Use Chromium with the real running UI/API and one Playwright worker for a
shared warehouse. Use unique test records, starting counts and cleanup only
of test-created records; never reset passwords or disable supplied demo accounts. Prioritize:

- Technician login → Load → details/counts → Unload, persisted API readback,
  and rejected occupied/invalid destinations.
- Auditor inspection/dashboard and denied direct stock mutation; technician
  dashboard denial; admin create/change-role/reset/remove-access for a
  disposable account, including rejection of revoked tokens.
- Session reload, unchanged expiry, revocation and temporary-failure recovery
  follow the [API session checklist](https://github.com/Kashif-Rezwi/wms-api#seed-and-verification-obligations),
  including no protected-content flash before restored-session validation.
- Two-session freshness; competing loads with one state change; stale Unload
  after replacement; a committed real API write with its response deliberately
  dropped, followed by refresh and proof of no automatic second mutation.
- Mobile/keyboard dialogs, stale-state write prevention and separate sample/
  live labels. API tests cover expiry without waiting eight hours, reset/login
  ordering, rollback, seed twice/after unload and UTC midnight sample dates.

Check portable integrity on SQLite/PostgreSQL before delivery. The evaluator
starts both servers: omit Playwright `webServer`. Its noninteractive command
must emit complete JSON at `PLAYWRIGHT_JSON_OUTPUT_FILE`, with failure-only
filtering disabled. Record passes/failures/skips honestly. **11 focused Chromium
session/navigation tests passed in Slice 4**, including real API login,
delayed restored validation, network/503 recovery, real token replacement,
old-response protection, lost logout response and responsive keyboard checks.
Fault injection controls timing/failures; it does not replace the real login API.
The local feature suite passed 24 real-API Chromium tests twice; the README
records independent setup, isolated PostgreSQL and separate hosted results.
Exhaustive failure combinations remain untested.

## Account freshness and local production preparation

Account reads use a generation guard and cancellation. Starting a mutation
invalidates prior reads; after its response a new GET is required. Saved and
refreshed are reported independently. A failed refresh retains stale content
and prevents another mutation; retry performs only a read. Stale/changed open
dialogs retain drafts but require successful refresh, explicit review of current
account/version and a separate confirmation. No old precondition is silently
upgraded or mutation automatically retried.

The API now has a separate explicit production mode requiring PostgreSQL and
rejecting SQLite overrides. Gunicorn serves one worker/two threads, keeping the
existing process-local login throttle's stated limitation. HTTPS proxy trust is
explicitly enabled only behind the configured trusted edge. `/health/` and
`/ready/` preserve their actual status on internal HTTP probes; business routes
redirect to HTTPS. Local evaluator mode retains SQLite/loopback behavior.
Production configuration and a deliberately database-unavailable serving smoke
check are verified locally. Hosted migration/seed, HTTPS and restart persistence
also pass; isolated PostgreSQL contention tests are separate evidence, not
destructive hosted tests. README.md records remaining delivery limits. The
optional indicator remains deferred and independent of freshness.
