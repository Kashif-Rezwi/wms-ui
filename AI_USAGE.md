# AI usage

## Repository setup

OpenAI Codex assisted with the initial repository setup using the supplied
assignment brief, existing project notes and the user's repository-boundary
instructions. It inspected the files and Git/GitHub state, prepared minimal
README and ignore files, and used Git and GitHub CLI to establish the
repositories and branches. A second Codex agent reviewed the proposed
repository boundaries and verification checks.

Repository verification confirmed anonymous HTTPS access, published `main`
and `develop` branches, a fresh standalone clone, root-level files and ignore
rules that allow example environment files and future dependency lockfiles.
The README, ignore rules and disclosure were also reviewed against the
supplied requirements.

Those checks described repository setup at that time. Subsequent work is
recorded below; this is not a claim that all work occurred in one conversation.

## Requirements, design and API assistance

Codex helped interpret the assignment, research feasibility against official
sources, define the models/API/session/history decisions and prepare ordered
implementation slices. Independent agent reviews informed the earlier design
and planning. The user's reviews and corrections changed session persistence
from memory-only to sessionStorage with `/me/` validation, and selected opaque
tokens and labelled completed-day samples instead of stock-change history.

Codex also implemented the API foundation, atomic seed, probes, opaque-token
authentication and current-role checks, and authored their backend tests.
Corrections included preserving matching seed password hashes and repairing a
database-error test fixture without weakening assertions. The API README
records the earlier 51-test authentication suite and isolated CLI/HTTP evidence;
subsequent warehouse/dashboard assistance and checks are recorded below.

## UI foundation and restored sessions

Codex implemented the React/TypeScript/Vite foundation, native fetch client,
small AuthProvider, accessible login and responsive role-aware navigation.
Later feature pages are labelled pending. The `frontend-ui-engineering` skill
guided implementation; the bundled `web-design-guidelines` supported a focused
source review. Skill examples did not add a state/styling platform, Storybook
or other unnecessary tooling. Radix remains deferred until dialogs are needed.

The implementation separates a stored token from a validated identity. It
uses request cancellation plus a session generation to reject obsolete results,
preserves tokens through retryable failures and leaves absolute expiry unchanged.
Review corrected background validation to retain the mounted page on success,
disabled automatic VITE_* environment exposure and strengthened the stale-response
tests to wait for the old response before checking the newer session.

Codex authored 11 Playwright checks using the real local Django API and isolated
temporary SQLite data with normal password hashing. All passed, including reload
gating, unchanged stored expiry, real replacement-token 401 cleanup, network/503
retry, late responses despite ineffective abort, role routes, lost logout
response and keyboard/responsive layouts. Fault injection supplied timing and
transport failures, not a substitute business backend. A second passing run
included the strengthened old-response assertions. Full JSON reporting,
TypeScript, production build, strict-port and API alias/export checks passed.
A supplemental browser check aged only a token in the owned temporary SQLite
database, verified a real API `token_expired` response and observed cleanup on reload.

Verification preserved an existing checkout server by using a temporary UI
copy with separate cache/ports. Screenshots at desktop/320px and agent-browser
login inspection supported visual/source review; no screen-reader pass is
claimed. The initial dependency install used the shell's Node 26 and warned
about the intended engine; build and browser verification used Node 24.14.1.
An interim harness cache collision caused three pre-login timeouts; that run
was stopped with one interrupted and seven unrun tests. Giving its busy-port
probe a separate optimizer cache resolved the failure. The final 11-test run
passed with assertions intact, including return to an allowed requested route.

## Connected warehouse and dashboard

Codex and parallel agents implemented coherent warehouse/shuttle API endpoints,
transactional stock operations, connected React map/details and Radix dialogs,
visible-session refresh and the live/sample dashboard. Agents independently
reviewed integrity and affected UI using the selected frontend skills. The
implementation follows the agreed contracts; no external application template
was reused. Radix Dialog 1.3.1 supplies reusable modal behavior.

