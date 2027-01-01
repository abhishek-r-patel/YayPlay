# Testing and deployment

This guide starts with local checks, then disposable testdb checks, CI, release flow and hosted migration procedure. It ends with manual UAT and the verification record.

The implementation plan is [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md). Product journeys are in [PRD.md](PRD.md), technical boundaries in [ARCHITECTURE.md](ARCHITECTURE.md), and database/privacy rules in [REALTIME_AND_DB.md](REALTIME_AND_DB.md).

## Test locally

Use Node 22.13.1 as in CI. Run commands in PowerShell from the repository root.

### Install and start

```powershell
npm ci
npm run dev:testdb
```

`npm run dev` is an alias for `dev:testdb`. It uses Vite's testdb mode. Do not point local development at a live or production project.

### Unit and build checks

```powershell
npm test
npm run build
npm run test:migration-target
npm run test:release-path
npm run test:integration
```

- `npm test` runs Vitest unit and mocked-room tests under `src/tests`.
- `npm run build` runs `tsc --noEmit` and creates a Vite production build. A large-chunk warning does not fail the build, but it must be recorded.
- `npm run test:migration-target` runs migration target and pending-migration safeguards.
- `npm run test:release-path` runs PR branch-path safeguards.
- `npm run test:integration` targets the approved disposable project and fails without the explicit test settings described below.

Run `npm test` and `npm run build` for branch verification. Run the migration and release-path suites before migration or PR work.

### Isolated Playwright browser tests

