# Testing and deployment

**Local branch (`feature/ux-refresh-and-batch3-games`, 2026-12-30):** Built,
QA-audited, and UAT-verified the **7 batch-3 games** (`category-crunch`,
`memory-match`, `dots-and-boxes`, `snap`, `pass-the-poison`, `battleships`,
`bluff-cheat`), UX refresh commits, updated
`docs/proposals/multigame-v1/index.html`, and draft `v11` migration
(`supabase/migrations/20270103000000_yayplay_v11_batch3_game_keys.sql`,
unapplied remotely), bringing the local catalogue to **20 playable / 6 Coming
Soon**. QA and UAT swarm fixes applied (critical `pass-the-poison` swap
inversion and target validation, `category-crunch` `roundSeconds` + `kidsMode` +
`lastPoints` rebind + input reset, `battleships` competition tie-ranking,
`memory-match` zero-pair scoring + mismatch re-tap + rules text, `bluff-cheat`
`TurnStrip` call-window handling, `snap` rejected-version guard,
`rebindPlayer`/`setConnection` version bumps, expanded `ConfettiBurst` triggers,
TV `QrScanner` copy, Hindi `/privacy` `lang="hi"`, `hostRoom.ts`
`yay_settle_match_v9` RPC, `publishHallOfFame` pass-through to
`HostSession.start()`, and `GenericTableBoundary` on `/host`). Local Docker
Postgres 17 (`postgres:17.12.0.012` with `pg_cron`) verified migrations
`v1`–`v11`, `yay_allow_game_key` (all 20 playable `true`, 8 disallowed `false`),
`yay_settle_match_v9` settlement/idempotency/rejections, execute grants, and
RLS on all 11 room/profile tables. Verified locally: `npm run build` passed,
`npm run test:migration-target` **`10/10`**, `npm run test:release-path`
**`3/3`**, `npm test` **`39/39` files (`209/209` tests)**, and isolated
Playwright E2E **`53/53`** (run prior to the final 3 follow-up edits). No push,
PR, merge, or remote hosted migration has been run yet.

