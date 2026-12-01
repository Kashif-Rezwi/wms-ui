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

## Reuse and remaining uncertainty

No application template or another candidate's solution was copied. React,
Vite, React Router, TypeScript and Playwright are dependencies, with versions
in package.json/package-lock.json. The user's existing MIT
[server-active-indicator](https://github.com/Kashif-Rezwi/server-active-indicator)
is selected for later reachability-only integration; it is not installed or
integrated here. When used, disclose the library as prior work and identify the
new WMS integration separately.

This is a partial application. Administration/reset workflows, PostgreSQL
runtime checks, full evaluator reproduction, a separate timeout
browser case, screen-reader use and hosted deployment remain unverified.
Backend controlled expiry is tested separately. Browser sessions were exercised
with installed Chrome for Testing 151, not a fresh evaluator-installed browser.
Codex prepared the code, tests and documentation; the user remains responsible
for understanding, reviewing and defending the submitted implementation.