PowerShell, with the repository's browser cache:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = '0'
npm run test:e2e
```

The isolated suite starts Vite with placeholder service settings. It verifies layout, routes, dialogs, fallback rendering and local UI behavior. It also plays all 28 code games to the end with full rooms and 24-letter names, and fails if any stage scrolls, is cut off or has overlapping buttons on a 960×540 TV or a 360×640 or 844×390 phone ([layout.e2e.spec.ts](../tests/layout.e2e.spec.ts)). It does not prove hosted Supabase authorization or internet multiplayer.

For a local Supabase stack:

```powershell
scripts\local-supabase-start.ps1
$env:PLAYWRIGHT_BROWSERS_PATH = '0'
npm run test:e2e:local
```

Pass `-Reset` to rebuild local state with `supabase start --no-seed`. The script starts Docker/Supabase locally and creates `pg_cron` in the local database for cleanup migrations. It must not be used to touch hosted projects.

### Focused checks

- Room code: exact alphabet, no modulo bias, six-character normalization, collisions and server validation.
- Settlement: duplicate taps, stale actions, out-of-turn actions, winner, draw, solo, disqualification and walkover behavior.
- Queue: kept seats, disconnected room players, FIFO promotion and spectator limits.
- Realtime: anonymous identity, server membership, host/participant topic authorization and private hand isolation.
- Profile: separate profile and anonymous sessions, 5-minute link token, forward-only linking, opt-out, erasure and sign-out.
- History: settlement writes personal rows once, never for disqualified seats, and never publishes a guest-only, walkover or solo match.
- Accessibility: 44-pixel targets, visible focus, keyboard controls, screen-reader labels, 200–400% zoom behavior and reduced motion.
- Rendering: a 3D board that fails or is lost changes to its 2D version, and the 3D/2D choice survives a reload.
- iPhone stand-in: `npx playwright install webkit`, then `npx playwright test layout --browser=webkit` runs the layout tests in Safari's engine. In the other browser test file the camera tests cannot run there, because Safari's engine on Windows has no test camera.
- New game or stage: add its moves to [gameStates.ts](../tests/gameStates.ts) so the layout test covers it.
- Same-device return (step A): [seatReturn.e2e.spec.ts](../tests/seatReturn.e2e.spec.ts) covers closing/reopening, return choices, role coexistence, Web Locks and BroadcastChannel takeover, private-hand recovery, leave, removal and room closure. Run `npx playwright test seatReturn` and `npx playwright test seatReturn --browser=webkit` with the same `PLAYWRIGHT_BROWSERS_PATH` setting. [deviceSeats.test.ts](../src/tests/deviceSeats.test.ts) covers storage fallback, migration and exact 24-hour inactivity expiry. Still manually test Android Chrome, iPhone Safari and host/TV tabs together on a real laptop before release.
- Full gated return (steps B/C): [seatClaims.e2e.spec.ts](../tests/seatClaims.e2e.spec.ts) simulates host-approved different-phone return, a nonempty yUno and Bluff/Cheat hand, refresh, remote controls, private host-player approval, old-phone duplicate prevention, TV privacy and all request states. The ten-name picker fits 360x640 with at least 44-pixel buttons. Run `npx playwright test seatReturn seatClaims` or add `--browser=webkit`; these mock the feature on while preserving explicitly flag-off legacy tests for pre-retirement backends.
- Database return checks: with `initdb`, `pg_ctl` and `psql` on PATH, run `npx vitest run tests\seatClaims.database.test.ts`. It creates only an owned temporary loopback PostgreSQL cluster, applies the pre-retirement migrations and exercises SQL permissions, limits and parallel-session races, then stops/removes that cluster. Auth, Realtime and cron use synthetic scaffolding, so this is not hosted Supabase authorization evidence. It separately verifies v24's failure without confirmation, uses the shared staging helper to set its approved guard inside the transaction, applies it with the installed Supabase CLI without startup options, checks its ledger entry, and tests old-call denial, verifier clearing/constraint, code-free joining and claims.

Unit and browser tests are useful evidence, but they do not approve a database migration or deployment.

## Hosted testdb

The approved disposable project is `yayplay-testdb`. It is for synthetic preview, demo and test data only. Never test a live/production project as testdb.

Keep credentials out of chat, source files and logs. Use `.env.testdb.local` only outside source control or set environment variables outside source and chat.

Required integration settings:

- `YAYPLAY_TEST_SUPABASE_URL`
- `YAYPLAY_TEST_SUPABASE_ANON_KEY`
- `YAYPLAY_TEST_TURNSTILE_TOKEN`
- `YAYPLAY_DISPOSABLE_CONFIRMED`

The confirmation must match the test project hostname. The shared `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` may replace the corresponding test variables in the Windows helper. In the approved no-CAPTCHA beta/testdb mode, set `YAYPLAY_TEST_BETA_ACCESS_ENABLED=true`; do not use a real-project CAPTCHA secret.

Run the hosted integration tests:

```powershell
npm run test:integration:testdb
```

Before a hosted browser test, set only the documented values for the approved test project and use:

```powershell
npm run test:e2e:testdb
```

For the hosted E2E script, the test mode is explicitly selected by `YAYPLAY_HOSTED_E2E=1` or the helper above. The approved test key, beta-password mode or explicit disposable confirmation decides whether CAPTCHA is bypassed. Never weaken CAPTCHA for main/live.

### Beta password gate

[proxy.ts](../proxy.ts) asks for a shared password when the server setting `YAYPLAY_BETA_ACCESS_REQUIRED` is `true`, using `YAYPLAY_BETA_PASSWORD`. If the password is missing, access is refused rather than opened. The separate build setting `VITE_BETA_ACCESS_ENABLED=true` switches the app to its beta mode without CAPTCHA. Names and sample values are in [.env.example](../.env.example). None of these belong on main/live.

### Hosted test sequence

1. Confirm the URL/ref is exactly `yayplay-testdb`, not main/live.
2. Apply migrations only in order and only after owner approval.
3. Verify anonymous sign-in, room creation, join and private membership.
4. Open one host, at least two independent browser contexts and a spectator. Verify distinct anonymous identities.
5. Verify QR/manual join, direct routes, seat recovery and lobby/active-game disconnection behavior.
6. Verify private hands cannot be subscribed to or forged across another participant.
7. Verify settlement for yUno and non-yUno games, including duplicate settlement, draw and solo cases.
8. Verify profile linking and history, host publish, player opt-in, Hall of Fame rows, opt-out and erasure.
9. Check project availability, quota, cleanup and 90-day audit behavior.

Hosted test success is not production success.

### Return and profile-history verification after v24/v25

[return.hosted.spec.ts](../tests/return.hosted.spec.ts) tests player tab reopening, saved host-match reopening, approved different-browser return, preserved private hands and old-identity duplicate prevention in one room. It listens for the checkpoint before starting the game and requires a successful save before closing the host, so it cannot miss an already-completed save. Sharing the scenario avoids creating fresh anonymous identities for each assertion. Run `npm run test:e2e:testdb -- --workers=1` with `PLAYWRIGHT_BROWSERS_PATH=0`, the documented disposable confirmation and `YAYPLAY_TEST_BETA_ACCESS_ENABLED=true`.

Repeated hosted runs can exhaust the provider's anonymous-sign-in limit and show "Too many requests in a short time" before room creation or joining. Wait for its cooldown; do not disable or increase safeguards to make tests pass. A quota failure is not a passed return test.

The migration workflow runs [profileHistory.sql](../tests/profileHistory.sql) after v24/v25, using synthetic identities and real functions/policies in one transaction that rolls back. It verifies linking, single-use tokens, profile upsert, anonymous/cross-owner denial, settlement/history/publication, server-only result writes, opt-out, result deletion and erasure. Pass `psql -X -v ON_ERROR_STOP=1 -v testdb_verification=approved-disposable-testdb -f tests/profileHistory.sql` with the approved connection; the quoted psql value sets the explicit disposable-verification guard inside the transaction, without relying on connection startup settings. It verifies both ledger entries and retired privileges/verifiers first. Its SQL JWT context is not OAuth/email authentication evidence, and profile erasure here means app data, not provider-account deletion.

## CI

### Pull request CI

[ci.yml](../.github/workflows/ci.yml) runs on pull requests and pushes to `main`. Its jobs are:

| Job | What it runs |
| --- | --- |
| `release-path` | Release-path validation, only for PRs targeting `beta` or `main` |
| `unit` | Gitleaks secret scan, Node 22.13.1, `npm ci`, `npm run test:migration-target`, `npm run test:release-path`, `npm test`, `npm run build` |
| `e2e (1/2)`, `e2e (2/2)` | `npm run test:e2e`, split into two shards that run at the same time |
| `checks` | Passes only when `unit` and every `e2e` shard passed |

`checks` is the name branch protection requires on `beta` and `main`, so keep it and let it depend on every test job.

A *shard* is one slice of the browser tests on its own runner. The tests are in one file, so CI uses `--fully-parallel` to split them test by test, with `--workers=1` so tests inside a shard still run one after another. To add shards, add numbers to `matrix.shard` in the workflow. To repeat one shard locally:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e -- --fully-parallel --workers=1 --shard=1/2
```