**Status (`beta` `72d6cac`, PRs #20–#24, 2026-12-30):** Merged and deployed to
`beta-yayplay` with **13 playable games** (yUno + Noughts and Crosses, Four in
a Row, Snakes and Ladders, Make 21, Ludo Blitz, Colour Clash, Simon Says, Quiz
Show, Word Rush, Fib Finder, Bomb Pass, Hot Potato Meteor), **13 Coming Soon**,
the generic `GameModule` adapter, shared `TabletopFrame.tsx` / `TurnStrip.tsx` /
`ConfettiBurst.tsx`, per-game centered `Rules` modal (`GameGuide.tsx`),
dual-side category/availability filters, red `End room` buttons, UI/UX v2, and
P10–P14. Migrations **`v1`–`v10`** are applied to the approved disposable
`yayplay-testdb` project (`bvfowszswkvmiglwplrg`: `v9` multi-game settlement,
`v10` 13-game allow-list). Two QA swarm audits (4 workers on the 5 board/card
games, 3 workers on the 7 party/word games) completed with all critical, high,
medium, and low-priority bugs fixed. Fresh full verification on `beta`
`72d6cac` (`2026-12-30`): `npm run build` passed (`4.33s`),
`npm run test:migration-target` **`10/10`**, `npm run test:release-path`
**`3/3`**, `npm test` **`36/36` files (`189/189` tests)**, and isolated
Playwright E2E **`53/53`** (`2.4m`). Live-beta multi-device UAT across the 12
new games, live `/profile` OAuth/OTP smoke testing, Grievance Officer email,
real-device acceptance, and `main`/live production promotion remain open.

**Previous baseline (`20d5f8f`, PR #17):** `beta` was deployed to `beta-yayplay` with P01A,
P02–P08, UI/UX v2, and P10–P14. Migrations `v1`–`v8` are applied to the
approved disposable `yayplay-testdb` project (`Migrate beta testdb` run
`52528054897` applied `20261231000000_yayplay_profiles_history_v8.sql`).
Production `Vercel – yayplay` was properly skipped (`Canceled by Ignored
Build Step`). Latest verification on `2026-12-29`: `npm run build` passed,
`npm run test:migration-target` passed `10/10`, Vitest unit/mocked suite
passed `33/33` files (`147/147` tests), and PR #17 CI passed `release-path`,
`checks` (including `44/44` isolated Playwright E2E tests after updating the
Hall of Fame unavailable-preview assertion in `34eba19`), and CodeQL.
Subsequent local/isolated UAT sweep on `docs/sync-beta-v8-status` (`2026-12-29`)
found and fixed 11 edge-case bugs (5 in `src/games/yuno/*`: `advance` skipping
ineligible/DQ'd players, `play-drawn` preserving `lastCard`, `rebindPlayer`
remapping `finishedOrder`, format-accurate `HostView` finished labels, and
`PhoneView` turn-rail skipping ineligible players; 6 in `src/platform/*`:
`guestPreferences` clearing corrupt JSON, `displaySession` removal listener
and closed guards, `profileAuth` code-point alias length and avatar fallback,
`profileHistory` avatar fallback and collision-safe dedupe keys, `HostPage`
`resumeRecoveredRoom` cleanup, and `DisplayPage` removing `maxLength={6}` on
`#display-code`), added regression tests plus new `src/tests/displaySession.test.ts`
and 9 isolated E2E edge-case tests, and a subsequent local Docker Supabase
17.12 verification sweep (`v1`–`v8` migrations + `pg_cron` cleanup) verified
live `/leaderboard`, live `/profile` Email OTP via Mailpit (save, reload
persistence, sign out, DPDP consent withdrawal/erasure), and multi-client yUno
(32 live turns, down from 24–30 retries in 7 actions to 4 retries in 32) while
fixing 3 more bugs (`PhoneView` duplicate `Wild Wild` top-card text with a
regression test in `phoneView.test.tsx`, `playerSession` `retry()` calling
`this.update()` before awaiting `sendPending()`, and `hostSession`
parallelizing independent `publish()` broadcasts with `Promise.all`). Final
verified totals: `npm test` `34/34` files (`173/173` tests),
`npm run test:migration-target` `10/10`, `npm run test:release-path` `3/3`,
`npm run build` (exited `0`, existing Vite `>500 kB` chunk warning only), and
isolated Playwright E2E `53/53`. Live beta `/profile` smoke testing (Google
OAuth + Brevo OTP), physical-TV/screen-reader checks, and `main`/live
production promotion remain open; see
[P13_RELEASE_CHECKLIST.md](P13_RELEASE_CHECKLIST.md).

The latest local unit run passed 123 tests, including P01A yUno rules, P02-P08 paths
and beta access rules; the
production build passed with the existing Three.js chunk-size warning, and all 39
isolated Chromium tests passed. The new visual phase was inspected in a local
browser at desktop and phone widths. A hosted round is also verified; physical
TV readability, full-match and deployment-to-live checks remain open. Mocked room
flows cover two phones, a spectator, draw-and-play, a lost confirmation,
last-card call/catch, final scoring and lobby return using shortened test hands;
synthetic PostgreSQL checks include concurrent last-seat admission and code
reservation, but are not actual
Supabase Realtime tests. In the approved disposable project the v1-v4 migrations and
Auth and private Realtime settings were applied; a guarded integration run
passed after an initial private-channel failure, including isolation of a new
game from an old still-connected channel. A hosted browser run with a
host, two phones and a spectator passed a draw, phone refresh, last-card call,
winner and return to the lobby after two test-harness corrections. A later
hosted run after shared UI changes also completed and recovered from one
stale-action rejection. The password-only beta cutover later completed a
host/two-phone/spectator round and recovered two stale confirmations. The last capacity check found 29 recent tracked test
identities; that is only a proxy, not the provider's exact usage. Wait and
recheck the 30-per-hour sign-in limit before another four-identity hosted run.
Cleanup
schedules are installed in the test project and the latest checked hourly run succeeded;
the daily job's first run and broader real-service testing remain unfinished. Use
synthetic names and the dedicated disposable project.

The approved `yayplay-testdb` project now has its CAPTCHA disabled for the
closed beta. Vercel protects Production and Preview pages with a server-only
beta password and a signed seven-day cookie. Direct Supabase calls are still
publicly possible with the anon key, so this configuration is limited to
disposable beta/test data and must not be used for main/live. The hosted
integration test passed after the cutover. A four-session hosted browser run
reached gameplay, exposed a retry/rate-limit interaction and is waiting for the
30-per-hour anonymous sign-in quota to reset before its fixed rerun.

## Local verification

- `npm test` runs local unit and mocked room tests. `npm run build` runs
  TypeScript checking and builds the app.
- `npm run test:release-path` tests the pull-request path rules. CI runs
  `check:release-path` with the pull request's base and head branches.
- `npm run test:migration-target` tests the branch, confirmation and project
  safeguards used by the manual hosted migration workflows.
- Run `$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e` in PowerShell
  to use the locally installed Chromium. Playwright starts Vite in development
  mode with placeholder service settings, independently of the default testdb
  app command. These isolated tests do not prove internet multiplayer.
- **Local Supabase + Playwright E2E stack:** `supabase/config.jsonc` configures
  a local-only stack (`auth.site_url` `http://127.0.0.1:4178`, redirect URLs
  for `127.0.0.1:4178`, `/profile`, and `localhost:4178`, anonymous sign-ins
  enabled, and raised rate limits for multi-player E2E: `anonymous_users: 500`,
  `email_sent: 100`, `sign_in_sign_ups: 100`, `token_verifications: 100`).
  `pg_cron` is intentionally **not** added to `supabase/migrations/`; on fresh
  local databases, run `scripts/local-supabase-start.ps1` (pass `-Reset` to
  rebuild local state with `--no-seed`). On Windows, the script prepends
  `C:\Users\abhis\AppData\Local\Programs\DockerDesktop\resources\bin` to
  `PATH` for the session if `docker` is not on the default `PATH`, starts
  Supabase using cached local images, and runs
  `create extension if not exists pg_cron with schema pg_catalog;` inside
  `supabase_db_YayPlay` before applying local migrations so
  `20261226000000_yayplay_cleanup_schedule.sql` succeeds without touching
  hosted `yayplay-testdb`. Then run
  `$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e:local`, which uses
  `playwright.local.config.ts` to point Vite at `http://127.0.0.1:54321` with
  the local demo anon key and `VITE_BETA_ACCESS_ENABLED=true`.
- The approved visual-baseline checks assert the 16-game catalogue, the
  data-free Hall of Fame state, and no horizontal overflow at 320px and 390px
  on the home, host, join and leaderboard routes. The current Phase 1 run
  passed these checks. A local contrast calculation returned 6.38:1 for teal
  on the background, 5.28:1 for pink on the background, 12.33:1 for muted text
  on a panel, 6.03:1 for primary-button text and 3.76:1 for control borders.
  Physical-TV viewing and real assistive-technology walkthroughs remain open.
- `npm run test:integration` targets only the approved disposable project and
  fails explicitly without its test settings. Set the following environment
  variable names outside source and chat: `YAYPLAY_TEST_SUPABASE_URL`,
  `YAYPLAY_TEST_SUPABASE_ANON_KEY`, `YAYPLAY_TEST_TURNSTILE_TOKEN` and
  `YAYPLAY_DISPOSABLE_CONFIRMED`. The confirmation must match the test
  project's hostname. Alternatively, the Windows command
  `npm run test:integration:testdb` reads `.env.testdb.local` with Node's
  `--env-file`; the shared `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
  can replace the corresponding `YAYPLAY_TEST_` variables. The test CAPTCHA
  response token and explicit confirmation are still required. After the
  approved beta password rollout disables testdb CAPTCHA, set
  `YAYPLAY_TEST_BETA_ACCESS_ENABLED=true` instead; never use a real-project
  CAPTCHA secret.
- The host setup and active-room screens keep a visible warning that refreshing
  or closing the host can lose the live match. A focused browser test checks
  the setup warning; physical host-device behavior remains open.
- To run the separate hosted browser test, set `YAYPLAY_HOSTED_E2E=1`,
  `YAYPLAY_DISPOSABLE_CONFIRMED`, `YAYPLAY_TEST_SUPABASE_URL`,
  `YAYPLAY_TEST_SUPABASE_ANON_KEY` and
  `YAYPLAY_TEST_TURNSTILE_SITE_KEY` for the approved test project, then run
  `npm run test:e2e`. Only the documented always-passing test site key is
  accepted in this mode. In the approved no-CAPTCHA beta mode, set
  `YAYPLAY_TEST_BETA_ACCESS_ENABLED=true` instead of a test site key. Alternatively, use
  `npm run test:e2e:testdb` to read `.env.testdb.local` and select hosted mode;
  it accepts the three `VITE_` settings described below plus the explicit
  confirmation. Keep values out of chat and source control.
- After approved service setup, run the real integration tests and open one
  host, at least two independent browser contexts as players, and a
  separate spectator. Sessions use per-tab storage; confirm distinct anonymous
  identities rather than assuming tabs prove identity separation.
- Join by manual formatted/lowercase code and by QR. Confirm invalid
  characters are stripped, incomplete codes are rejected, and expired, full
  and collision cases are visible. Race room creations for atomic uniqueness.
- For the in-app scanner, check camera permission and denial, invalid or
  different-origin QR codes, cancellation and camera release. Use the same
  HTTPS app origin on the host/shared display and joining device. Confirm that
  deployment headers allow camera access; a real-device scan has not yet been
  verified.
- Test phones on the same Wi-Fi and separately over mobile data against a
  reachable HTTPS deployment or approved tunnel. `localhost` on a phone is the
  phone, not the host computer. Do not expose a local server without approval.
- Simulate remote 4G/5G with browser network throttling, variable latency,
  offline/online transitions and delayed/duplicated/out-of-order messages.
  Check pending feedback, snapshots, retries and no duplicate actions. Measure
  actual latency on devices; no numeric latency target has been approved.
- Disconnect/reconnect each role; refresh a phone with its session intact and
  with it lost. Refresh/close the host and verify a clear unrecoverable state.
  Test the five-minute lease, 30-second heartbeat, 60-second seat grace, FIFO
  queue, code reuse and old-room/game topic rejection.
- Confirm each player can receive only their own hand, cannot subscribe to
  another hand or publish as host/another player, and a spectator cannot act.
  Attempt unauthorized subscriptions, forged IDs and stale memberships,
  including a connection left open through revocation. Verify private-channel
  configuration, actual policy behavior and failure handling, not UI hiding.
- Verify 2- and 10-player games, the 20-spectator limit, optional turn timers,
  last-card window, final action cards, reshuffle, empty deck, duplicate taps
  and a complete winner display. Check the visible 2D fallback when WebGL fails.

## Focused unit tests

- `roomCode.ts`: exact alphabet and length, invalid-character stripping,
  random generation and collision retry; atomic uniqueness also needs a
  concurrent database integration test, not a unit-test mock.
- `deck.ts`: exact 108-card composition and unique IDs, shuffle preservation,
  deal and number-only opening discard, reshuffle preserving top discard, and
  malformed-card validation. Do not assert a particular random order.
- `logic.ts`: legal/illegal plays and ownership, draw ends turn, all action cards,
  two-player Reverse, Wild choice and +4 without challenge or stacking,
  last-card deadline/penalty, winning effects, partial draws, optional and
  disconnect timeouts, version races and duplicate action IDs.
- Integration tests cover authorized channel directions, server-controlled
  identity/membership, snapshot ordering/resync and reconnect after loss.

## Environment and Supabase setup

The existing root `.env.example` currently names these public values, with
placeholders only:

```dotenv
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
VITE_TURNSTILE_SITE_KEY=your-turnstile-site-key
VITE_BETA_ACCESS_ENABLED=false
YAYPLAY_BETA_ACCESS_REQUIRED=false
YAYPLAY_BETA_PASSWORD=your-server-side-beta-password
```

`VITE_` values are shipped to browsers. The anon/publishable key is not a
service-role secret. The Turnstile site key is also public; its secret stays in
Supabase Auth, never in a `VITE_` variable. The CAPTCHA component is wired into
host and join identity setup and has been exercised with the provider's
test-only key.
The beta access password is server-only and must never use a `VITE_` prefix.
Set `YAYPLAY_BETA_ACCESS_REQUIRED=true` for beta production and preview
deployments. Set `VITE_BETA_ACCESS_ENABLED=true` only after the disposable
test project's CAPTCHA has been disabled. Future main/live omits all beta
settings and keeps CAPTCHA.
Keep real credentials outside source control and chat.

For the owner's local test file, use `.env.testdb.local` for the three public
`VITE_` settings above. `npm run dev` is the default testdb-mode app command;
`npm run dev:testdb` remains an explicit alias. Also set
`YAYPLAY_DISPOSABLE_CONFIRMED` to the approved test project's hostname for
hosted tests, and set
`YAYPLAY_TEST_TURNSTILE_TOKEN` to the provider's documented test response
token for the integration test. The browser test requires the provider's
always-passing test site key and does not need that response token. Do not put
the Supabase access token, service-role key, CAPTCHA secret or other secrets in
any `VITE_` variable. The Supabase CLI access token and certificate setting can
remain in the user's environment; they are not needed to run the app.

Run `npm run dev` for the local app. It starts Vite in testdb mode, loads
`.env.testdb.local`, and rejects a URL other than the approved disposable
project. Vite also reads common `.env` and `.env.local` files and gives
existing process variables priority. Keep live settings in a separate file
such as `.env.production.local`, not in a common file. The current beta app
uses the same test project for preview/demo sessions; the separate main/live
deployment remains undeployed. Node's
`--env-file` likewise leaves existing process variables in control; the
`YAYPLAY_TEST_` names take precedence over their `VITE_` equivalents in tests.
The existing URL, confirmation and CAPTCHA checks still prevent hosted tests
from targeting another project. Do not deploy the test CAPTCHA configuration.

The owner created a dedicated disposable free-tier project, `yayplay-testdb`,
and approved its use for local development, beta preview/demo sessions and
tests. Keep data in that project disposable; it is not the production backend.
Access, anonymous Auth and private Realtime are configured for this project;
one hosted round is verified, while physical-device and broader cases remain
open. Its original test CAPTCHA was later replaced by a password-gated
no-CAPTCHA beta mode for this disposable project only. Further hosted schema or setting
changes require owner approval limited to that project. Further verify
reservation uniqueness, membership, expiry, scoped cleanup and policies in
that project, not by inspecting the UI.

CLI access works. The owner approved and the assistant applied the initial
migration and enabled anonymous sign-in, test CAPTCHA, private-only
Realtime and presence. Read-back confirmed these settings. The owner approved
installation of `pg_cron` and a temporary restricted-role smoke test, which
passed; the temporary role and job were removed. The extension and test job
history remain. An owner-approved synthetic cleanup test selected only its
test identity and rolled back successfully; no account was permanently
deleted by that rollback test. The owner then approved and the assistant
installed two scoped `pg_cron` jobs and a private job-ID registry. Simulated
local tests and hosted rollback tests passed; read-back confirmed the jobs.
The first hourly run succeeded; the daily history job's first scheduled run and
ongoing monitoring remain to be verified. Organization
plan lookup was denied; the owner confirmed that the organization is on the
Free plan. See [Supabase Cron](https://supabase.com/docs/guides/cron) and
[retention operations](REALTIME_AND_DB.md#retention-and-operations).

For every development, testing and hosting service, check the current free
plan, limits and overage behavior before use. Do not assume the account cannot
incur charges merely because it has a free allowance. If testing cannot be
kept free, stop and ask; do not enable a paid plan, paid add-on, billable
overage or automatic upgrade.

For automated CAPTCHA tests, use the provider's documented test keys only in
the identified disposable project; never use them in a public release. The
project's free-tier limits apply to test identities and Realtime traffic too.
Do not weaken security settings or upgrade a plan to make tests pass.

## Arcade launcher checks

**Local implementation:** isolated Chromium now verifies the
[launcher](UI_UX_DESIGN.md#proposed-arcade-launcher) at 390x844,
1280x720, 1920x1080 and 3840x2160. The three choices are visible without
scrolling in the landscape cases and no horizontal overflow was observed.
Physical TVs, remotes and current-frontend hosted authorization
remain unverified.

After the dashboard-first homepage update, `npm test` passed 84 tests,
`npm run build` passed with a large Three.js chunk warning, and the isolated
`npm run test:e2e` suite passed 29 tests. These are local results only.
After the yUno palette and homepage shelf update, the same commands passed
84 unit tests and 31 isolated browser tests, with the same build warning.
After the homepage image and typography update, the same commands passed
84 unit tests and 32 isolated browser tests, with the same build warning.
After the beta password update, state-control audit, TV-stage redesign, avatar compatibility and theme work, `npm test` passed 123 tests, including signed
cookie, wrong password, cross-origin, beta identity-mode and Vercel routing
checks. The browser suite later passed 33 tests, including the two-state game
card appearance checks.
The image and typography checks exercise image loading, 320px and
390px phone widths, 1920px and 3840px TV-sized browser widths, text-size
bounds and enlarged phone text. These do not replace physical-device checks.

- [x] **Browser sizing:** isolated tests check that all three choices fit at
      1280x720, 1920x1080 and 3840x2160 and that core pages do not overflow
      horizontally at 320px and 390px.
- [ ] Measure 5% safe margins and 32px essential copy at 1080p, scaled for 4K;
      check double pixel density, short landscape, enlarged text and clipping.
- [x] **Local navigation:** browser tests cover Dashboard first and initially
      focused, horizontal and vertical arrow navigation, Enter, hash
      navigation, direct `/display` and catalogue availability. `/display`
      opens an explicit connect form and does not connect before user action.
- [ ] Check physical remote navigation, Back, Tab and Shift+Tab, reduced
      motion and the remaining screen paths and focus behavior.
- [ ] **Browser full screen:** verify explicit entry, exit by control and
      Escape, unsupported browsers and denied requests. Links remain usable
      and control text reflects the real state even after navigation.
- [ ] **Living room:** record actual TV size, browser window dimensions,
      viewing distance and remote model. Check a laptop connected to a TV
      and a native TV browser separately where available. From the couch,
      identify the game shelf and what each choice does without prompting,
      then find the private hand during a game. Confirm nobody mistakes the
      illustrative image for a room they can join. Check edge clipping and use
      the remote to select each action. Do not infer support
      for every 50-72 inch or larger TV from a desktop screenshot.
- [ ] **Live dashboard, after migration approval:** test the
      [display boundary](REALTIME_AND_DB.md#dashboard-boundary)
      and the lobby, live board, results, rematch and disconnect checks in
      [milestone C](IMPLEMENTATION_PLAN.md#c-dedicated-read-only-tv-or-laptop-dashboard).
      Confirm that closing or losing the display does not interrupt gameplay.

## P01A and P02-P08 local verification (2026-12-27)

- `npm test`: 123 tests passed across 27 files.
- `npm run build`: TypeScript and Vite production build passed. Vite still
  reports a large shared Three.js chunk warning.
- `$env:PLAYWRIGHT_BROWSERS_PATH='0'; npm run test:e2e`: 39 isolated Chromium
  tests passed, including the launcher at 720p/1080p/4K, `/display` direct
  access, filters, phone flows, player-card scrolling and keyboard use, WebGL
  failure and context loss, spectator privacy, compact round standings, the
  shared TV-first previous/current/next stage, last confirmed action card,
  icon-only connection state, the 49-avatar phone picker, top red timer,
  saved/device theme behavior, footer alignment, selected-control readability
  and light/dark route coverage,
  and reduced motion.
- Added unit coverage for game settings, guest preference storage, v2 host
  confirmation, local host hands, display topic isolation, standings parsing,
  and one-time finish settlement in the mocked room flow.
- Added P01A coverage for opening effects, draw-and-play, Wild Four challenges,
  private reveal parsing, 500-point scoring, DQ/walkover, chained recovery
  identity rebinding, recovery-code validation and private transport shapes.
  A focused phone regression test confirms the affected Wild Draw Four player
  can use Accept or Challenge even though the normal turn index still points
  to the player who played the card.
- State-control review fixes keep Catch available during a Wild Four challenge,
  show phone turn/decision timers, guard host transitions against double taps,
  lock setup while Start is pending, hide ineffective recovery role controls,
  disable Sync after room expiry, distinguish duplicate-name standings and
  name Wild color dialogs accessibly.
- Applied to the approved `yayplay-testdb` project: v2 and v3 migrations.
  The corrected v3 migration compiled from a fresh local PostgreSQL baseline.
  `supabase migration list` records all four local migrations as applied remotely.
- Applied to the approved `yayplay-testdb` on 2026-12-28: forward migration
  `20261228010000_yayplay_room_avatars.sql` for contract-4 avatar membership.
  The guarded workflow validated the pinned project and confirmation, previewed
  exactly that one migration, then applied it successfully over the transaction
  pooler. The frontend retains its strict v2/v3 fallback for existing rooms and
  legacy saved sessions.
- Not rerun after v4: the dedicated hosted Vitest integration command requires
  separate `YAYPLAY_TEST_TURNSTILE_TOKEN` and `YAYPLAY_DISPOSABLE_CONFIRMED`
  variables that are not present in the local `.env.testdb.local`. Do not infer
  a failed hosted game from this missing harness configuration; keep the
  post-v4 smoke check open.
- Hosted Realtime integration and one host/two-player/spectator round passed.
  Not run: the separate `/display` device flow, real physical Host & Play test,
  physical TV/remote checks, cross-network display or persistent standings.
  real-phone 3D performance, physical TV/remote checks, full 500-point match,
  screen-reader use and contrast also remain open.
- A regression test now covers final Wild Draw Four settlement on acceptance,
  an unsuccessful challenge and timeout. The applied recovery migration now
  uses one attempt row and one five-attempt budget per room in each ten-minute
  window; host/existing-member errors do not consume it, and success does not
  reset it. The beta cutover removes CAPTCHA only from the disposable
  password-protected test project; main/live retains it.
- The password-only beta cutover passed the hosted Supabase integration test.
  The hosted browser playtest completed one full yUno round with a host, two
  phone sessions and a spectator in 1.3 minutes. It also recovered from two
  stale action confirmations. Spectator round-completion presentation is
  covered by a focused unit test.

## First yUno playtest

**P01A is deployed to beta, with one full hosted round verified.** Continue the
owner device checks in the [yUno plan](IMPLEMENTATION_PLAN.md#yuno-playtest-and-device-roles).
It tests the
[implemented local rules](GAME_DESIGNS_CARD.md#yuno-how-to-play). Allow extra time for a complete 500-point game. Use disposable names;
scores are in memory, not durable, and host recovery is not included.

### Before anyone joins

- [ ] Confirm the approved build is on [beta](https://beta-yayplay.vercel.app)
      with testdb, the beta password gate and the approved no-CAPTCHA beta
      build, plus free-tier headroom for all sessions. Check the **yUno** tile
      says **PLAYABLE NOW**. If the name
      is missing, this is the wrong build. Do not use localhost, live, dummy
      Supabase configuration or the old hosted automation for this run.
- [ ] Use a laptop browser as host, optionally showing it on a TV, or use
      a supported TV browser directly. Keep it awake, online and in the
      foreground. Only this public host screen may be mirrored. Use two
      phones on Wi-Fi to start, each in its own browser. For the spectator,
      use a third phone or a separate browser profile/window on the laptop
      with its own session. Do not duplicate the host tab. If using just a
      TV and two phones, use another browser on one phone for the spectator,
      keeping the player tab open; note if the phone suspends it.
- [ ] Check the direct `/host` and `/join` routes before creating a room.
      If verification fails or a button stays disabled, record the browser,
      connection and visible error. Try a supported laptop browser if the TV
      cannot load verification. Stop if real sign-in remains blocked.

### Match one: finish a full game

1. [ ] **Host:** open [Host](https://beta-yayplay.vercel.app/host), complete
       verification if prompted and choose **Create room**. Expect a six-character
       code, scannable QR, connected status and empty roster. The host has no
       cards. Select yUno. Start must stay disabled until two players connect.
2. [x] **Phone A (owner-verified 2026-12-28):** used **Join via QR Code** at
       [Join](https://beta-yayplay.vercel.app/join). Confirm the code is
       filled, not auto-submitted. Choose a name, color and **Player**, verify
       and tap **Join room**. If the camera fails, continue manually but do
       not mark QR as passed. In the separate session join as **Spectator**.
       With one player and one spectator, Start must still be disabled.
3. [ ] **Phone B:** manually enter the code, choose a different name and
       color, select **Player**, verify and join. Confirm two connected
       players and a spectator. Leave the turn timer **Off** and press
       **Start yUno**. Each player gets seven private cards. Check dealer,
       opening card and action, turn, active color and counts agree. No hands
       on the host or spectator, no play controls for the spectator.
4. [ ] **Play and calls:** test drawing and optionally playing the drawn card,
       matching, Wild color choice and action cards as they occur. Confirm a
       missed last-card call costs two only if caught before the next turn
       begins. Rapid taps must not apply a move twice.
5. [ ] **Challenge privacy:** when possible, challenge a Wild Draw Four.
       Only the affected player receives the challenge reveal; other players,
       the host's public board and spectator do not receive that reveal. Verify
       the outcome and penalty. Test a 60-second timeout separately if the
       card does not arise; do not record unseen cases as passed.
6. [ ] **Reconnect and recover:** refresh a player tab, then use a saved
       private seat-recovery code from a separate session after losing the
       original. Expect the same seat and hand, never duplicate players or
       an old session receiving later cards. Change one phone to mobile data
       and complete a confirmed action. Do not record the recovery code.
7. [ ] **Rounds:** finish a round, check the winner's points against the
       cards left and play further rounds until someone reaches 500. Check
       every screen agrees on the winner. Test an explicit between-round
       departure, DQ and walkover in a separate disposable game.

### Match two and shutdown

8. [ ] **Replay:** choose **Back to lobby**. Keep the same code and connected
       players; clear old hands and winner. Start yUno again with **30 seconds**.
       Verify a fresh deal and let a turn expire: skip without drawing.
9. [ ] **Queue:** during this game, have the spectator request a seat,
       withdraw and request again. They remain a spectator throughout play.
       Choose **End game** on the host. No winner; back in the lobby the
       connected requester should receive the available seat. If there is
       time, start with three players to check direction changes.
10. [ ] **Close:** end any remaining game, then **End room** and confirm.
       Check phones report the room ended after detection and that a fresh
       attempt with the old code cannot join that room. Do not treat an
       immediate network interruption as confirmed expiry.

### Record the outcome

Record build, date, device/browser, network, step, expected versus observed,
and **pass / fail / not run**. Do not record names, codes, private hands,
credentials or tokens. Stop on a privacy failure, repeated move, inconsistent
state or blocked flow. Report where it happened before trying a fresh room.
Do not mark an unseen random card effect as verified. Check rare cases
(reshuffle, partial draw, final action cards, missed calls, ties, 60/90-second
timers) separately with controlled local tests or follow-up play. Deliberate
host refresh/expiry belongs in a throwaway room, not the first match.

| Check | Result for the yUno build |
| --- | --- |
| Correct beta revision, beta password, room and both join methods | Partial: automated host/phone/spectator round passed; owner verified physical-phone QR scanning and joining from a mobile network on 2026-12-28; repeat manual physical-phone coverage remains open |
| Private hands, authorized challenge reveal, legal play and last-card catch | Partial: private hands, legal play, draw/play and stale recovery passed in one round; challenge reveal still random/unseen |
| Same-tab refresh, lost-session recovery, network change and mobile-data turn | Partial: phone refresh and owner-verified mobile-network joining passed; lost-session recovery, a mobile-data turn and display network change remain open |
| Round points, 500-point winner, DQ/walkover, lobby, timed turn and early end | Partial: round scoring passed; full 500-point, DQ/walkover, timed turn and early-end cases remain open |
| Queue change, seat promotion, room closure and old code | Not run in the password-only hosted acceptance |

Pass the first test only when all five rows pass. This does not verify all
devices, service permissions or release readiness. Later host participation
and the dedicated dashboard have their own acceptance checks in the plan.

## Platform plan acceptance

**Future checks, not run.** Apply the [implementation gates](IMPLEMENTATION_PLAN.md#platform-work-and-estimates)
per slice. The first yUno walkthrough above requires P01A.
Use synthetic data, mocked clocks and isolated browser sessions first;
require separate approval for provider setup, disposable database tests,
beta deployment and real-device checks. Record failures and untested cases.

| Slice | What must be demonstrated |
| --- | --- |
| P01A | Verify every new rule and score, challenge recipient isolation, 60-second timeout, lost-session recovery and old-session fencing. Test DQ, walkover exclusion, retries, expiry, notice of the private reveal and real-device flow. |
| L/U | Run the arcade checks above. Home and lobby independently default to All; six filters work by touch, keyboard and remote. Selecting a locked-only category preserves selected yUno, timer and Start reason. Check QR, manual join, roster counts, large text and 4K safe margins. |
| S | Unit-test supported choices, invalid keys, missing safe content and frozen settings. With test-only title definitions verify round controls, kids rules and normal publication. With yUno show only Off/30/60/90, including after a rematch. |
| B/C | Run the [device-role cases](IMPLEMENTATION_PLAN.md#yuno-playtest-and-device-roles) separately and together. Verify two phones without a TV, then add a TV. Test seat races, shared-screen privacy, denied display actions, disconnect and rematch. |
| R | Finish twice, tie on wins, switch seats and reconnect. Duplicate names stay distinct; early end, spectator and repeated submissions add no win. Verify browser preference clearing, denied storage, closure, expiry, cleanup and reused codes. |
| H | Refresh after deal, pending Wild effect, last-card call, disconnect and winning save. Compare every card and saved duration, not just the turn. Force a lost reply, stale tab, corrupt save, expiry and save failure. Never duplicate a move or expose a hand. Measure save latency, request count and storage for long games. |
| P | Exercise both providers, blocked window, cancelled Google, wrong/expired code, lost network, retry and shared-device sign-out. Link while playing, at podium and later. Import own results once; reject another seat, second profile or closed room. Verify cross-device history, deletion and no restoration by retry. |
| F | Test private room, guest-only, mixed guest winner, tied totals, duplicate aliases, consent changes during play, owner removal, personal deletion and fresh opt-in. Verify actual public responses exclude guests and private fields, no invented points, empty and partial podiums and failed loads. |
| V | Repeat host-as-player with separate display, interrupted phone network, sign-in during play, host refresh, resume, finish, rematch and close. Check accessible status, no stale controls, private history after expiry and no private data on shared screens. |

For R/H/P/F test concurrent writes, denied reads and cleanup in reviewed
database tests, not just UI. Stop on failed privacy, consistency or no-charge
checks. Existing hosted automation cannot replace the beta password, physical
device and assisted-TV walkthrough.

## Owner walkthrough and accessibility

Record device, browser, date and result separately from automated test results
and owner acceptance. None of the following has been performed:

- [ ] Host from a phone, tablet, laptop and TV; read the code, scan the QR and
      check that host controls fit each display. Use a TV/laptop as an optional
      shared dashboard and view the table and 2D fallback from normal distance.
- [ ] Join from an Android phone with TalkBack and an iPhone with VoiceOver;
      check labels, focus, turn announcements, Wild modal and color names.
- [ ] Play and draw, call last card, try the optional timer, view the winner
      and end a game early. Check touch targets, zoom, contrast and reduced motion.
- [ ] Join as spectator, request and withdraw a seat, test a full room and
      verify another player's hand is not visible.
- [ ] Disconnect and reconnect a phone; refresh the host and confirm that the
      lost game is explained. Repeat from different networks when an approved
      reachable HTTPS deployment is available.
- [ ] Verify whether a separate tab on the host device can join as a distinct
      participant identity; this possible workaround is not verified. Once an
      integrated host/player experience is built, test it on one phone/tablet
      and verify private-hand separation from the shared view.

## Operations and troubleshooting

- Check the provider's free-tier usage and project availability before
  diagnosing a room failure. A paused project, quota or expired room needs a
  clear message; do not silently upgrade or report a successful action.
- Inspect lease-renewal, authorization and scheduled-cleanup outcomes without
  recording names, hands, tokens or secrets. An authorization failure blocks
  release until investigated; never enable public channels as a workaround.
- Review retention and scoped cleanup as described in
  [REALTIME_AND_DB.md](REALTIME_AND_DB.md#retention-and-operations). If cleanup
  cannot safely identify owned anonymous users, stop rather than deleting
  uncertain accounts. Obtain separate approval for hosted changes or recovery.

## Commit and release workflow

The approved workflow is `feature/*` -> pull request -> `beta` -> pull request
-> `main`. Work on a feature branch; do not commit or push directly to `beta`
or `main`, or open a pull request to `main` from a feature branch. Existing
uncommitted work on `beta` needs a separately approved transition plan; do not
discard it or assume it is safe to push.

1. Group changes into small, dependency-safe commits that build independently.
   Propose their contents and messages and wait for owner confirmation. Run
   `npm test` and `npm run build` for each commit, plus focused browser or
   database checks when relevant. Commit subjects use
   `type (scope): summary`: lowercase type and scope, an imperative lowercase
   summary of at most 72 characters, and no trailing period. After a blank
   line, add 2-6 concise imperative bullets without blank lines between them.
   Do not add co-author or other trailers. For mixed commits, use precedence
   `feat > fix > perf > refactor > build > ci > test > docs > style > chore`;
   tests and documentation shipped with a feature or fix keep that type.
2. With the necessary approvals, run the local checks on the feature-branch
   head, push it and open a pull request to `beta`. Run the isolated browser
   suite, and relevant database or hosted checks when safe and approved. The
   CI workflow runs release-path validation, secret scanning, release-path
   tests, unit tests, the production build and isolated Chromium browser
   tests. CodeQL checks JavaScript and TypeScript on pull requests and the
   release branches. These checks must pass on the latest commit
   once the workflow is active. Branch protection still requires a GitHub plan
   that supports rules for private repositories; do not report it as active.
   Hosted database tests remain a separate approved gate because CI must never
   receive a credential for the shared test project. If a required check is
   missing or cannot run, stop and report the gap rather than treating it as
   passed or weakening it.
3. After approval and passing checks, merge to `beta` and verify the actual
   deployed revision, direct routes, real CAPTCHA and affected journeys.
   Record real-device, cross-network and authorization results separately from
   local tests. Before further feature work, bring the feature branch up to
   date with `beta` and confirm it contains the beta revision.
4. Only after beta verification and separate owner approval, open a pull request
   from `beta` to `main`. Wait for required checks, obtain approval to merge
   and deploy, then verify the deployed revision and affected journeys.
   A beta deployment is not production approval or owner acceptance.

Each commit, push, pull request, merge, hosted database change and deployment
requires explicit owner approval. Stop on failure and report it before
continuing. A push to a tracked branch can trigger a Vercel deployment.

For database changes, review the migration and app compatibility, ordering,
recovery and monitoring before requesting separate approval for each hosted
environment. Apply only forward migrations; never edit an applied migration.
A frontend rollback does not undo database changes: identify a compatible
frontend and schema, and use a reviewed corrective migration where needed.
Never delete data as a rollback shortcut. Testdb is for synthetic preview,
demo and test data, never production data.

### Hosted migration workflows

Database migrations are never automatic. Run them only after the reviewed
migration, app compatibility, rollback and required beta/live checks are
approved:

- **Beta:** `Migrate beta testdb` is registered on the repository's default branch,
  then dispatch it from `beta`, type `migrate-testdb` and approve the
  `beta-testdb` environment.   The workflow accepts only the pinned
  `yayplay-testdb` project reference. Its preview gate must list exactly the
  reviewed `20261228010000_yayplay_room_avatars.sql`; no other pending
  migration may proceed to apply.
- **Live:** open `Migrate live database` from `main`, type `migrate-live`, and
  approve the `production-live` GitHub environment. The workflow refuses to
  run until the live project reference is configured and its database URL
  matches that reference.

Each workflow previews pending migrations before applying them and never
pushes seed data or Vault secrets. The beta workflow validates its exact
pending migration allow-list before the apply step. Configure these GitHub environment values
after the relevant environment exists:

| Environment | Secret | Variable |
| --- | --- | --- |
| `beta-testdb` | `SUPABASE_TESTDB_DB_URL` | Project reference is pinned in the workflow |
| `production-live` | `SUPABASE_LIVE_DB_URL` | `SUPABASE_LIVE_PROJECT_REF` |

Use a database URL with a password and do not put it in repository files.
Configure a required reviewer for `production-live`, and for `beta-testdb` if
the GitHub plan supports environment protection rules. Environment names and
secrets are not proof that provider credentials are configured; a workflow
run reports missing values as a failed target check.

### Production launch gate

The full public launch is a separate, owner-approved phase. Beta/testdb success
does not approve main, Vercel production or the live Supabase project.

Before any production action:

1. Confirm the live Supabase project is a separate, intended production
   project—not `yayplay-testdb`. Pin its ref in a protected variable and fail
   the workflow if the database URL resolves to another project or the testdb
   ref.
2. Confirm the live migration ledger and require the production workflow's
   preview to contain exactly the reviewed pending migrations, in order.
   Reject empty, extra, renamed or out-of-order migrations before apply.
3. Keep Vercel production's old app deployed while the live schema is advanced
   from its verified baseline. The reviewed platform sequence is v2, then v3,
   then v4 avatar membership. A frontend-first rollout can call functions that
   are not yet present in production.
4. After the schema preview/apply, smoke-test host, join, private-hand,
   recovery, display, standings and room-close functions against production
   schema before promoting the app. Do not expose or log secrets, hands,
   recovery codes or personal data.
5. Only then open the normal PR from `beta` to `main`. Wait for CI, release-path
   and CodeQL checks, merge approval and the deployment. Verify real CAPTCHA,
   live public environment values, direct routes, anonymous identity, RLS and
   Realtime isolation. The beta password and beta no-CAPTCHA mode must not be
   used on main/live.
6. Verify a small hosted round with a host, two phones and a spectator,
   including avatar choice, refresh/reconnect, recovery, private-hand
   isolation, display view, standings and room close. Keep the first traffic
   level small until quota, cleanup and failure behavior are acceptable.
7. Obtain owner acceptance and record the exact compatible Vercel commit and
   applied migration set. A Vercel rollback alone does not roll back SQL.
   Recovery is forward-only: keep the compatible frontend or use a reviewed
   corrective migration; never delete live data or history as a shortcut.

The release remains blocked if the live project/ref, CAPTCHA, privacy notice,
RLS/Realtime verification, cleanup/retention plan, exact migration preview,
required reviewer, rollback point or post-v4 beta smoke is missing.

## Deployment and remaining checks

The owner approved deployment to beta/testdb only. Vercel reports beta ready
at [beta-yayplay.vercel.app](https://beta-yayplay.vercel.app) from `beta`
commit `30b1a5258c0efdedba82a71ee2809c45714a05c2`; the live project remains
undeployed. The deployed bundle references the approved test project.
HTTP checks returned 200 for `/`, `/host`, `/join`, `/join/ABC234`, and the
app JavaScript, and 404 for a missing JavaScript asset. The join page populated
the code from its URL. These checks do not independently prove private
authorization, complete gameplay or cross-network connectivity.

The Supabase dashboard reported Free-plan usage within quota and no billing
for overages at the time checked. Vercel showed Hobby-plan usage within its
displayed transfer allowances. Usage can change and reporting can be delayed.
The following remains a release checklist, not permission for live deployment:

1. Run the checks in the commit and release workflow above. Resolve failures;
   do not weaken checks to ship.
2. Provision and verify the Supabase project and server-side functions/policies.
   Do not deploy migrations or change hosted settings without owner approval.
3. Configure the implemented public Vite variables in the hosting dashboard,
   choose the Vite build command and `dist` output directory, and deploy over
   HTTPS only after separate owner approval.
4. **Vercel:** `vercel.json` defines SPA rewrites while excluding missing asset
   paths. The beta responses above cover representative direct routes and
   assets; repeat after changes. **Cloudflare Pages:** use its
   SPA fallback; verify that project routing and any custom `_redirects` do
   not override it.
5. On the deployed URL, directly open and refresh `/host`, `/join`, and
   `/join/<CODE>`; test QR origin, remote join, authorization, reconnect and
   a complete game on separate real devices. Local passing checks are not
   evidence that deployment works.

References: [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite),
[Cloudflare Pages serving pages](https://developers.cloudflare.com/pages/configuration/serving-pages/),
[Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous).
