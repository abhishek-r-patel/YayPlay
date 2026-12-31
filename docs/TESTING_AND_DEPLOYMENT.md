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

The isolated suite starts Vite with placeholder service settings. It verifies layout, routes, dialogs, fallback rendering and local UI behavior. It does not prove hosted Supabase authorization or internet multiplayer.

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
- Queue: lobby grace period, disconnected room players, FIFO promotion and spectator limits.
- Realtime: anonymous identity, server membership, host/participant topic authorization and private hand isolation.
- Profile: separate profile and anonymous sessions, 5-minute link token, forward-only linking, opt-out, erasure and sign-out.
- History: settlement writes personal rows once, never for disqualified seats, and never publishes a guest-only, walkover or solo match.
- Accessibility: 44-pixel targets, visible focus, keyboard controls, screen-reader labels, 200–400% zoom behavior and reduced motion.
- Rendering: Three.js failures fall back to readable 2D/CSS views.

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
- expects exactly `20270108000000_yayplay_v16_sneak_peek_game_key.sql`, `20270109000000_yayplay_v17_bomb_defuse_team_result.sql`, `20270110000000_yayplay_v18_mini_golf_game_key.sql`, `20270111000000_yayplay_v19_bumper_blobs_game_key.sql`, `20270112000000_yayplay_v20_doodle_dash_game_key.sql` and `20270113000000_yayplay_v21_shape_and_guess_game_key.sql` in its preview allow-list, and stops before applying anything if the preview differs.

The workflow runs the copy of this file on `beta`, so this list takes effect only after the change is merged. Update the list for each later migration. v16 to v21 have not been applied yet.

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
- [ ] Host refresh and **Resume match** are tested; closing the tab is not described as recoverable.

### Room and gameplay

- [ ] Lobby, queue, disconnect grace, reconnect and start eligibility work.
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

- saved-history smoke tests on hosted testdb;
- live beta multi-device UAT for the newer 12+ games;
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
- **Host refresh or disconnect:** after a refresh, choose **Resume match**. A closed tab or an expired five-minute lease cannot be recovered.