[codeql.yml](../.github/workflows/codeql.yml) analyzes JavaScript/TypeScript on PRs and pushes to `main`/`beta`, and on schedule. Scheduled/weekly CodeQL and CI history are evidence only if they ran against the exact commit under review.

### Keep-alive ping

[supabase-keepalive.yml](../.github/workflows/supabase-keepalive.yml) sends a read-only request every three days so a free Supabase project does not pause. It uses the `SUPABASE_URL` and `SUPABASE_ANON_KEY` repository secrets and does nothing if either is missing. A passing run is not a test of the app.

### CI branch rules

The CI release-path job allows conventional feature branches into beta and only `beta` into `main`. Forked release PRs and direct feature-to-main PRs are rejected.

A missing check or failed workflow is a blocker. Do not weaken a test or claim it passed if no run is available.

## Commit and release workflow

The only release route is:

```text
feature branch -> pull request -> beta -> pull request -> main
```

Work on a feature branch. Do not commit or push directly to `beta` or `main`. Do not open a feature-branch PR directly to `main`.

### Before a commit

1. Ask for owner approval for the commit scope.
2. Group one concern into one small, dependency-safe commit.
3. Run `npm test` and `npm run build`. Run migration or browser checks if the change needs them.
4. Propose the subject and message for approval. Do not commit until approved.

Commit subject: `type (scope): summary`. Use a lowercase type/scope, an imperative lowercase summary of 72 characters or fewer, and no trailing period. The blank-line body is 2-6 imperative bullets. The mixed-change precedence is `feat > fix > perf > refactor > build > ci > test > docs > style > chore`. Tests and docs shipped with a feature/fix keep that feature/fix type.

### Feature PR to beta

1. Push the approved feature branch only after explicit push approval.
2. Open a PR to `beta` only after explicit PR approval.
3. Run or wait for CI and record exact commit results.
4. Wait for required Greptile review and Greptile Security findings to finish. Read the actual PR comments, not only check badges.
5. Stop for unresolved P0/P1 or security findings.

Do not merge because beta is a less restrictive environment. A beta merge is not a production or owner-acceptance decision.

### Beta verification and promotion

After separate merge approval:

1. Merge to `beta`.
2. Verify the actual beta revision, direct routes and the affected journeys.
3. Record real devices, cross-network behavior and authorization separately from local tests.
4. Bring the feature branch forward from `beta` if more work is needed.
5. Only after beta verification and separate owner approval, open a PR from `beta` to `main`.

Before merging to `main`, wait for Greptile and Greptile Security again and resolve P0/P1 findings. The live project and deployment require separate approval.

A push to a tracked Vercel branch can trigger deployment. Each commit, push, PR, merge and deployment needs explicit approval.

## Hosted migration workflows

Migrations are never automatic. Every database change requires migration review, app compatibility, rollback analysis, target safeguards and explicit approval for the exact environment.

Applied migrations are immutable. Add a forward migration instead of editing an applied SQL file.

### v14 order: database before client

v14 and v15 were **applied to testdb on 2026-12-31** with the owner's approval. The same order applies to any other project, such as live. Apply v14 (with v15) only after:

1. owner review of the SQL and app compatibility;
2. testdb migration preview approval;
3. verification that the migration set is in exact forward order; and
4. explicit approval to apply the migration.

Then deploy the matching client only after v14 exists in testdb. If the client deploys first, it can call APIs or expect behavior that the testdb schema has not added. If v14 deploys first and the old client remains, match settlement could pass through new trigger behavior while old client settlement data is incomplete.