Corrections preserved entered values after validation errors, required an
explicit new intent after conflict/uncertainty, compared refreshed stock with
original intent without claiming causation, retained pending operation knowledge
across temporary identity failures and restored focus after dialog dismissal.
Codex authored the backend and browser checks: 64 backend tests passed, plus
an independent file-SQLite contention rehearsal with one success/one conflict
and exactly one stock change. All 16 real-API Chromium tests passed, including
persisted Load/Unload, another account's update, stale reads, dropped committed
write response and exact labelled dashboard samples. The UTC-rollover backend
check verifies date stability. The five new browser tests passed again without
reseeding; after removing a fixed seeded-pallet assumption, the full 16-test
suite passed again in 19.4 seconds. TypeScript/build and focused source review passed.
Administration was not started because its implementation/race verification
could not fit the pre-deadline feature cutoff; no completion is claimed.

## Administration, finishing and reproducibility

Codex and parallel agents implemented the versioned admin API and accessible
user forms with password validation, self/last-admin protection, current-role
checks and reset/disable revocation. The existing Profile → User → Token lock
order and login hash recheck were retained. Focused backend checks cover both
reset/login orderings and simultaneous same-version edits using isolated file
SQLite; the suite now passes 71 tests. UI review added the specified live pallet
inspection table, labelled battery meter and noninteractive A1.

The initial full 18-test Chromium run passed. Expanding coverage exposed two
test defects: a timestamp-derived password was too similar to its username and
a battery-text locator matched both the new meter and text. Independent random
passwords and explicit meter/text assertions corrected the fixtures without
weakening validation. A further locator correction moved background-list inspection after modal
closure. The final expanded suite passed 19/19 in 28.7 seconds; the failed
interim runs remain disclosed in README.md and an ignored full JSON report.

Fresh standalone application copies used new Python/Node dependency installs,
real migrations/seed, admin HTTP operations, repeat setup preserving changed
stock/non-demo records/tokens, and restart persistence. Separate API URL alias,
HOST/PORT and JSON-reporter checks passed. The latest UI also passed an independent
fresh install/build/start check. Copies never depended on the coordination
checkout. Browser data was isolated; seed passwords were not reset by tests.
The optional prior-work server indicator was deferred to protect required
verification and documentation. Release/deployment gates remain open. A supplemental real-browser rehearsal
created a non-demo admin only in the owned test database and verified confirmed
and lost-response self-reset, local cleanup and old/new password behavior;
organizer seed passwords were unchanged.

## Reuse and remaining uncertainty