Never apply v14 and the matching client as two unsynchronized hosted stages. The approved sequence is migration first, smoke check, then matching client. Matches settled in the gap receive no history.

On beta, the workflow runs only from the `beta` branch, and merging also deploys the client. For PR #30 the migration was run straight after the merge, leaving a gap of a few minutes.

### Beta testdb workflow

`Migrate beta testdb` is registered as a workflow-dispatch action and must be run only from `beta` with confirmation text `migrate-testdb`.

Current workflow file [migrate-testdb.yml](../.github/workflows/migrate-testdb.yml):

- limits the branch to `beta`;
- uses the `beta-testdb` environment;
- validates the pinned testdb project ref;
- expects exactly the reviewed pending batch `20270118000000_yayplay_v26_tambola_game_key.sql,20270119000000_yayplay_v27_city_maharaja_game_key.sql`, and stops before applying anything if the preview differs;
- applies that exact batch with the installed Supabase CLI and the pinned testdb connection;
- then runs [profileHistory.sql](../tests/profileHistory.sql), which rolls back its synthetic data, and verifies that both game keys are allowed.

The workflow runs the copy of this file on `beta`, so this list takes effect only after the change is merged. Update the list for each later migration. v16 to v23 and the team-wins follow-up were applied to testdb on 2027-01-01 ([run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53150531688)). v24 then applied in [run 53165329448](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53165329448), but its following history step failed because hosted profile-table privileges were missing. The v25 correction later passed. The separate retirement helper was needed only for v24; it remains in history but the current generic game-key workflow no longer calls it.

**Current state (2027-01-02):** v25 applied and all hosted SQL checks passed in [run 53185758663](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53185758663). PR #38 merged Tambola and City Maharaja to beta, and [run 53200176812](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53200176812) applied v26/v27 and verified both allow-list keys as true. Redispatching this completed batch correctly rejects an empty preview; the next migration needs a new reviewed allow-list.

### Full return activation and later retirement

`VITE_CODELESS_RETURN_ENABLED` is on unless set to `false` (owner decision, 2027-01-01) and is baked into the build, so v23 must be on the backend before such a client is deployed. Real Android/iPhone acceptance with host and TV together is still to be recorded. An unapplied v23 shows an explicit service-update error, not a silent legacy fallback.

The owner confirmed all old beta/testdb tabs closed or refreshed and separately approved retirement on 2027-01-01. The [v24 migration](../supabase/migrations/20270116000000_yayplay_v24_retire_place_codes.sql) is applied to testdb. It requires `yayplay.retire_place_codes=confirmed-old-clients-retired`, preserves lineage and the v23 join/claim calls, revokes legacy access and clears verifiers. A constraint prevents an in-flight old request restoring them. The setting is a safeguard against accidental execution, not proof of device updates. Before retirement, rebuilding with the switch off restores legacy UI; after retirement that old-client rollback is no longer compatible. Do not automatically reverse seat transfers or restore old credentials. Main/live retirement remains unapproved.

**History check (2026-12-31).** testdb had v1-v13 applied, and the stored SQL matched the repo files (ignoring comments, spacing and semicolons). v9-v13 had been applied outside this workflow and were recorded under different version numbers, which would have stopped `supabase db push`. With owner approval, those five rows in `supabase_migrations.schema_migrations` were relabelled to the repo file versions. No schema or game data changed. The old and new versions were:

| Migration | Old version | Version now |
| --- | --- | --- |
| v9 | `20261229190005` | `20270101000000` |
| v10 | `20261229193952` | `20270102000000` |
| v11 | `20261230104705` | `20270103000000` |
| v12 | `20261231074842` | `20270104000000` |
| v13 | `20261231080740` | `20270105000000` |

Apply hosted migrations through this workflow. Applying them another way can record a different version and break the next run.

Dispatch only after the workflow file, migration ledger and environment approval match.

Required environment:

| Environment | Secret | Variable |
| --- | --- | --- |
| `beta-testdb` | `SUPABASE_TESTDB_DB_URL` | Project ref pinned in workflow |

A configured secret or workflow name is not proof that the migration ran or that smoke tests passed.

### Live workflow

`Migrate live database` is not an available approval by existing beta testdb work. It requires a separate live project, a protected `production-live` environment, a live database URL and exact migration preview.

Open [migrate-live.yml](../.github/workflows/migrate-live.yml) from `main`, type `migrate-live`, and approve through the protected environment only after the live project and migration sequence are separately approved.

The live workflow is blocked until the live project ref and database URL match and the migration preview is exact. Never use testdb credentials or the testdb ref for live.

### Recovery and rollback

A database migration is not undone by a Vercel rollback. Keep the compatible frontend/schema pair and use a reviewed corrective forward migration if needed.

Before applying any migration:

- inspect the migration and exact pending list;
- record the compatible old and new clients;
- review RLS/grants/functions/triggers;
- review result-history retention and erasure interactions;
- define a forward corrective migration if the schema is wrong; and
- never delete live data or history as a rollback shortcut.

## Manual UAT checklist

Use [P13_RELEASE_CHECKLIST.md](P13_RELEASE_CHECKLIST.md) as the signed evidence checklist. This summary is the test sequence, not a substitute for observed evidence.

### Devices and network

- [ ] Host on phone, tablet and/or laptop creates and closes a room.
- [ ] Guest players join from a separate phone or browser by QR and manual code.
- [ ] Wi-Fi and mobile data are tested as separate network paths.
- [ ] A TV/laptop display connects and remains readable from normal viewing distance.
- [ ] Spectators join and never receive player hands or private controls.
- [ ] Host refresh returns to the same room in the lobby, mid-game and on a result screen; closing and reopening on the same device offers **Go back to room**, not an ended match.
- [ ] Lock the host phone for 10 minutes, then a player phone for 10 minutes. Both come back by themselves.
- [ ] Turn a player's Wi-Fi off for a minute. The phone says it is reconnecting and returns to its seat.
- [ ] Play as host in a second tab for 10 minutes. The player tab and the phones stay connected.
- [ ] **Leave room** removes the player from the host's list.

### Room and gameplay

- [ ] Lobby, queue, kept seats, reconnect and start eligibility work.
- [ ] Every new game's minimum and maximum player count match the registry.
- [ ] Memory Match starts solo and reports “Finished: X of Y pairs.”
- [ ] Word Rush waits for all connected finishes or timer end.
- [ ] An away player's turn moves on after 60 seconds or when the host presses **Skip**.
- [ ] Battleships manual placement and the word-game host check work on a real phone and TV.
- [ ] Non-yUno settlement shows pending/retry if history saving fails.
- [ ] Draw, solo, disqualified and walkover outcomes settle once.
- [ ] yUno/private challenge, last-card, quick-game and draw-choice timeout behavior are exercised.
- [ ] Hall of Fame ties share rank and display-pairing failure shows an error.

### Profile linking

- [ ] Join page or lobby offers profile linking only for a valid room member.
- [ ] Requesting a link shows a token valid for five minutes.
- [ ] Confirming with the profile session succeeds only for the same browser's seat and active room.
- [ ] Expired, reused or conflicting link attempts fail visibly.
- [ ] Linking does not change the active seat or retroactively claim old matches.
- [ ] Host's own seat can link from the host player tab; another person cannot open private cards without `#k=`.

### Personal history and Hall of Fame

- [ ] Personal history appears only after settlement and only for linked, eligible seats.
- [ ] Disqualified, guest-only and walkover matches do not publish.
- [ ] Draws and solo matches save as draws/solo with no winner where applicable.
- [ ] Host publish is sent correctly; the host checkbox starts checked but the database-safe default remains false.
- [ ] Player opt-in is separate and required for public rows.
- [ ] Opting out removes already-published public rows.
- [ ] Profile erasure removes personal/public data and does not allow settlement to re-add it concurrently.
- [ ] Sign-out unlinks all rooms and reports an error if unlinking fails.
- [ ] Hall of Fame shows the latest public rows and handles empty/loading/error states honestly.

### Live profile and legal smoke tests

- [ ] Google OAuth completes and returns to the profile without losing the room tab.
- [ ] Brevo/email OTP delivery, resend, expiry and failure behavior are tested.
- [ ] `/privacy` English/Hindi notice is accurate, and `/terms`/footer links work.
- [ ] Grievance Officer email exists and delivers.
- [ ] 18+ and parental/guardian consent behavior is reviewed against the real launch audience.
- [ ] Third-party DPA/region, governing-law and formal-counsel findings are recorded.

### Accessibility and appearance

- [ ] Walnut Dark and Sunlit Light remain readable on phones, laptops and TV-sized screens.
- [ ] Dialogs are centered and keyboard dismissible.
- [ ] Screen readers announce memory cards and finish status.
- [ ] Increased text, 200% zoom and narrow 320px layouts do not overlap or scroll horizontally.
- [ ] Reduced-motion mode removes avoidable motion and keeps equivalent text feedback.

## Verification record

Recorded newest first.