No application template or another candidate's solution was copied. React,
Vite, React Router, TypeScript and Playwright are dependencies, with versions
in package.json/package-lock.json. The user's existing MIT
[server-active-indicator](https://github.com/Kashif-Rezwi/server-active-indicator)
is selected for later reachability-only integration; it is not installed or
integrated here. When used, disclose the library as prior work and identify the
new WMS integration separately.

Core application behavior is implemented, locally checked and deployed. Current
hosted verification and its transport/timing failures are disclosed below and in
README.md. A separate synthetic timeout browser case and screen-reader use remain
unverified; future provider availability and quota headroom are not established.
Backend controlled expiry is tested separately. Browser sessions were exercised
with installed Chrome for Testing 151, not a fresh evaluator-installed browser.
Codex prepared the code, tests and documentation; the user remains responsible
for understanding, reviewing and defending the submitted implementation.

## Execute-gap corrections and portable checks

Codex corrected account-read ordering, truthful saved-versus-refreshed feedback,
stale open-dialog confirmation and test cleanup ownership after a source review
found gaps not covered by the prior passing suite. Three deterministic real-API
browser regressions hold obsolete responses, fail post-save reads and exercise
mobile stale-dialog recovery. A cleanup regression replaces a test pallet between
cleanup's observation and write and verifies the replacement survives.

Essential reset/login/admin/stock race assertions now live in backend tests.
A small temporary-file SQLite test runner preserves the one-winner assertion
instead of retrying mutations or accepting two failed writers; shared in-memory
SQLite had intermittently produced two busy responses. The self-reset browser
assertions and explicit local-only non-demo fixture are portable repository
files, with verified restoration of the fixture password. Production preparation
added pinned Gunicorn, environment/database/proxy guards, scripts and seven
configuration tests plus a real local server smoke check. No hosted database
was used, altered or provisioned. These changes require new candidate checks;
earlier 71/19 results are historical, not proof of these edits.

Final verification used fresh standalone application roots with new pinned
dependency installs: 82 backend tests passed and 24 real-API Chromium tests passed
twice (36.7s/34.7s, no skips/flaky results), with changed stock retained and the
self-reset fixture restored between runs. An immediate repeat had three sign-in
failures consistent with the unchanged 60/minute rate window; its JSON is retained.
Respecting that window resolved the repeat without loosening the limit or tests.
The source package/report hashes were refreshed after these changes. No provider
resource, hosted database, release commit or submission was changed.


## Existing Render release review

Codex reviewed the current UI source and retained test reports against their file
hashes, then repeated the production build with an explicit HTTPS API URL. The
82-backend/24-Chromium local evidence remains applicable to the unchanged runtime
candidate. Review identified an existing Render static site targeting `main`,
configured UI/API URLs, and an earlier `31f3053` UI deployment that failed during
`npm ci`. No new UI dependency or runtime change was needed by this review.
A later isolated check used an owned temporary PostgreSQL 15.14 cluster with
TLS: all 82 API tests and the four concurrency cases passed, without touching a
hosted database. Codex corrected the existing Render UI API URL from its placeholder
to the configured API, selected Node 24.14.1 and verified the saved SPA rewrite.
API production/proxy/CORS/host, readiness and script settings are configured; the
existing Free PostgreSQL 18 target reports expiry on 31 December 2026.

After explicit authorization, Codex committed/pushed the reviewed application
branches, merged them into deployment `main` and deployed exact revisions through
the existing setup. Production checks/migrations/seed, real demo-role access,
HTTPS/CORS/SPA and an ordinary API restart were checked. The same opaque token,
all stock and account state survived the restart; uniquely owned probe records
were cleaned using observed UUID/version safeguards. Demo passwords and original
stock were preserved; no new provider resource or paid upgrade was created.

Two full hosted Chromium runs each had 21 passes, two failures and one intentional
local-only self-reset skip. Failures involved remote timing/connection resets;
the focused two-case repeat passed. README.md records commands, results and the
unproven transport cause without claiming a fully passing hosted suite. Playwright
overwrote the first hosted report during output cleanup; the full second report,
focused report and archived local reports are retained outside that directory.
Authentication diagnostics are redacted. The optional indicator remains deferred;
submission, quota confirmation and qualified availability remain separate gates.


## Stage 6 evidence reconciliation

Codex compared the published source, packaged full JSON and documentation, then
made local factual documentation corrections. The retained 06:56 full report
contains the administration dashboard GET reset and stock-recovery sign-in
expectation failure; the different 06:49 failures were earlier observations
whose JSON was overwritten, not reconstructed evidence. A new targeted run
passed 3/3; the unchanged full hosted suite with a 90-second allowance passed
23 tests, failed none and intentionally skipped the isolated self-reset fixture.
The default test allowance, assertions, server throttle and runtime code were
unchanged. Sixteen authenticated read probes and paginated provider logs informed
the investigation; no definitive transport cause was established. Read-only
Billing inspection confirmed current quota headroom. The owner subsequently
confirmed card-free hosting and closed assessment submission after the missed
deadline, while continuing the project independently. Published
SHAs and proposed documentation corrections are separate in the refreshed review
package. The verification follow-up made no release or submission change. A
subsequent owner request authorizes local documentation commits on develop;
pushing, main promotion and deployment remain separate actions. No assessment
submission or deadline extension is claimed.