| Date | Check | Result |
| --- | --- | --- |
| 2027-01-02 | Post-retirement hosted `npm run test:e2e:testdb -- --workers=1` after v24/v25 | Passed: both tests (9.4 minutes). A complete yUno round recovered one stale action within the unchanged four-recovery limit; same-browser player return, saved host match, approved different-browser transfer, private hand preservation and old-identity rejection passed. Test rooms ended through the app. No auth/version safeguards were weakened. |
| 2027-01-02 | v25 [migration run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53185758663), PR #36 behavior revision `3d396ce` | Passed: exact v25 preview/application, both v24/v25 ledger entries, legacy revocations/verifier clearing, profile upsert/privacy, public reading, server-only result writes, linking, settlement/history/publication, retries, opt-out, deletion and erasure. All synthetic SQL data rolled back. CI, actual Greptile Review/Security, beta deployment and CodeQL passed. Main/live and Google/email sign-in were not tested. |
| 2027-01-02 | Tambola on `feature/games`: `npm test`, `npm run build`, migration-target/release-path, full isolated E2E | Passed: 383 unit/component tests, production build with the existing chunk warning, 10 and 3 safeguard tests, and 136 Chromium tests. Generated 2,000 valid tickets and checked private snapshots, shared/late/wrong claims, 5-second sharing, disconnect pause and stale call numbers. Tambola fits 960×540, 360×640 and 844×390 in 3D/fallback 2D. Not run: v26 on testdb, hosted play, or real TV/phone acceptance |
| 2027-01-02 | City Maharaja and review fixes on `feature/games`: `npm test`, `npm run build`, migration-target/release-path, full isolated E2E | Passed 400 unit/component tests including 5,000 automatic games (1,000 for each 2–6 player count), production build with the existing chunk warning, 10 and 3 safeguard tests, and 138 Chromium tests. Review fixes also check stale trade offers, Full House separation, liquidation versions, normal scored bankruptcy, returning Tambola marks, 3D summaries and the final 3D/2D layout. Not run: v26/v27 on testdb, hosted play, owner balance review or real TV/phone acceptance |
| 2027-01-02 | [PR #38](https://github.com/abhishek-r-patel/YayPlay/pull/38) merged to beta as `1b15c31`, then [v26/v27 migration run 53200176812](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53200176812) | Passed: CodeQL, unit, both E2E shards, release path, Greptile Review, Greptile Security, beta deployment, exact two-migration preview, application, profile/history rollback checks, and `tambola_allowed = t` / `city_maharaja_allowed = t`. All Greptile review threads were resolved. Real hosted game play, physical device acceptance and main/live remain open |
| 2027-01-02 | v25 preparation: `npx vitest run tests\seatClaims.database.test.ts src\tests\authority.test.ts`, migration-target checks | Passed: 12 combined cases and 10 safeguard tests. With no assumed default privileges, reproduced missing profile permission, applied real v24/v25 through the CLI, verified both ledger entries and rolled back history checks including owner upsert, anonymous/cross-owner denial, public reading and server-only result writes. |
| 2027-01-01 | Corrected v24 [migration run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53165329448), PR #35 beta `84bd3d8` | v24 applied successfully; following profile/history verification stopped on missing profile INSERT permission and rolled back its transaction. Beta deployment and CodeQL passed. Paused after the second failed rollout check; owner approved investigating/fixing exact profile permissions. No production or privacy-policy change. |
| 2027-01-01 | Transactional delivery correction: `npx vitest run tests\seatClaims.database.test.ts src\tests\authority.test.ts`, migration-target checks | Passed: 12 combined cases and 10 safeguard tests. The shared helper applied v24 through the installed CLI without startup options, preserved the original SQL, rejected missing approval before staging, wrote the ledger, and verified rollback-only history with correct/rejected psql confirmation. |
| 2027-01-01 | First v24 hosted [migration run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53163861401) after PR #34 | Stopped safely before changes: the hosted connection did not preserve the startup setting, so the unchanged guard rejected execution. Hosted profile verification was not run. Corrected delivery and a fresh approved run remain pending. |
| 2027-01-01 | PR #34 review fix: hosted `npm run test:e2e:testdb -- --workers=1 return.hosted` | Passed (39.8 seconds): checkpoint listening begins before game start, avoiding the missed-save race found in the actual review comment. Saved hands, host reopening, approved browser return and old-identity rejection still pass. |
| 2027-01-01 | v24 preparation: `npm test`, `npm run build`, migration-target/release-path, `npx vitest run tests\seatClaims.database.test.ts src\tests\authority.test.ts`, isolated `npm run test:e2e -- --workers=1`, hosted `npm run test:e2e:testdb -- --workers=1` | Passed: 376 unit tests, build with existing chunk warning, 10 and 3 safeguard checks, 12 combined tests including 2 local PostgreSQL cases, 134 isolated Chromium tests and both hosted tests (3.1 minutes). Installed Supabase CLI applied guarded v24 via URI options and wrote its ledger entry. Profile-history fixtures rolled back. The final hosted round/combined return run passed after the anonymous-sign-in cooldown; no safeguards were weakened. Hosted v24 application and post-retirement verification are pending. |
| 2027-01-01 | Hosted `npm run test:e2e:testdb` against testdb after PR #32 (`16ecb39`) and the v16-v23 migration | Passed twice in a row: TV host, two phones and a watcher play a yUno round to a winner, with a mid-game phone reload. The test was first updated for the in-app End room box, compact phone header, menu-based Refresh, result wording and a wild opening card. One earlier run stopped on a repeated "game state changed" notice and did not recur. |
| 2027-01-01 | Return flow on by default, ahead of the beta release: `npm test`, `npm run build`, full isolated E2E, `npx playwright test seatReturn seatClaims --browser=webkit --workers=1` | Passed: 372 unit/component tests, build (existing >500 kB warning), 134 Chromium, 19 WebKit. Place-code tests now run with the switch off |
| 2027-01-01 | Full gated return, SEAT-07 to SEAT-15 (uncommitted): `npm test`, `npm run build`, migration-target/release-path, full isolated E2E, `npx playwright test seatReturn seatClaims --browser=webkit --workers=1`, `npx vitest run tests\seatClaims.database.test.ts` | Passed: 372 unit/component tests, build and TypeScript (existing >500 kB warning), 10 and 3 safeguard tests, 134 Chromium tests, 19 WebKit return cases, 2 isolated PostgreSQL tests including real concurrent sessions and guarded v24/post-retirement joins/claims. Browser-mock imports, a 46-pixel picker overflow and nonrepresentative empty-hand/timer assertions were corrected without weakening checks. DB fixtures were corrected and reverified after the required pauses. Synthetic Auth/Realtime/cron are not hosted evidence. No dependencies, hosted migrations or deployment; activation defaults off and v24 remains outside automatic migrations. Not run: physical Android/iPhone/TVs, hosted Supabase, release |
| 2027-01-01 | Same-device return step A, SEAT-01 to SEAT-06 (uncommitted): `npm test`, `npm run build`, full isolated E2E, `npx playwright test seatReturn --browser=webkit`, `git diff --check` | Passed: 359 unit/component tests, build and TypeScript (existing >500 kB warning), 128 Chromium tests, 13 WebKit return cases, whitespace check. Startup/recovery races and outdated mocks were fixed; a Safari timing assertion now waits for actual asynchronous cleanup. No new migration or dependency. Not run: hosted Supabase, real phones/TVs, deployments |
| 2027-01-01 | Follow-up: How to play beside the game list, paged word check, uiux-v3 preview (uncommitted): `npm test`, `npm run build`, migration-target, release-path, E2E, layout tests in WebKit | Passed: 347 unit/component tests, build (existing >500 kB chunk warning), 10 and 3 script tests, 115 browser tests, 62 WebKit layout tests. A browser slowed 20 times changed to 2D by itself. Not run: real TVs or phones, an actual old browser, hosted testdb |
| 2027-01-01 | Family-night fixes UX-02 to UX-27 on `feature/new-games` (uncommitted): `npm test`, `npm run build`, migration-target, release-path, E2E | Passed: 346 unit/component tests, build (existing >500 kB chunk warning), 10 and 3 script tests, 112 browser tests. Chromium only, with simulated room services. Not run: real TVs or phones, slow-TV hardware, hosted testdb and `party.hosted.spec.ts` |
| 2027-01-01 | Simon Says crash, get-ready countdown and board size on `feature/new-games` (uncommitted): `npm test`, `npm run build`, E2E | Passed: 49 files, 323 tests; build (same chunk warning); 53/53. The new tests failed before each fix. Played to the end on simulated TV and phones with 3D on and off; the whole first pattern showed with the board 4 seconds late. Not tried on real devices |
| 2026-12-31 | Rooms and seats no longer time out, on `feature/new-games` (uncommitted): `npm test`, `npm run build`, migration-target, E2E | Passed: 49 files, 322 tests; build (same chunk warning); 10/10; 53/53. 14 refresh, hidden-tab and lost-connection checks passed twice on simulated host, phone and TV pages. v22 SQL: 17 checks on temporary local PostgreSQL with stand-in tables, without the cron migration. Not tried on hosted testdb or real devices |
| 2026-12-31 | Known-gap fixes on `feature/new-games`: `npx tsc -b`, `npm test`, `npm run build`, migration-target, release-path, E2E | Passed: 48 files, 310 tests; build (same chunk warning); 10/10; 3/3; 53/53. Word check and ship placing checked by screenshot; resume and Skip not tried on hosted testdb or real devices |
| 2026-12-31 | Shape & Guess on `feature/new-games`: `npm test`, `npm run build`, migration-target, release-path, E2E | Passed: 47 files, 293 tests; build (same chunk warning); 10/10; 3/3; 53/53. TV, builder, guesser and no-3D views checked by screenshot; v21 SQL not run |
| 2026-12-31 | Bumper Blobs on `feature/new-games`: `npm test`, `npm run build`, migration-target, release-path, E2E | Passed: 45 files, 278 tests; build (same chunk warning); 10/10; 3/3; 53/53. TV, aiming and ghost views checked by screenshot; v19 SQL not run |
| 2026-12-31 | CI split into two browser-test shards: both shards locally, release-path | Passed: 27 + 26 of 53 tests; 3/3; not yet run on GitHub |
| 2026-12-31 | Mini-Golf Showdown on `feature/new-games`: `npm test`, `npm run build`, migration-target, release-path, E2E | Passed: 44 files, 269 tests; build (same chunk warning); 10/10; 3/3; 53/53. TV and phone views checked by screenshot; v18 SQL not run |
| 2026-12-31 | Bomb Defuse on `feature/new-games`: `npm test`, `npm run build`, migration-target, release-path, E2E | Passed: 43 files, 245 tests; build (same chunk warning); 10/10; 3/3; 53/53. TV, defuser and manual views checked by screenshot; v17 SQL checked on temporary local PostgreSQL with stand-in tables |
| 2026-12-31 | Sneak Peek (commit `e27db04`): `npm test`, `npm run build`, migration-target, release-path, E2E | Passed: 42 files, 234 tests; build (same chunk warning); 10/10; 3/3; 53/53. TV and phone views checked by screenshot; v16 SQL not run |
| 2026-12-31 | `Migrate beta testdb` [run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/52961119968) | Passed: v14 and v15 applied and recorded on testdb |
| 2026-12-31 | `npm test` for PR #30 | Passed: 41 files, 228 tests |
| 2026-12-31 | `npm run build` for PR #30 | Passed; one bundle/chunk warning for Three.js/index chunks above 500 kB |
| 2026-12-31 | `npm run test:migration-target` | Passed: 10/10 |
| 2026-12-31 | `npm run test:release-path` | Passed: 3/3 |
| 2026-12-31 | `$env:PLAYWRIGHT_BROWSERS_PATH='0'; npm run test:e2e` | Passed: 53/53 isolated Chromium tests |
| 2026 | v14 temporary local Postgres 17 SQL checks | Reported: 32/32 checks with stubbed Supabase functions; hosted Supabase not run |
| 2026-12-30 | beta 8930628 before PR #30 | Reported: 217 tests; build; migration 10/10; release 3/3; E2E 53/53 |
| 2026-12-30 | beta 72d6cac | Reported: 36/36 files, 189 tests; build; migration 10/10; release 3/3; E2E 53/53 |

Current open verification:

- signed-in profile and history screens on beta (the database rules passed rolled-back SQL checks);
- live beta multi-device UAT for the newer games;
- `/profile` Google/OAuth and Brevo OTP live smoke tests;
- real TV/display, mobile-data and physical-device behavior;
- P13 owner acceptance;
- P14 counsel and policy approval;
- `main`/live production promotion.

## Production launch gate

Beta success never approves production. Before a live action:

1. Approve a separate live Supabase project, not `yayplay-testdb`.
2. Configure and protect `production-live`, real Cloudflare Turnstile and provider credentials.
3. Review P14 notices and contact details.
4. Review RLS, private Realtime, erasure, settlement, publication and cleanup.
5. Preview the exact live migration ledger and require all migrations in order.
6. Keep the old app deployed until the live schema is compatible and smoke-tested.
7. Run a small hosted host/two-phone/spectator test, including private hands and profile/history flows.
8. Open the beta-to-main PR only after checks, Greptile reviews and separate owner approval.
9. Verify actual main revision, routes, CAPTCHA, privacy, cleanup and first traffic behavior.

The beta password and testdb no-CAPTCHA mode must not run on `main`/live.

## Troubleshooting

- **Port already used by Playwright:** stop only the process listening on the documented local port, then rerun the browser suite.
- **Supabase paused/quota:** show a useful server paused/at capacity state. Do not silently upgrade or bypass authorization.
- **Private channel denied:** fail closed and inspect RLS/topic authorization. Do not make a topic public as a workaround.
- **Migration preview wrong:** stop. Do not apply extra, missing or renamed migrations.
- **History write failed:** settlement remains valid and the UI warns/retries. Never claim history was saved unless the database result is confirmed.
- **Profile link expired:** request a new single-use token. Do not accept a reused or claimed token.
- **Host refresh or disconnect:** a refresh returns to the room by itself. Closing the tab pauses play; reopen `/host` on the same device and choose **Go back to room**. A room whose host has been away for 24 hours cannot be recovered.
