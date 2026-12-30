# YayPlay implementation plan

Start with the [P01-P14 tracker](#platform-delivery-tracker) for task IDs,
dependencies, estimates and status. The [technical plans](#implementation-phases-and-paths)
retain the detailed scope, file paths, alternatives and release conditions.

## Status and instructions

- **Build status: beta deployed (`72d6cac`, PRs #20–#24); P01A, P02–P08,
  UI/UX v2, P10–P14, generic `GameModule` adapter, and 12 additional games
  merged (`13` playable total, `13` Coming Soon).** Migrations `v1`–`v10` are
  applied to the approved disposable `yayplay-testdb` project (`v9` multi-game
  settlement, `v10` 13-game allow-list). A batch-3 expansion of **7 more
  games** (`category-crunch`, `memory-match`, `dots-and-boxes`, `snap`,
  `pass-the-poison`, `battleships`, `bluff-cheat`) plus UX refresh commits are
  built, QA-audited, and UAT-verified locally on
  `feature/ux-refresh-and-batch3-games` (**20 playable**, **6 Coming Soon**;
  `npm run build` passed, `npm test` **`39/39` files / `209/209` tests**,
  `test:migration-target` **`10/10`**, `test:release-path` **`3/3`**,
  Playwright E2E **`53/53`**, local Docker Postgres 17 `v1`–`v11` verified)
  with draft `v11` migration
  (`20270103000000_yayplay_v11_batch3_game_keys.sql`) pending owner approval
  for `yayplay-testdb`. Full verification on `beta` `72d6cac`
  (`2026-12-30`): `npm run build` passed, `npm test` passed **`36/36` files
  (`189/189` tests)**, `test:migration-target` **`10/10`**, `test:release-path`
  **`3/3`**, and isolated Playwright E2E **`53/53`**. Live beta multi-device
  UAT across the 12 new games, live `/profile` smoke testing (Google OAuth +
  Brevo OTP), Grievance Officer email, real-device acceptance, and any
  `main`/live production promotion remain open.
- This file is the ongoing source of the implementation plan. Update it when
  planning a subsequent build, recording decisions, changed scope, open
  questions and the current status. Keep proposed, approved, implemented and
  verified work distinct.
- The decisions in this document were agreed in the planning conversation.
  They are not evidence that the app, policies or integrations work yet.
- **Status marks** keep the phase and task tables scannable. Use the symbol and
  label for the lifecycle, with a short note after `—` when the remaining
  evidence matters.
  - ⬜ **Planned:** accepted, not started.
  - 🔵 **In progress:** currently being built on a feature branch.
  - 🟡 **Built locally:** implemented but the full agreed local checks are not recorded.
  - 🟡 **Verified locally:** the agreed scope passed local checks.
  - 🟠 **On Beta/TestDB:** deployed to the disposable beta/test database; owner UAT is separate.
  - ✅ **Released:** deployed to `main`; owner acceptance remains separate.
  - 🏁 **Accepted:** released and signed off by the owner after testing.
  - ⏸ **Deferred:** parked by an owner decision.
  - ⛔ **Blocked:** cannot continue until a named decision or external step happens.
  - ❌ **Dropped:** deliberately removed from the plan.
- **Planning only:** see [platform work and estimates](#platform-work-and-estimates).
  Phase 2 now covers optional profiles, private history, publication and
  rankings as well as room results and same-host recovery. No build,
  provider setup or migration is approved.
- **Next test: [yUno device coverage](#yuno-playtest-and-device-roles).**
  A hosted host/two-phone/spectator round is verified. Continue with the
  separate physical-device, display, recovery and full-match cases.
- **Production launch:** no main/Vercel production or live Supabase promotion
  is approved by beta readiness. Verify a separate live project, real
  CAPTCHA/privacy/RLS settings, exact production migration order (`v1`–`v8`),
  compatible rollback and owner acceptance. Apply the reviewed live
  schema before promoting the beta frontend. Then run host, two-phone,
  spectator/avatar, recovery, privacy, display and completion smoke checks.
- **Homepage:** the [arcade launcher](#arcade-launcher-and-dashboard-preview)
  is implemented locally with a platform-wide hero and Dashboard first and
  initially focused. Physical TV and hosted dashboard verification remain open.
- **Next core-platform build completed locally:** the
  [website-review improvements](#website-review-improvements) (items 1-12,
  including clearer entry copy, accessible controls, room-invite copying,
  shared Brand mark, plain beta copy, and accessible End room dialog) are
  built and locally verified (`npm test` 27/27 files, 123/123 tests;
  `npm run build` passed; 41/44 tests passed on the initial full Playwright run
  and the 3 new tests passed after fixing test-mock exports and 200% zoom
  header wrapping at 320px). Hosted/device checks and the post-build
  first-time-user walkthrough remain open.
- **Visual & legal status (merged to `beta`):** UI/UX v2 (**3D Tactile
  Tabletop Realism**, Walnut Dark + Sunlit Light, rear-view arcade-at-home
  hero, 49 flat tintable SVGs, 6 category defaults, 5 promoted 3D game-art
  photos, 2-col Host Lobby, and `100dvh` phone drawers) and P14 legal baseline
  (`/privacy` with English/Hindi toggle and `/terms`, India DPDP Act aligned)
  are deployed on `beta-yayplay`. Dedicated Grievance Officer email and formal
  counsel review remain open before open public launch.
- **Closed beta access:** Vercel Routing Middleware has a server-only password
  gate and signed seven-day cookie. It is deployed to beta; the disposable
  test project's CAPTCHA is disabled and beta builds omit the Turnstile UI.
  Hosted authorization and a full round passed; full-match and physical-device
  coverage remain open.
- **Phase 1 status: implemented and deployed to beta.** Unit tests (115),
  production build, and isolated browser tests (36) passed locally. The home, host
  setup, join and Hall of Fame placeholder were visually checked in a local
  browser at desktop and phone widths. A real hosted round passed separately;
  physical-TV, full-match and later card-state deployment checks remain open.
- The owner approved Git initialization and creation of an empty private
  GitHub repository, followed by the proposed initial baseline commit and its
  push to `main`. Preserve existing work and obtain separate approval before
  further commits, pushing, deleting or overwriting unrelated work.

  - **P01A + P02-P08 implementation:** the owner approved building the upgraded yUno and shared
    platform through P08 while explicitly excluding P01A's yUno rules and
    recovery work. The launcher, filters, settings, host seat controls, display
    client and room standings are implemented locally. P01A adds official-rule
    rounds, private challenges, recovery and the in-app guide. P01A/P06-P08
    used the now-applied v2/v3 testdb migrations and were deployed to beta.
    A hosted round passed; physical-device and full-match checks remain open.
  - **P01A blockers resolved and deployed:** final Wild Draw Four acceptance, an
    unsuccessful challenge and timeout now settle the round. The applied
    recovery migration limits five failed claims per room in a ten-minute window,
    with a successful recovery preserving the shared budget. V2/v3 are applied
    to testdb and the recovery flow is deployed to beta; one hosted round
    passed, while a full match and physical-device cases remain open.

## P11–P14 owner decisions locked (`/grill-me`, 2026-12-29)

- **P11.7 (App audit history):** minimal aggregate log only (`yay_audit_log`:
  room created/ended timestamps, game ID, player count, winner type
  `profile`/`guest`/`none`), owner/service-only RLS, **90-day retention**, zero
  player names, hands, or IP addresses. Drafted locally in `v8` migration.
- **P11 (Deletion & re-import):** deleting a personal match result calls
  `yay_delete_personal_result` to soft-delete the row (blocking re-import from
  the same room) **and** remove the linked public Hall of Fame win atomically.
- **P12 (Hall of Fame publication):** completed matches publish **by default**
  unless the host turns publication off before Start; guest names, guest-only
  matches, room codes, hands, and account IDs are always omitted.
- **P13 (Real-device acceptance):** maintain a reusable in-repo release
  checklist alongside local multi-device Playwright smoke checks so physical
  TV/phone/mobile-data verification runs once before open public launch.
- **P14 (Launch scope & legal):** free hobby project (no ads or paid tiers),
  optional Buy Me a Coffee link, **18+ (or verifiable parental consent)** for
  optional profile accounts under India DPDP Act Sec. 9 (guests welcome with no
  persistent personal data), explicit unchecked consent checkbox on `/profile`,
  one-click `Withdraw consent & delete profile data`, English/Hindi toggle on
  `/privacy`, and Grievance Officer Abhishek Patel (dedicated email to be
  added before open public launch).

## UI/UX v2 — 3D Tactile Tabletop redesign (merged to `beta` and deployed)

On **2026-12-29**, the owner reviewed and approved the proposal pack in
[docs/proposals/uiux-v2/index.html](proposals/uiux-v2/index.html) and locked
the **3D Tactile Tabletop Realism** direction (see
[UI_UX_DESIGN.md](UI_UX_DESIGN.md#uiux-v2--3d-tactile-tabletop--anti-ai-slop-direction-approved-plan)).
**UI/UX v2 phases (tokens, `CardFace 3D`, PBR `TableScene`, 49 flat tintable
SVGs, 6 category defaults, 5 promoted 3D game-art photos, compact roadmap
strip, 2-col Host Lobby, and `100dvh` phone drawers) were merged to `beta` and
deployed to `beta-yayplay`.** 21 upcoming game-art studio photos remain queued
for later generation when image quota allows.

- **Approved art proposals (`docs/proposals/uiux-v2/art/`):**
  - `game-night-3d.jpg` — Rear-view arcade-at-home hero photo (no faces/age
    visible, teal/coral/amber TV bias lighting, 3D tabletop game on TV).
  - `yuno-3d.jpg` — Studio macro linen-textured playing cards on wool felt
    matching YayPlay's color-blind shapes.
  - `art/avatars-flat/*.svg` (49 files, exact ID match) — Approved smooth flat
    `currentColor` avatars replacing jagged auto-traced SVGs and 245 static
    PNGs via dynamic CSS `mask-image` tinting (keeps all 49 v4 DB IDs).
  - `default-tabletop-v2.svg` — Approved charcoal wool-felt & brass inlay
    fallback replacing `public/game-art/default.svg`.
  - `yayplay-app-icon-v2.svg` — Proposed dedicated PWA/iOS brand icon
    replacing reused `yuno.png` in `manifest.webmanifest` and `index.html`.
  - Quiz Show tactile brass/coral buzzer photo and remaining upcoming game
    banners are planned in the same 3D studio-photo style during Phase 2
    (deferred from initial image batch due to temporary HTTP 503 capacity).
- **Planned phased build (same PR sequence):**
  - 🟡 **Phase 0 — Quick-win bug fixes & cleanup (built locally):** fixed
    undefined `--primary` and `--border-control` tokens in
    `src/platform/index.css`; fixed `h1{margin:0 0:.5rem}` typo in `proxy.ts`;
    removed duplicate `ThemeControl` on live `/display` via
    `showThemeControl={false}` in `PublicBoard.tsx`; kept compact `roomCode`
    pill and `YunoGuide` visible during active play in `HostView.tsx`; added
    color-blind shape symbols (`● ◆ ■ ▲`) and Cancel button to opening /
    draw-choice wild pickers in `src/games/yuno/PhoneView.tsx`; wired
    `ArrowLeft`/`ArrowRight` card cycling (`CardHandPad.tsx`) and `1`–`4` wild
    picker keys (`CardHandPad.tsx`, `PhoneView.tsx`); removed dead hero/display
    CSS; raised TV/host-stage micro-text floors; collapsed the 49-icon avatar
    picker into a `<dialog>` drawer behind a live preview badge in
    `PlayerDetails.tsx` (and updated `tests/app.e2e.spec.ts` accordingly).
  - 🟡 **Phase 1 — Theme tokens, anti-slop pass & physical `CardFace 3D` (built locally):**
    1. **Semantic CSS tokens (`src/platform/index.css`, `index.html`, `proxy.ts`):**
       replace all hardcoded dark hex colors (`#0e1219`, `#090d15`, `#111b2b`,
       `#46173d`, etc.) and the ~70-line `:root[data-theme="light"]` override
       block with clean semantic tokens for **Walnut Dark** (`#13161B` canvas,
       `#1E282B` felt, `#5A3A24` wood, `#1B1F27` surface, `#242A34` surface-2,
       `#0FA695` teal, `#D9A441` brass, `#D4474D` coral) and **Sunlit Light**
       (`#EFE9DC` canvas, `#2F5D4E` felt, `#A8764A` wood, `#FAF6EE` surface,
       `#EAE1D0` surface-2, `#0B7F71` teal, `#C28A20` brass, `#C83E44` coral).
       Match `proxy.ts` beta gate styling to the same Walnut Dark / Sunlit Light
       palette and update `meta[name="theme-color"]` / `manifest.webmanifest`
       colors consistently.
    2. **Remove AI-slop chrome (`src/platform/App.tsx`, `HostPage.tsx`,
       `DisplayPage.tsx`, `JoinPage.tsx`, `LeaderboardPage.tsx`,
       `LegalPage.tsx`, `src/platform/index.css`):** strip ambient radial
       background glow blobs and diagonal white sheen gradients on cards;
       remove redundant wide-tracked uppercase eyebrows above every heading;
       convert hero/section titles to warm sentence case without trailing
       periods.
    3. **Tactile physical controls (`src/platform/index.css`):** add subtle
       beveled dome gradient, top inset highlight, and physical bottom
       press-lip shadow to primary, secondary, and coral buttons (active
       `translateY(3px)` press feedback, strictly disabled under
       `prefers-reduced-motion`).
    4. **Physical linen `CardFace 3D` (`src/games/yuno/CardFace.tsx`,
       `src/games/yuno/cardArt.ts`, `src/platform/index.css`):** replace the
       yellow spiky starburst and `#211426` dark-purple corner badges with
       thick cream-bordered (`#F3ECE0`) cardstock, subtle linen-weave
       micro-texture, layered paper-edge shadows, matte pigments matching
       `yuno-3d.jpg` (crimson `#A92D32`, cobalt `#1F5796`, forest-teal
       `#1E6D61`, ochre `#D5A32B`, charcoal Wild `#232830`), bold Fredoka
       numerals/symbols, and preserved non-color labels/shapes (`● ◆ ■ ▲`) in
       both DOM and Three.js `drawCardFace()` canvas textures.
    5. **Tests & contrast check:** verify WCAG contrast (`≥ 4.5:1` body,
       `≥ 3:1` large/controls) in both Walnut Dark and Sunlit Light, update
       affected snapshots/assertions in `src/tests/hostView.test.tsx`,
       `src/tests/phoneView.test.tsx`, and `src/tests/theme.test.ts`, then run
       `npm test` and `npm run build` before advancing to Phase 2.
  - 🟡 **Phase 2 — Artwork rollout (built locally):** promoted
    `game-night-3d.jpg` into `src/platform/game-night.jpg`,
    `yuno-3d.jpg` into `public/game-art/yuno.jpg` (wired in `GamePicker.tsx`),
    `default-tabletop-v2.svg` into `public/game-art/default.svg`,
    `yayplay-app-icon-v2.svg` into `public/app-icon.svg` (wired in
    `index.html` and `public/manifest.webmanifest`), and all **49 smooth flat
    `currentColor` SVGs** into `public/avatars/svg/` (rendered dynamically via
    CSS `mask-image` in `PlayerAvatar.tsx` and `PlayerDetails.tsx`, keeping
    all 49 canonical v4 DB IDs unchanged). Remaining upcoming game studio photos
    (Quiz Show + others) remain queued for a later image-model capacity window.
  - 🟡 **Phase 3 — Core screens & PBR Three.js v2 (built locally):**
    upgraded `TableScene.tsx` with procedural wool-felt `bumpMap`, walnut wood
    outer rim, brass inlay ring, physical stacked draw deck, crooked discard
    pile, raised player tokens, warm tungsten key + rim lights, and
    `PCFSoftShadowMap`; upgraded `HostView.tsx` WebGL fallback to a physical
    CSS-3D felt/walnut tabletop; moved **Host/Join** above **Show dashboard**
    on phones while keeping **Show dashboard** first on landscape TVs; added
    `:focus-visible` focus rings on launcher tiles; added a visual mini top
    `CardFace` for players in `PhoneView.tsx`; tightened desktop `.game-tile`
    minimum height from `510px` to `310px`.
  - ⬜ **Phase 4 — Verification:** run `npm test`, `npm run build`, and
    Playwright captures at phone (`390×844`), laptop (`1280×720`), and TV
    (`1920×1080`) in both **Walnut Dark** and **Sunlit Light** modes; confirm
    WCAG contrast, keyboard/D-pad focus, reduced motion, and color-blind
    legibility.

## Public platform readiness update (2026-12-29)

On branch `feature/public-platform`, the owner approved preparing YayPlay for
public web launch (yUno-first, guest-only) with the following slices:
- **Slices 1–4 (local frontend, no DB migrations):** updated docs, `/privacy`
  and `/terms` pages + footer links, `useWakeLock` (Screen Wake Lock API),
  `classifyServiceError` ("Server paused / at capacity" messaging),
  `public/manifest.webmanifest` (PWA), procedural Web Audio sound effects +
  `SoundToggle` + haptics + `(Your Turn) YayPlay` tab-title cues, and a
  responsive laptop/desktop `/join` layout with keyboard shortcuts.
- **Slices 5–6 (planned `v5` migration):** host-only **Remove player (kick)**,
  **Lock room**, and **reverse-QR TV pairing** (`yay_display_pairings`).
- **Slice 7 (planned `v6` migration):** P09 same-host recovery checkpoints.
- **Slice 8 (production gates):** separate live Supabase Free project, real
  Cloudflare Turnstile CAPTCHA, optional read-only keep-alive workflow, and
  explicit release approval before deploying `main`.
- **Planned yUno match formats (2026-12-29, doc only):** add a host-selected
  **Match format** setting (**Classic 500**, **Quick game** 1-round, and
  continuous **Full podium** elimination with `N - rank` position scoring).
  See [GAME_DESIGNS_CARD.md](GAME_DESIGNS_CARD.md#planned-match-formats-2026-12-29).
  Implementation requires updating `gameSettings`, `yuno/logic.ts`,
  `PhoneView`/`HostView` finished-player badges, and a new reviewed
  settlement migration relaxing the `>= 500` check for non-Classic formats.

## Built next 5 games (branch `feature/multi-game-adapter-and-5-games`, 2026-12-29/30)

🟡 **Built & QA-verified locally** on `feature/multi-game-adapter-and-5-games`
(commits `513e080`, `5043919`, `ff120f0`, plus pending QA-fix commit). Live-beta
multi-device UAT and `v9` migration application remain open.
Sequence built:
**Noughts & Crosses → Four in a Row → Snakes & Ladders → Make 21 → Ludo Blitz**.

- **Shared platform architecture:** Generic `GameModule` adapter
  (`src/games/adapter.ts`, `adapters.ts`, `adapterViews.tsx`) wired into
  `protocol.ts`, `snapshots.ts`, `clientState.ts`, `hostSession.ts`,
  `playerSession.ts`, `displaySession.ts`, `HostPage.tsx`, `JoinPage.tsx`, and
  `PublicBoard.tsx`, keeping yUno's contract untouched. Added shared
  `TabletopFrame.tsx` (60fps `onTick` + reduced-motion render + GPU disposal),
  `TurnStrip.tsx` (**Previous → Current → Next**), and `ConfettiBurst.tsx`.
- **Visual rendering:** Real-life **Three.js 3D tabletop scenes** (canvas
  textures, sculpted pawns, ladders/snakes, semi-circular Blackjack felt & shoe,
  15×15 cross Ludo board, tumbling dice, drop/hop/deal animations) plus CSS-3D
  fallbacks and phone tactile animations. Interactive preview at
  `docs/proposals/multigame-v1/index.html` (yUno + all 5 new games).
- **Verification (2026-12-30):** 4-worker QA swarm (`board-qa`, `race-qa`,
  `blackjack-qa`, `platform-qa`) completed; all critical, high, medium, and
  low-priority bugs fixed (settlement hook, recovery rebind, presence updates,
  `minPlayers`/`maxPlayers` checks, spectator action block, `actionId`
  deduplication, Ludo 2D fallback/DQ/capture guards, `_testRoll` test gate,
  Make 21 chip clamp/0-chip sit-out/tied placements, stricter snapshot guards,
  GPU disposal). `npm run build` passed, `npm test` passed **`35/35` files
  (`181/181`)**, `test:migration-target` **`10/10`**, `test:release-path`
  **`3/3`**, and Playwright E2E **`53/53`** (prior to final QA-fix edits).
- **Draft `v9` migration (not applied):**
  `supabase/migrations/20270101000000_yayplay_v9_multigame_settlement.sql`.
- **Game specs:**
  1. **Noughts & Crosses (`noughts-and-crosses`):** 2 humans; Best of 1
     (default) / 3 / 5; optional turn timer (`Off` / `30s` / `60s`).
  2. **Four in a Row (`four-in-a-row`):** 2 humans; Best of 1 (default) / 3 / 5;
     optional turn timer (`Off` / `30s` / `60s`).
  3. **Snakes & Ladders (`snakes-and-ladders`):** 2–6 players; **multiple
     preset boards** (Classic 10×10 default); exact-100 finish (overshoot stays
     put); optional turn timer (`Off` / `30s` / `60s`).
  4. **Make 21 (`make-21`):** 2–6 players; **real-life Blackjack (no real
     money)** with virtual play-money chips, **Natural 21 (3:2)**, **Hit**,
     **Stand**, **Double Down**, **Split**, **dealer stands on all 17s**, no
     Insurance; private hands + hidden dealer hole card until reveal.
  5. **Ludo Blitz (`ludo-blitz`):** 2–4 players; host picks **Mode** (`Blitz —
     2 tokens` default / `Classic — 4 tokens`), **Finish** (`First to finish`
     default / `Full podium`), and **Turn timer** (`Off` / `30s` / `60s`); roll
     6 to exit, extra turn on 6 / capture / home, 3 consecutive 6s forfeits
     turn, safe star tiles, no blocking towers, exact roll to enter home,
     auto-skip on timeout/disconnect, DQ on voluntary leave.
- **Standings & Hall of Fame:** Plan a new reviewed settlement migration so all
  5 games record completed matches in room standings and the Hall of Fame,
  preserving each game's own scoring scale (never silently normalizing scores
  across games).

## Approved direction update (2026-12-27)

- Product, visual and game requirements are recorded in
  [PRD.md](PRD.md), [UI_UX_DESIGN.md](UI_UX_DESIGN.md),
  [ARCHITECTURE.md](ARCHITECTURE.md), [REALTIME_AND_DB.md](REALTIME_AND_DB.md),
  and [GAME_DESIGNS.md](GAME_DESIGNS.md). The playable card game is **yUno**
  (catalogue ID `yuno`); the upcoming colour-word game is **Colour Clash**.
- The approved visual direction is “Arcade at Night”; retain the bundled
  Fredoka and Nunito fonts instead of switching to Plus Jakarta Sans.
- The owner selected the premium-arcade card concept for yUno and future card
  games, with a fanned hand angled toward the player. The owner also approved
  a separate Three.js player-hand scene, superseding the earlier phone-side
  Three.js exclusion. The public display remains separate from private hands;
  future games are not implemented by this decision.
- Phase 1 covers the home, host, join, game-shelf and player-list presentation,
  plus an honest, data-free Hall of Fame preview. It does not implement room
  persistence, public results, host recovery or additional game rules.
- Keep the current private Supabase Realtime and host-authoritative live-play
  model. The target is hybrid: Realtime for live actions and updates, with
  database persistence for results/history and recovery. Database polling is
  not the chosen transport.
- Hosting is device-independent: a phone, tablet, laptop or TV can host; a
  TV/laptop may show the shared dashboard; and the host should be able to play
  from the same device. Host-as-player and the separate display-only mode are
  implemented and deployed with the applied v2 migration; physical-device
  checks remain open.
- The host's own identity can hold a verified player seat in the applied v2
  contract; it does not enter through ordinary `yay_join_room`. Private hand
  controls remain separate from the public screen.
- Temporary room results are implemented with the applied v2 schema. Same-host
  recovery and profiles/history remain future work. Further hosted schema/data
  changes still require separate approval; review privacy, retention,
  authorization and free-tier limits before a new migration.
- The 15 reference game rules and scores are now captured in
  `GAME_DESIGNS.md`; implementing them remains outside Phase 1.
- The approved 108-card rules, in-app guide, private challenge-hand reveal and
  recovery codes are implemented and deployed. P01A's v3 migration is applied
  to testdb; full-match and physical-device verification remain. Playful motion and Three.js continue to
  require accessibility, reduced motion and a 2D fallback.

## Current state

The host and join routes are wired to the game, identity and room coordinators,
including private hands, CAPTCHA, lobby, reconnection attempts and TV/phone
views. A mocked host, two-phone and spectator flow has played a draw and
retried a lost confirmation without repeating it. A separate mocked two-phone
flow with shortened test hands exercised a last-card call, winner and return
to the lobby. This is local
implementation. Hosted tests also exercised real service connections and
selected authorization rules, but do not prove cross-network devices or
complete authorization. Recovery, provider limits and full gameplay still
need the verification gates below.

The latest `npm test` passed 84 tests, including P01A rules and P02-P08 platform paths,
settings, guest preferences and mocked settlement. `npm run build` passed its
TypeScript check and production build, and the isolated Chromium suite passed 26 tests:
local fonts, catalogue and Hall of Fame preview, narrow layouts, accessible
icons, code entry, QR scanner states, enlarged text, missing configuration,
the host and player WebGL fallbacks, player hand scrolling and keyboard play,
spectator hand isolation, winner animation with reduced motion and Wild color
selection, plus launcher sizing and direct `/display` access. The shared
Three.js chunk triggers Vite's size warning. A fresh
isolated PostgreSQL database compiled the draft migration and passed synthetic
authorization, cleanup, Unicode-name, reconnect and RLS insert checks; an
availability check also waited for a concurrent room renewal. A separate fresh
local database passed concurrent last-seat admission and room-code collision
tests. These tests use
simulated Supabase schemas. In the approved disposable project, the reviewed
migration was applied and private-only Realtime, presence, anonymous sign-in
and test-only CAPTCHA were enabled. The guarded real-service integration test
passed after an initial channel error and verified hand isolation, send
permissions, presence and stale-game subscription denial. A separate hosted
browser test passed with a host, two players and a spectator, including a draw,
phone refresh, last-card call, winner and return to the lobby. Two earlier
full-game attempts exposed incorrect test waits and lobby expectations; those
were corrected before the passing run. The extended real-service integration
test also passed: an old, still-connected game channel did not receive a new
game's hand. A subsequent hosted rerun after shared UI changes passed the full
game and recovered from one stale-state rejection. The bounded test retry
refuses to treat an already-visible stale notice or a rate-limit error as a new
stale rejection. The phone's error notice had no way to dismiss it after
recovery; a dismiss control was added afterward and its focused browser test
passed. A later password-only beta run completed one full yUno round with a
host, two phones and a spectator, including stale-confirmation recovery.
Recovery and broader full-match cases remain unverified. At the last capacity check the test
project had 29 recent tracked test identities. This count is only a
conservative proxy for the 30-per-hour sign-in limit, not the provider's
exact usage; a fresh four-identity test must wait and recheck before starting.
The approved
test project has cleanup schedules, and beta is now publicly deployed. The winner entrance now
includes a restrained shake; a headless Edge check of the built stylesheet
confirmed horizontal movement and that reduced motion disables it. The
complete winner screen still needs real-device and cross-network testing.

The owner chose a lean documentation set after comparing Homeish: the six
existing `docs` files, this plan, a short root `README.md` and root
`AGENTS.md`. The six specifications were reconciled with the agreed decisions
while the build remained paused. The owner approved creating the root files;
they now contain project facts, commands and links to the governing documents.
The README identifies `npm ci` as not rerun in the latest verification.

### Test and live configuration

The owner requested separate local test and live environment files and
approved using the test project for the local app, beta preview and hosted
tests. Implemented: `npm run dev` now uses Vite's testdb mode by default;
`npm run dev:testdb` remains available. The mode rejects a different Supabase
project. Windows hosted-test commands load `.env.testdb.local` with Node and
retain the existing project-confirmation and test-CAPTCHA guards. The
user-owned environment file was not edited. The app's public test settings
resolve successfully; hosted-test discovery also succeeds with explicit
confirmation supplied separately. A hosted game has not yet been rerun with
the new commands. Node and Vite allow existing process variables to override
file values; keep live settings out of common files and see the testing guide.

Alternatives considered: keep setting every value in PowerShell, which is
repetitive; use the existing Vite mode and Node environment-file support,
which needs no dependency and keeps the existing test-only checks.
Changed paths: `package.json`, `vite.config.ts`, `playwright.config.ts`,
`tests/realtime.integration.test.ts`, `tests/integrationConfig.ts`,
`src/tests/testdbConfig.test.ts`,
`README.md`, `docs/TESTING_AND_DEPLOYMENT.md`, and this plan.

### GitHub and Vercel deployment

**Status: beta deployed; end-to-end verification incomplete.** The owner
chose one new private GitHub repository, separate `beta` and `main` branches,
two Vercel projects (`beta-yayplay` and `yayplay` respectively), and a
separate Free Supabase project for live if the account has capacity. Plan
both, but verify beta before deploying main. The owner will sign in where
needed. With explicit approval, Git was initialized locally, the private
GitHub repository was created and added as `origin`, and the initial baseline
was committed and pushed to `main`. Local and remote `main` matched after the
push. The approved hosting changes were committed to `beta` and pushed;
local and remote `beta` matched after the push. The `beta-yayplay` Vercel
Hobby project was created and its Git connection to the private repository
verified. Its production branch was changed from `main` to `beta` and verified
after reloading. The `yayplay` Hobby project was also created and its Git
connection and `main` production branch verified. The owner subsequently
approved beta/testdb deployment. Vercel reports
[beta-yayplay.vercel.app](https://beta-yayplay.vercel.app) ready from `beta`
commit `30b1a5258c0efdedba82a71ee2809c45714a05c2`; live remains undeployed.
No commit, push or hosted database change was made for this deployment.

This earlier 2026-12-25 deployment recorded `npm test` at 64 tests and 19
isolated Playwright tests. The current beta was later superseded; see the
testing guide's latest 100-unit/33-browser evidence. Beta HTTP
checks returned 200 for the landing page, host and join routes and an app
JavaScript asset, and 404 for a missing JavaScript asset. The direct join page
populated its code, and the deployed bundle references the approved test
project. The integrated browser's Cloudflare challenge request failed DNS and
room creation remained disabled. The machine's DNS resolved the challenge host
separately. The owner subsequently reported creating a room, joining two
players, playing turns and reconnecting a refreshed player in real browsers;
the assistant did not independently observe this. On 2026-12-28 the owner
verified QR scanning and joining from a real phone over a mobile network on
the beta. Hand isolation, a full game and a confirmed mobile-network gameplay
action remain separately unverified on the deployment. The Supabase Free dashboard showed usage within quota and no
billing for overages, and Vercel Hobby showed transfer usage within its
displayed limits. Both cleanup jobs were active; the latest hourly run had
succeeded, while the daily job had no run yet. Recheck quotas and limits
before further hosted tests.

The owner chose automatic production builds on `beta` and `main` for their
respective projects. Both projects' Ignored Build Step was set to "Only build
production" and the saved setting verified after reloading. Other branches
remain assigned to the Preview environment, but the selected build step is
intended to skip their builds; this has not been tested with a push. Future
pushes to `beta` or `main` can trigger their respective production deployments,
so review the release gates and seek approval before pushing. Both projects
show Node.js 26.x; Vercel's beta deployment is ready. No Supabase settings
were changed during the initial Vercel project setup or beta deployment.

The beta initially used real CAPTCHA, but the closed-test design later changed
to Vercel password protection plus disabled CAPTCHA only on disposable testdb.
This enables supported hosted automation without a public CAPTCHA bypass.
Keep the direct-Supabase abuse risk accepted for beta/test data only; main/live
must use real CAPTCHA. Supabase Free generally permits two active free
projects, subject to account and organization limits; verify actual capacity.

The owner originally reconfirmed real CAPTCHA for beta and live. A managed beta Turnstile
widget was created for `beta-yayplay.vercel.app`, but its secret appeared in a
browser tool result. The owner reported rotating it; Cloudflare documents a
two-hour overlap when both keys remain valid. Do not copy secrets into chat,
files or logs. The owner reported saving the rotated secret in the test
project's Auth CAPTCHA settings. A read-only Auth check confirmed Turnstile
enabled and a secret present, but not that the keys match. All three required
public Vite settings are listed in the beta Vercel production environment; the
owner supplied the anon key. That initial decision was later superseded for
closed beta by the password-gated no-CAPTCHA mode. The deployed bundle references testdb, and the
owner reports creating a room; the assistant could not independently verify
the widget flow. Existing hosted tests and local sign-in against testdb need
the changes described above.

1. **Prepare the repository.** Git was initialized on `main`, and the empty
   private repository was connected. `.gitignore` now excludes Supabase CLI
   temporary files; checks confirmed the local test environment and temporary
   link metadata are ignored. A local redacted scan reported no secrets in 77
   Git-eligible files at that point. The personal pre-commit secret-scan hook
   was installed and verified, and the staged scan passed before the approved
   initial commit. The approved push to the private repository was verified.
   Ask separately before further commits or pushes and propose their contents
   and messages for approval. Never stage private `.env` files, local
   credentials or generated output; review the placeholder-only
   `.env.example` before including it. Alternatives: keep only local files, or use one private
   repository; the latter supports the requested Git-connected deployments.
   Planned paths: inspect `.gitignore`, `AGENTS.md`, `README.md`,
   `package.json`, `package-lock.json`, `src/`, `tests/`, `supabase/` and
   `docs/`; edit `.gitignore` only if the inspection identifies a necessary
   protection, and update this plan and `README.md`. Do not edit environment
   files or applied migrations.
2. **Prepare static hosting.** With approval, local `vercel.json` was added
   for Vite SPA deep links; local pattern tests cover page routes and missing
   asset exclusions. Representative beta route and asset checks passed.
   Configure Vercel
   projects separately, each with its intended production branch and its own
   public `VITE_` values. Disable or safely restrict other branch and preview
   deployments per project; confirm the actual Vercel controls before
   connecting Git, because a connection can automatically deploy. Avoid
   assuming an unlisted beta URL is private. Alternatives: one Vercel project
   with previews, or two projects; two preserve the owner's chosen separation.
   Paths created: `vercel.json` and `src/tests/vercelRoutes.test.ts`. Edit
   `README.md`, `docs/ARCHITECTURE.md`, `docs/TESTING_AND_DEPLOYMENT.md`, and
   this plan. No additional dependency is planned.
3. **Configure and verify beta.** After explicit project-specific approval,
   create a free real Cloudflare Turnstile widget for the stable beta domain
   and change CAPTCHA settings only on the approved test project. The site key
   goes to beta's Vercel settings; the secret stays in Supabase Auth. Verify
   site URL, hostname, private Realtime policies, Auth limits, cleanup jobs,
   and production/preview environment separation. Check expected changes to
   local development and hosted tests before the switch. Deploy only after
   explicit approval, then test direct links, QR, sign-in failure, two phones,
   spectator, hand isolation, reconnect, complete game, and separate networks.
   Use synthetic data and monitor free quotas. If a security or quota check
   fails, stop and leave main untouched. Alternatives: deploy with the existing
   test CAPTCHA or use a real widget; only the real widget is acceptable for
   an internet-accessible beta. Planned paths: update
   `docs/TESTING_AND_DEPLOYMENT.md`, `docs/ARCHITECTURE.md`, and this plan;
   no migration edits. Hosted changes and rollback steps require separate
   project-specific approvals.
4. **Prepare and release live only after beta sign-off.** Confirm Free-project
   capacity and owner approval before creating a separate live Supabase
   project. Review the existing versioned migrations and their cleanup scope
   for that target; do not assume the test-project schedule or deletion
   privileges are suitable for live. Agree safe backup, retention, privacy,
   rollback and monitoring before any live schema or cleanup changes. Set a
   separate real CAPTCHA and private Realtime, use live-only public Vite
   settings, and verify isolation from beta. Record deployed commit and schema
   versions. Separately approve main deployment, then check direct URLs, QR,
   auth, separate-network play and quotas without destructive production
   tests. Alternatives: share beta's database or separate projects; separate
   projects avoid mixing real users and test data. Planned paths: review
   `supabase/migrations/20261225000000_yayplay.sql` and
   `supabase/migrations/20261226000000_yayplay_cleanup_schedule.sql`; never
   edit applied migrations. Update `docs/REALTIME_AND_DB.md`,
   `docs/ARCHITECTURE.md`, `docs/TESTING_AND_DEPLOYMENT.md`, `README.md`, and
   this plan. If new SQL is required, define its exact new migration path and
   obtain a separate review and approval before implementation.

Rollback must identify a known frontend version and its compatible database
schema; a Vercel rollback does not undo database changes. Do not delete projects
or data as a rollback shortcut. Confirm exact Vercel branch filters, supported
Free-plan controls, backups and account quotas during planning rather than
assuming they exist. A fresh plan review identified these gaps plus preview
environment isolation and asset-fallback checks; they remain execution gates,
not evidence of verification.

The reviewed migration is applied to the approved disposable project only.
Do not edit either applied migration; future SQL changes require a new migration.
Earlier database-review findings prompted bounded cleanup and lifecycle locking.
Broader private-channel authorization, provider
CAPTCHA/rate limits and free-tier operations remain release gates.

CLI access to the approved test project works. After owner confirmation,
the migration and test-only Auth and Realtime settings were applied and read
back successfully. The CAPTCHA test key always passes and must not be used in a
public release. Organization plan lookup was denied; the owner confirmed that
the organization is on the Free plan. `pg_cron` was installed with owner
approval. Permanent cleanup scheduling was reviewed and installed in that
test project. The first hourly cleanup run succeeded; the daily history job's
first scheduled run and ongoing monitoring remain to be verified.
The database-safety reviewer recommends keeping scheduler setup separate,
verifying a least-privilege execution role, testing cleanup with synthetic
identities first, retaining only this job's bounded run history and verifying
an exact-job rollback. The approved schedule is installed in the test project.
Read-only inspection found cron preloaded with background workers disabled.
An owner-approved temporary job successfully switched to a restricted
`NOLOGIN` role and checked cleanup-function execution permission, without
calling cleanup. Its exact job and role were removed and their absence
verified; the extension remains installed and its test run history remains.
Before the approved rollback test, the test project had 28 tracked synthetic
identities, no tracked identities older than 30 days and no remaining room
records. The test created one additional synthetic identity, temporarily
marked it old, verified cleanup selected only that identity, then forced a
rollback and confirmed the identity was restored.

### Proposed disposable-project scheduler verification

The temporary test below was approved and completed separately from the later
approval of the permanent schedule. The migration and cleanup function are in the
`postgres` database, owned by `postgres`. The Free project can pause, and
hourly execution cannot be guaranteed.

1. **Done:** With explicit test-project approval, install `pg_cron`, create one
   `NOLOGIN` cleanup runner role with only schema usage and cleanup-function
   execution, and allow the job owner to switch to it. Create one named,
   short-lived test job that switches to the runner and checks its execution
   privilege without invoking cleanup or deleting identities.
2. **Done:** Verify the job's database, role, run and result without logging
   identities. Remove only that exact test job and role, including its grant.
   Leave the extension installed; no permanent cleanup job is created.
3. **Partly done:** The synthetic cleanup test passed in a rolled-back
   transaction. The owner approved a reviewed schedule and scoped automated
   deletions in `yayplay-testdb` only, conditional on safety review and local
   tests. A proposed hourly cleanup uses a restricted runner; a separate
   daily job removes only these jobs' run records older than seven days. The
   second job can retain history even if cleanup fails. Monitor both jobs,
   since a failing retention job cannot bound its own history. A 30-second
   timeout must roll back a run, not partially delete data.

   The earlier named-job design could not safely lock the provider-owned
   `cron.job` table. The owner approved a private table containing only job
   IDs. The revised migration creates unnamed jobs, avoiding named-job
   replacement, and stores their returned IDs in that table. Retain the IDs
   until history is handled, and verify each job's owner, database, schedule
   and command before unscheduling. The revised migration passed safety review,
   local simulated tests, and hosted rollback tests and was applied to the
   approved test project. Both job IDs, owners and schedules were read back.
   The first hourly run succeeded at 19:00 UTC on 2026-12-25; the first daily
   history run and ongoing monitoring remain unverified.

**Alternatives considered:** running cleanup with broad owner privileges is
simpler but grants more power than needed. A separate service adds ongoing
cost and infrastructure. Purging history in the cleanup transaction fails to
bound it when cleanup repeatedly fails. Named jobs may overwrite an existing
same-name job, and the migration role cannot lock the provider's table. Two
unnamed jobs with a private ID registry avoid those problems, subject to
provider verification.

Files: created and applied
`supabase\migrations\20261226000000_yayplay_cleanup_schedule.sql`; edited
`docs\REALTIME_AND_DB.md`, `docs\TESTING_AND_DEPLOYMENT.md` and
`docs\IMPLEMENTATION_PLAN.md`. The previously applied migration remains
unchanged. Test role permissions, exact command behavior, failure rollback,
schedule metadata and scoped history retention before relying on the jobs.
Approval is limited to the disposable test project and the stated retention.

## Goal and boundaries

Evolve the current app toward the product and experience defined in its
app-owned product and design documents. Phase 1 rebuilds the shared/core visual
experience and catalogue while preserving current room behavior. Its merged
catalogue contains 25 upcoming games and the playable **yUno**. The 15
reference games have detailed designs; the 10 original app-design entries have
only confirmed names and catalogue descriptions. Future game screens and
mechanics are not implemented. YayPlay remains the owner's free-tier hobby
project.

- Use Vite, React, TypeScript, Tailwind CSS, vanilla Three.js and Supabase
  Realtime Broadcast. See [ARCHITECTURE.md](ARCHITECTURE.md#services-and-their-purposes)
  for the chosen platform architecture and its pending persistence design.
- Use a shared `src\platform\` folder and one folder per implemented game
  under `src\games\`. A game's TV and phone views are separate files within
  that game folder, not separate subfolders. Categories live in the registry.
- Retain private Realtime for live play and the trusted host's authority.
  Persist results/history and recovery checkpoints only after the data,
  privacy, retention and authorization rules are designed and reviewed.
- Use Supabase anonymous Auth, Postgres functions and policies, and private
  Realtime channels. These managed services replace the original no-database
  constraint by owner decision; today there is no custom server or user-facing
  login. Optional profiles must not replace anonymous room access.
- Use only services that are free or used entirely within a no-charge free
  tier, including development, testing, hosting and integrations. Verify
  current terms, quotas and whether overages can be charged before using a
  service; do not assume a free allowance guarantees a zero bill.
- Never enable a paid plan, paid add-on, billable overage or automatic upgrade.
  If a required service cannot remain free, stop and ask rather than spending
  money or silently weakening privacy, security or tests.
- Build and test only. Do not publicly deploy, expose a local server or make
  production changes as part of this phase.
- The host is trusted and can inspect or change its own in-memory game. The
  design does not prevent a compromised device, collusion or screen sharing.

## Current app behavior (implementation snapshot)

The following sections describe the current app and its existing first game.
The product targets and canonical rules for all games are in the app-owned
documents listed above; target requirements do not imply implementation.

### Routes and game shelf

- `/`: landing page with **Host on TV** and **Join with Code** (current copy).
- `/host`: host authority and shared dashboard, currently designed for a
  large screen; the host cannot join as a player from this route.
- `/join` and `/join/:code`: phone-first join flow, lobby, player controller or
  spectator view. The QR links to the current app origin and `/join/<CODE>`.
- `/leaderboard`: visual-only Hall of Fame placeholder; it does not read or
  invent saved results before Phase 2.
- The central registry contains yUno and the 25 upcoming games
  documented in `GAME_DESIGNS.md`. Only yUno is playable; every
  future game is marked Coming Soon and has no game route or implemented rules:
  - Board: Battleships, Dots and Boxes, Four in a Row, Ludo Blitz,
    Noughts and Crosses, Snakes and Ladders.
  - Card: Bluff / Cheat, Cabo, Make 21, Snap!, yUno.
  - Creative: 3D Pictionary, Doodle Dash.
  - Party: Bomb Defuse, Bomb Pass, Bumper Blobs, Colour Clash, Fib Finder,
    Hot Potato Meteor, Mini-Golf Showdown, Pass the Poison, Quiz Show,
    Simon Says.
  - Puzzle: Memory Match.
  - Word: Category Crunch, Word Rush.

### Codes, names and sessions

- Generate six characters with `crypto.getRandomValues` and the exact alphabet
  `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, without modulo bias. Display `XXXXXX`
  without a hyphen, as requested by the owner. This display change is local
  and has not been deployed to beta.
- Reserve codes atomically in the database. Retry a collision with a fresh
  browser-generated code up to ten times, then show an error. Reuse an expired
  code only with a new room UUID; expiry is enforced even before cleanup.
- The join input uppercases and strips disallowed characters and stops at six.
  Validate the resulting code again at the server boundary.
- A name is mandatory for players and spectators: trim surrounding whitespace,
  require 1-24 characters and display it as text. Duplicate names are allowed
  and must be visually distinguishable. Players choose an avatar color.
- Keep `{ playerId, name, color, roomCode }` and the anonymous Auth session in
  per-tab `sessionStorage`. Reconnect only to the same authenticated identity.
  If the session is lost, explain that the previous seat cannot be recovered
  and let the visitor explicitly rejoin as a new participant. Multiple sessions
  using the same anonymous identity represent one seat, not multiple seats.

### Admission, spectators and the queue

- Anyone with the code may join; knowing the code is not proof of identity.
  There is no kick or ban feature. If an unwanted visitor learns the code, the
  host can end the room and create a new one with a fresh code.
- A room has at most 10 player seats and 20 spectator places. Waiting player
  requests count toward the spectator limit. Reject a full spectator room with
  a clear message.
- A player request can take an open lobby seat. If the game is underway or all
  player seats are occupied, admit the requester as a spectator and queue them.
  A spectator can request or withdraw a next-game seat.
- Keep connected existing players first. Fill open seats automatically from
  the queue, earliest connected request first. A disconnected requester keeps
  their position during the grace period but does not block connected people.
  Spectators who have not requested a player seat stay spectators.
- Hold a disconnected lobby player or spectator place for 60 seconds, then
  release it. On return to the lobby, release disconnected game-player seats.
  Someone reconnecting after release can join or queue again if space remains.
- During an active game, a disconnected player's seat and hand remain reserved.
  Only authenticated membership and the host's verified per-member connection
  observation may drive seat transitions; never trust a claimed ID in a message.

### Host and room lifecycle

- The host alone starts a game and can **End Game**, returning everyone to the
  lobby without declaring a winner. It can also end the room and create another.
- The host renews a five-minute room lease every 30 seconds. Enforce expiry in
  room operations and authorization, independently of scheduled cleanup.
- A temporary host connection loss can recover while its page and in-memory
  state remain alive and the lease has not expired. Show an unreachable or
  reconnecting state while the outcome is uncertain.
- Refreshing or closing the host destroys the game. A returning host page
  creates a new room rather than inventing recovery; where possible it closes
  the previous room belonging to that same host identity. If the page vanishes
  without notice, explain confirmed expiry once it is established.
- Browser sleep or throttling can cause a lease to expire. Keep this limitation
  visible; never imply recovery after expiry or promise a latency target.

## yUno

The complete, canonical rules and screen design for the playable card game are
in [GAME_DESIGNS_CARD.md](GAME_DESIGNS_CARD.md#yuno). Keep this separate
from the upcoming Colour Clash reaction game; do not maintain a second rulebook
in this plan.

## Architecture and security

### Authoritative state and topics

The database is the source of truth for room reservations, lease, membership,
roles, queue and lobby/game lifecycle. Trusted host-only functions transition
room lifecycle and seats; room rows never store hands or gameplay snapshots.
The host is the source of truth for the in-memory game and observed connection
state. On disagreement or an unavailable membership service, disable affected
actions and reconcile rather than inventing success.

All Realtime topics are private and include the room UUID:

| Topic | Who reads | Who publishes | Purpose |
| --- | --- | --- | --- |
| `room:<CODE>:<ROOM_ID>` | Host and admitted members | Host | Public snapshots |
| `room:<CODE>:<ROOM_ID>:join` | Host and admitted members | Admitted members and host | Untrusted hints and public sync requests |
| `room:<CODE>:<ROOM_ID>:in:<USER_ID>` | Host and that member | That member | Presence, requests and player actions |
| `room:<CODE>:<ROOM_ID>:out:<USER_ID>:<GAME_ID>` | Host and that player | Host | That player's hand and action results |

Spectators get no private hand topic. Host validation rejects spectator actions.
Per-member ingress topics bind the sender through authorization, not JSON.
The per-game outbound topic prevents an old game's subscription receiving a
later game's hand. Server membership and role must be checked before publishing
private state.

Realtime caches authorization while a connection is active. Leaving a room is
not a promise of immediate forced revocation of a cached subscription. The host
must stop publishing private data to a released participant, and a new room
uses new topics. Already received information cannot be recalled. There is no
claim that an unwanted visitor can be kicked out of a known code.

### Contracts, rate limits and failure handling

- Validate all outside input and closed event shapes, size, room/game identity,
  actor, role, card ownership, turn and action legality. Do not log names, hands,
  tokens or secret values. Never expose a service-role key to the browser.
- Serialize host actions. Use action IDs and expected state versions to prevent
  duplicate effects and reject stale actions. Acknowledgements and complete
  snapshots carry versions; apply each stream monotonically and disable actions
  when the public and private versions do not agree.
- Resend snapshots on sync or reconnect. Limit action attempts to two per second
  per participant with burst four, and sync requests to one per second. Keep
  messages within the documented 8 KiB application budget; test worst-case
  hands and use a compact representation or bounded reassembly if needed.
- Coalesce broadcasts and handle rate limits with bounded backoff. An action
  remains pending until confirmed or explicitly rejected/timed out. Show
  authorization, connection, timeout, invalid action and quota failures.
- Supabase Free currently documents 200 concurrent connections, 100 messages
  per second and two million Realtime messages per month per project. These
  limits and message fan-out must be checked at implementation time; they are
  shared across rooms and do not guarantee any number of simultaneous parties.
  Do not auto-upgrade or weaken provider safeguards if limits are reached.
- Use Supabase Auth's native Cloudflare Turnstile support for anonymous sign-in.
  Use the free Turnstile tier; challenges can sometimes be visible. The public
  site key may be configured in the app, but the provider secret stays in the
  Supabase project. Limit successful room creations to three per anonymous
  identity per ten minutes; collision retries do not count. CAPTCHA and
  provider limits supplement this limit, but do not guarantee abuse prevention.

### Retention

Use a dedicated YayPlay Supabase project. While it is running, scheduled bounded
cleanup should remove expired room records and names approximately hourly.
Delete only identifiable YayPlay anonymous identities after 30 days of
inactivity, excluding identities associated with active rooms. Never delete
non-anonymous users or another app's data. Safely handle identities created
but not fully registered. If safe ownership or cleanup cannot be established,
stop and report the release blocker rather than deleting uncertain accounts.
Free-project pauses mean cleanup timing cannot be guaranteed.

## Approved UI baseline and accessibility

The shared platform uses the approved Arcade at Night direction and the
app's bundled Fredoka/Nunito fonts. The home page has the navigation, hero,
three-step introduction and grouped game shelf; host and phone routes keep
their focused layouts and current behavior. The Hall of Fame route is an
explicit preview placeholder until persistence is implemented.

- Host: currently uses a widescreen layout with TV safe margins, prominent
  monospace code, QR,
  player colors/names, connection state and a categorized locked game shelf.
- Lazy-load the host's Three.js scene: circular table, spinning discard, active
  color and direction cues, avatars and counts, and active-player spotlight.
  Draw Two, Wild Draw Four, Reverse and win get restrained effects. Respect
  reduced motion and provide equivalent readable information as overlays.
- If WebGL or the 3D scene fails, show a warning and an accessible 2D board.
  The host may use that fallback on any device; player and spectator routes do
  not render the host's 3D scene.
- Phone: portrait-first fanned touch card hand using a separately loaded
  Three.js scene and accessible 2D fallback; label every card, mark playable
  cards, dim unplayable cards, provide Draw and Last Card controls, a
  named-color Wild picker and a clear turn banner.
- Support keyboard operation, visible focus, accessible modal behavior,
  screen-reader status, at least 44 CSS-pixel targets and non-color cues. Show
  loading, empty, pending, disconnected, invalid, denied and error states.

## Platform delivery tracker

**Planning only.** P01A upgrades yUno before P01's device verification. P02-P07 cover the
shared platform, P08-P12 split the earlier Phase 2 target, and P13 checks
the combined result. The earlier Phase 1 visual baseline is already built;
it is not P01. No new game is included. The letters match the existing
[estimates](#platform-work-and-estimates) and [acceptance checks](TESTING_AND_DEPLOYMENT.md#platform-plan-acceptance).

**Next core-platform slice:** build and locally verify
[website-review improvements](#website-review-improvements) before starting
any new playable game. This is a prerequisite for new-game implementation,
not for independent platform work or the non-blocking user walkthrough. Its
effort is not included in the tracker totals below.

| Phase | Scope | Earlier work item | Subphases | 6h blocks | Status |
| --- | --- | --- | ---: | ---: | --- |
| [P01](#p01) | Platform and upgraded yUno verification | A | 4 | 1.25 | 🟠 **On Beta/TestDB** — One hosted round passed; physical/full-match cases pending |
| [P01A](#p01a) | yUno rules, guide and player recovery | New | 6 | 15 | 🟠 **On Beta/TestDB** — Implemented and deployed; v3 applied to testdb |
| [P02](#p02) | Arcade homepage and full screen | L | 4 | 2 | 🟠 **On Beta/TestDB** — Deployed to beta; physical TV checks pending |
| [P03](#p03) | Games library and supporting screens | U | 4 | 2 | 🟠 **On Beta/TestDB** — Latest two-state card styling local; prior version deployed |
| [P04](#p04) | Host setup, join and lobby | U | 4 | 2 | 🟠 **On Beta/TestDB** — Deployed; hosted host/player round passed |
| [P05](#p05) | Shared settings | S | 5 | 3 | 🟡 **Verified locally** — Implemented locally and unit tested |
| [P06](#p06) | Host & Play | B | 8 | 7 | 🟠 **On Beta/TestDB** — Deployed; physical Host & Play device check pending |
| [P07](#p07) | Live dashboard | C | 6 | 7 | 🟠 **On Beta/TestDB** — Deployed; separate display-device check pending |
| [P08](#p08) | Guests and room standings | R | 6 | 5 | 🟡 **Built locally** — Implemented; full-match settlement coverage pending |
| [P09](#p09) | Same-host recovery | H | 8 | 11 | ⬜ **Planned** |
| [P10](#p10) | Optional profiles and sign-in | P | 7 | 7 | ⬜ **Planned** |
| [P11](#p11) | Private history and guest conversion | P | 6 | 6 | ⬜ **Planned** |
| [P12](#p12) | Public results and Hall of Fame | F | 8 | 9 | ⬜ **Planned** |
| [P13](#p13) | Combined verification and release readiness | V | 5 | 5 | ⬜ **Planned** |
| [P14](#p14) | Post-build legal and public-launch readiness | New | 5 | TBD | ⏸ **Deferred** — until all approved games and features are built |
| **Total** | **Including P01 and the P01A estimate** | | **81** | **82.25** | |

**Effort:** one block is six hours of work, not a calendar day. Fractions
allow smaller tasks. P02-P13 total 66 blocks (396 hours), a planning point
within the original 37-62 day range, not an extra estimate to add to it.
P14 is not included in this estimate; size it after its jurisdiction and
review scope are established.
For comparison only, that range's midpoint is 49.5 days at eight hours per
day. P01 now adds 1.25 blocks for preparation, device testing and recording.
P01A is a preliminary 15-block (90-hour) estimate; allow 12-20 blocks
(72-120 hours), giving 79.25-87.25 blocks (475.5-523.5 hours) overall.
A full 500-point game can take longer than the session allocation; record
unfinished cases separately. Estimates exclude approval waits and newly
discovered fixes. Completed baseline work is not charged again.

**How to use the tracker**

- Request a task or range by ID. Keep IDs stable. Dependencies are required
  outputs, not permission to proceed. `-` means no additional task prerequisite;
  a range includes both ends. The owner wants P01A before the P01 device test;
  that test is not a technical dependency of independent design work.
  Order within a phase is suggested.
- Status cells use the lifecycle legend at the top of this document. Keep
  local, beta and owner acceptance distinct; record the
  revision, checks, results and outstanding cases in the testing guide.
- Each phase inherits the [common paths and rollout rules](#platform-work-and-estimates)
  and its linked technical section. P03/P04 share U; P10/P11 share P and
  one reviewed migration. Do not count shared work twice. Every estimate
  includes focused checks and documentation. No task authorizes a commit,
  push, provider change, hosted migration, deployment or rollback.

### P01

**Platform and upgraded yUno verification.** Test the new rules after P01A,
not the current rules first. [Scope, paths and stop conditions](#a-first-yuno-test-separate-host-and-phones)
&middot; [Device walkthrough](TESTING_AND_DEPLOYMENT.md#first-yuno-playtest).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P01.1 | Local baseline | Preserve the verified record: 123 tests, build and 39 isolated browser tests passed. | - | 0 | 🟡 **Verified locally** |
| P01.2 | Beta preparation | Confirm the beta revision, password gate, disposable testdb settings and quota. | P01.1, P01A.6 | 0.5 | 🟠 **On Beta/TestDB** — Verified for current beta |
| P01.3 | Device session | Use a separate host, two phones and a spectator. Check joins, challenge privacy, score, seat recovery, mobile data, a completed 500-point game, replay, queue and closure. | P01.2 | 0.5 | 🟠 **On Beta/TestDB** — One automated round and owner-verified real-phone QR/mobile-network join passed; full-match and gameplay cases pending |
| P01.4 | Evidence | Record the walkthrough outcomes and any untested edge cases. Stop on privacy, access or game-state failures; scope fixes separately. | P01.3 | 0.25 | 🟠 **On Beta/TestDB** — Hosted round evidence recorded; remaining cases open |

### P01A

**yUno rules and player-seat recovery.** Implemented and deployed after the owner
approved the build. Current beta deployment is verified for one hosted round;
further provider or release work still needs approval. The [current how-to guide](GAME_DESIGNS_CARD.md#yuno-how-to-play)
records the owner's decisions. Use Mattel's 108-card UNO Deluxe M2062 edition
as the reference, without copying branded wording or artwork. The 25 other games
remain out of scope.

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P01A.1 | Rules and scoring | Implement opening actions, draw-and-play, catchable last-card calls, Draw Four challenge, round settlement and 500-point winner. Test 2-10 players, final action cards and repeat actions. | P01.1 | 3 | 🟠 **On Beta/TestDB** — Deployed; 16 focused rule cases and one hosted round passed |
| P01A.2 | Private challenge | Deliver the challenged hand only to the eligible challenger; reconnect safely; apply the 60-second accept timeout. | P01A.1 | 2 | 🟠 **On Beta/TestDB** — Deployed and snapshot tested; random challenge flow not yet owner-verified |
| P01A.3 | Seat recovery | Use an eight-character code, bcrypt verifier, atomic seat rebinding, old-session fencing and DQ revocation. | P01.1 | 4 | 🟠 **On Beta/TestDB** — Implemented; migration applied to testdb; hosted recovery check pending |
| P01A.4 | Game controls and guide | Add in-app instructions, draw choice, calls/catches, challenge, round score, DQ and private-code controls. | P01A.1-P01A.3 | 2 | 🟠 **On Beta/TestDB** — Deployed controls and guide |
| P01A.5 | Integrated checks | Exercise complete and interrupted matches, private outputs, duplicate events, recovery, DQ and scoring. | P01A.4 | 3 | 🟡 **Verified locally** — Unit/build/isolated browser checks only |
| P01A.6 | Final review and rollout preparation | Recheck schema and authorization, compatibility, migration order and rollback. | P01A.5 | 1 | 🟡 **Verified locally** — Local db-safety review passed; hosted approval pending |

**Decisions and data flow:** Mattel's 108-card UNO Deluxe M2062 edition
linked from the guide, not the current yUno implementation or all UNO
variants, is the baseline; explicit YayPlay additions are labelled. A player
submits an action on their verified
private ingress -> the authoritative host checks seat, turn, game, version
and rules -> public board and scores go to members -> each player receives
only their authorized private output. A Draw Four may be challenged even if
it was played illegally; do not prevent the challenge by automatically
rejecting the card. Only the affected next player may choose accept or
challenge. Keep a snapshot of the challenged player's remaining hand after
the Draw Four was played in host memory only. Do not send it unless the
eligible player challenges, then send it only to that player's authorized
private output. Apply the outcome immediately; let the challenger dismiss
the hand independently, including on the final result screen. Retain the
snapshot in host memory only as needed for that player to reconnect and
acknowledge it; clear it on dismissal, room closure or match restart and
never replay it into another match. Never write it to the database or
another player's channel. A 60-second decision timeout accepts the penalty,
including if the chooser disconnects. Retry and reconnect must not reveal a different hand, apply
penalties twice or invent an outcome.

The call/catch window closes when the next player makes their first valid
move, not after a fixed five seconds. Serialize competing actions at the
host; a late or duplicate catch is rejected. Use the edition's opening-action
and scoring rules in the guide. Settle the final Draw Four, including a
challenge, before declaring a round winner. Rotate the dealer clockwise to
the next eligible player each round. A new deal keeps the same eligible
players and running scores; order final standings by points with ties and DQ
separate.
Explicitly leaving between rounds means DQ; leaving during a round is a
disconnect and preserves the seat. Disconnection alone does not mean DQ.
Show a walkover win when only one remains, but exclude it from future global
rankings. A new player needs a host-initiated restart with a new roster.
If no eligible players remain, stop and show that the game ended without a
winner. If a player never reconnects and has not left, do not silently DQ
them; the host can end the game. Existing optional timers and disconnect
behavior remain YayPlay additions and must not override a pending challenge.

**Seat recovery and privacy:** offer each player a private recovery code
while joining, with clear instructions to save it safely. Require an active
room, valid code and authenticated new session to reclaim the same seat,
not a nickname or claimed ID. Review the code's strength, verifier storage,
attempt limits, expiry, rotation, atomic rebind and cleanup before building.
Never put recovery codes in public snapshots, URLs, logs or analytics.
Fencing must stop the host sending hands to the previous identity even if a
Realtime subscription remains cached; test concurrent old/new sessions and
lost replies. A code is valid only for its seat and open room, not host
recovery or permanent profiles. Losing the code as well as the old session
means the seat cannot be reclaimed. DQ invalidates recovery for that match.
A person who learns the code may take the seat; information already seen
cannot be recalled.

**States and failures:** show pending, accepted, rejected and uncertain
actions, the score between rounds, DQ and walkover, recovery-code loss and
failed or expired claims. A disconnected player may reconnect before or
after the challenge timeout; synchronize from host state. Do not retry a
draw, challenge, score, rebind or deal as a fresh action after a lost reply.
Keep the guide and challenge disclosure accessible on phone and keyboard.
The host remains trusted and can inspect all hands; the reveal must never
enter public state, the spectator view, logs or other players' output.

**Proposed paths:** edit `src/games/yuno/logic.ts`, `src/games/yuno/types.ts`,
`src/games/yuno/authority.ts`, `src/games/yuno/wire.ts`,
`src/games/yuno/HostView.tsx`, `src/games/yuno/PhoneView.tsx`,
`src/platform/components/controllers/CardHandPad.tsx`,
`src/platform/pages/HostPage.tsx`, `src/platform/pages/JoinPage.tsx`,
`src/platform/index.css`, `src/platform/lib/hostRoom.ts`,
`src/platform/lib/clientRoom.ts`, `src/platform/lib/hostSession.ts`,
`src/platform/lib/playerSession.ts`, `src/platform/lib/protocol.ts`,
`src/platform/lib/snapshots.ts`, `src/platform/lib/clientState.ts`,
`src/platform/types/room.ts`, `src/tests/deck.test.ts`,
`src/tests/logic.test.ts`, `src/tests/authority.test.ts`,
`src/tests/wire.test.ts`, `src/tests/hostRoom.test.ts`,
`src/tests/clientRoom.test.ts`, `src/tests/hostSession.test.ts`,
`src/tests/protocol.test.ts`, `src/tests/snapshots.test.ts`,
`src/tests/clientState.test.ts`, `src/tests/roomFlow.test.ts`,
`src/tests/hostView.test.tsx`, `src/tests/phoneView.test.tsx`,
`tests/app.e2e.spec.ts`, `tests/realtime.integration.test.ts`,
`tests/party.hosted.spec.ts`, `docs/GAME_DESIGNS_CARD.md`, `docs/PRD.md`,
`docs/ARCHITECTURE.md`, `docs/REALTIME_AND_DB.md`, `docs/UI_UX_DESIGN.md`,
`docs/TESTING_AND_DEPLOYMENT.md` and `docs/IMPLEMENTATION_PLAN.md`.
Propose one new migration
`supabase/migrations/20261228000000_yayplay_player_recovery.sql`; the number
follows the v2 platform migration. Both are applied to the disposable test
database. If this is the first room
migration, it also implements the
[room-contract version gate](#platform-work-and-estimates); otherwise the
earlier migration must provide it. No new package or route is proposed.
Recheck paths and obtain approval before building; never edit applied migrations.

**Alternatives considered:** keep current simpler yUno rules, which does not
meet the requested experience; reveal only the challenge result, which the
owner declined; use the original tab session alone, which cannot reliably
recover after phone failure. A private reveal plus reviewed seat codes meets
the selected behavior but adds privacy and authorization risk. Previously
received cards cannot be taken back. Re-estimate after the schema review.

**Cross-phase impact:** P06/P07 must preserve recovered identities and
challenge privacy; P08/P11/P12 must store and display accumulated match
points and distinguish a 500-point win from an unranked walkover. Room and
global leaderboards continue to rank by match wins, not summed card points.
P09 must preserve round, scores, pending choices, recovery binding and
receipts. P13 tests the upgraded rules, not v1. Review these integrations
before their respective implementations.

**Readiness:** the owner selected the standard challenge transition: after a
successful challenge, the challenger takes the next turn. The catch window
closes on the next valid move or automatic skip. A reveal remains private
until dismissed and is re-sent on reconnect; v3 recovery uses an eight-character
one-time code, five attempts per ten minutes and a replacement code. A
read-only db-safety pass found no remaining high issues in the local draft.
The migrations are applied to the disposable test database. The host/player
flow passed one hosted round; recovery isolation and physical-device checks
still need verification.

### P02

**Arcade homepage and full screen.** Make the three choices visible from
the couch. [Launcher plan and paths](#arcade-launcher-and-dashboard-preview)
&middot; [Screen checks](TESTING_AND_DEPLOYMENT.md#arcade-launcher-checks).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P02.1 | Opening screen | Use a platform-wide hero, owner-supplied game-night image and three action tiles with Dashboard first and initially focused. Keep the game shelf and supporting sections below. | - | 0.5 | 🟠 **On Beta/TestDB** — Deployed to beta |
| P02.2 | Destinations | Link Host and Join to their routes. Replace the preview with the `/display` room-connection build when P07 is present, clearly marked as not physically verified. | P02.1 | 0.5 | 🟠 **On Beta/TestDB** — Deployed to beta |
| P02.3 | Full screen and remote | Offer user-initiated full screen on home and dashboard. Handle denial, exit, arrows, Enter, Back and visible focus without trapping navigation. | P02.2 | 0.5 | 🟠 **On Beta/TestDB** — Deployed to beta; physical remote check pending |
| P02.4 | Layout checks | Verify direct routes, phone zoom, 720p through 4K, 5% TV margins, readable labels and no scrolling to reach any TV choice. Record physical TV results separately. | P02.1-P02.3 | 0.5 | 🟡 **Verified locally** — Browser checks passed; physical TV pending |

### P03

**Games library and supporting screens.** Reuse the existing catalogue
on both surfaces. [Shared scope and paths](#u-shared-screens-and-library)
&middot; [Card design](UI_UX_DESIGN.md#games-library-layout-proposed).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P03.1 | Game cards | Render responsive cards with optional local artwork and a bundled fallback, icons, accents, real metadata and availability. Lead with a colorful playable yUno card; keep all 25 upcoming titles locked and visibly muted across all card elements. | - | 0.5 | 🟡 **Verified locally** — two-state appearance, artwork fallback and locked hover verified; release pending |
| P03.2 | Filters | Add All plus the registry categories to home and lobby. Keep filters independent and preserve host selection when hidden. | P03.1 | 0.5 | 🟠 **On Beta/TestDB** — Deployed |
| P03.3 | How to play | Illustrate creating a room, joining by QR or code and starting yUno. Remove TV-only instructions without implying a live separate display. | - | 0.5 | 🟠 **On Beta/TestDB** — Deployed |
| P03.4 | Browse checks | Test locked-only categories, missing duration, focus, result announcements and narrow layouts. Home never selects a game for a room. | P03.1-P03.3 | 0.5 | 🟡 **Verified locally** — Browser checks passed |

### P04

**Host setup, join and lobby.** Improve entry and Start without changing
who can play. [Shared scope and paths](#u-shared-screens-and-library)
&middot; [Lobby design](UI_UX_DESIGN.md#supporting-screens-and-sections).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P04.1 | Host setup | Focus on verification and Create room. Make copy device-neutral and retain explicit pending, denied and retry states. | - | 0.5 | 🟠 **On Beta/TestDB** — Deployed |
| P04.2 | Join form | Preserve six-slot code entry, scanner cancellation, manual fallback, name, color and player/spectator choices. Keep recoverable input on error. | - | 0.5 | 🟠 **On Beta/TestDB** — Deployed |
| P04.3 | Lobby layout | Enlarge code and QR, separate Players and Watching, group selected title, timer, connected count and Start reason. Separate End room. | - | 0.5 | 🟠 **On Beta/TestDB** — Deployed |
| P04.4 | Entry checks | Test both join methods, camera denial, empty/full rosters, one versus two connected seats and Start while filtering the shared picker. | P03.2, P04.1-P04.3 | 0.5 | 🟠 **On Beta/TestDB** — Hosted code join, Start and owner-verified physical-phone QR scan passed; repeat camera-denial/capacity cases pending |

### P05

**Shared game settings.** Show only controls the selected title supports.
[Implementation and paths](#s-shared-settings) &middot;
[Defaults and behavior](GAME_DESIGNS.md#shared-settings-plan).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P05.1 | Setting definitions | Declare supported controls, choices and defaults per game. Reject unsupported keys and invalid values. | - | 0.5 | 🟠 **On Beta/TestDB** — Deployed |
| P05.2 | Lobby controls | Render only declared options. Preserve yUno's Off/30/60/90 timer and hide rounds and kids mode for yUno. | P05.1 | 0.5 | 🟠 **On Beta/TestDB** — Deployed |
| P05.3 | Future controls | Support adjustable rounds, seconds and room kids mode using test definitions. Exclude unmarked content and block insufficient safe content. | P05.1 | 0.5 | 🟡 **Verified locally** — Unit tested |
| P05.4 | Start and replay | Restrict edits to the lobby host. Revalidate and freeze settings at Start, retain them on rematch and reset for a new room. | P05.2-P05.3 | 0.5 | 🟠 **On Beta/TestDB** — Deployed; rematch device case pending |
| P05.5 | Settings checks | Verify invalid input, double Start, filter changes, fixed rounds, kids rules and unchanged yUno timing without unlocking new games. | P05.4 | 1 | 🟡 **Verified locally** — Local unit/browser checks passed |

### P06

**Host & Play.** Two phones must be enough, without an extra tab or TV.
[Host seat design, paths and review gates](#b-host-and-play-on-one-device).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P06.1 | Role choice | Offer Host only by default or Host & Play with a nickname, avatar preview and shared-screen warning. | P04.1 | 0.5 | 🟠 **On Beta/TestDB** — Deployed |
| P06.2 | Verified seat | Atomic room creation and host seat changes bind one seat to the host identity. | - | 1.5 | 🟠 **On Beta/TestDB** — Implemented and migration applied; physical Host & Play check pending |
| P06.3 | Local participant | Use confirmed membership in roster, presence and Start counts. Count the playing host once; reject a host alone. | P06.1-P06.2 | 1 | 🟠 **On Beta/TestDB** — Deployed; physical Host & Play case pending |
| P06.4 | Private controller | Reuse the player hand and action checks locally. Keep host actions separate and never publish hidden cards with the board. | P06.3 | 1 | 🟠 **On Beta/TestDB** — Deployed and unit tested |
| P06.5 | Seat changes | Join or leave between games while retaining hosting. Block changes in live play and on the podium. | P06.3 | 0.5 | 🟠 **On Beta/TestDB** — Deployed with applied server checks |
| P06.6 | Queue | Use normal request order, withdrawal, promotion and full-capacity errors. No host priority or displaced player. | P06.5 | 0.5 | 🟠 **On Beta/TestDB** — Deployed; concurrency device check pending |
| P06.7 | Privacy and interruption | Conceal the hand on each deal, backgrounding or seat release. Block stale actions and explain phone sleep and lease expiry. | P06.4-P06.6 | 1 | 🟠 **On Beta/TestDB** — Deployed; phone refresh and stale recovery passed |
| P06.8 | Role checks | Verify host-only regression, two-phone win and replay, seat versus Start races, queue limits, hidden hands and disconnects. | P06.7 | 1 | 🟡 **Verified locally** — Unit/browser checks only |

### P07

**Live dashboard.** Replace the static preview only after a read-only
connection is verified. This does not require P06.
[Display design, paths and review gates](#c-dedicated-read-only-tv-or-laptop-dashboard).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P07.1 | Display membership | Restricted display admission, spectator capacity and a distinct display topic are drafted. | - | 1.5 | 🟠 **On Beta/TestDB** — Implemented and migration applied; hosted display-device check pending |
| P07.2 | Connection | Add code entry, normal verification and explicit Connect to `/display`; handle failures explicitly. | P02.2, P07.1 | 1 | 🟠 **On Beta/TestDB** — Deployed |
| P07.3 | Public board | Render roster, QR, public game state and standings from validated snapshots only. Host and display each render their own authorized scene, never the other device's canvas or private state. | P07.2 | 1.5 | 🟠 **On Beta/TestDB** — Deployed; TV-first turn-stage redesign built locally and pending release |
| P07.4 | Reconnect | Mark stale state, reconnect and sync, and disconnect without closing the room. | P07.3 | 1 | 🟠 **On Beta/TestDB** — Deployed; separate display check pending |
| P07.5 | Isolation checks | Test permissions, stale snapshots, capacity, reload and mid-game admission; verify no private subscription or player controls. | P07.4 | 1 | 🟠 **On Beta/TestDB** — Integration, host/player round and unit mocks passed; separate display-device check pending |
| P07.6 | TV acceptance | Check direct access, full screen, remote, reconnect and replay on a separate display. | P02.3, P07.5 | 1 | 🟡 **Verified locally** — Browser sizing passed; physical TV pending |

### P08

**Guest profiles and room leaderboards.** Keep guest play account-free.
[Room results and paths](#r-room-standings-and-guests) &middot;
[Data boundaries](REALTIME_AND_DB.md#phase-2-data-contract).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P08.1 | Guest preferences | Remember name and color in the browser, offer Forget and allow manual entry if storage fails. Keep seat access tab-only. | - | 0.5 | 🟠 **On Beta/TestDB** — Deployed and unit tested |
| P08.2 | Room records | Draft temporary participant mappings, a frozen roster and membership-only result reads. | - | 1 | 🟠 **On Beta/TestDB** — Applied and used by the hosted round |
| P08.3 | Finish once | Validate placements and winner together. Commit once before confirming results; retry identical requests safely. | P08.2 | 1.5 | 🟠 **On Beta/TestDB** — Implemented; migration applied; full-match settlement check pending |
| P08.4 | Room standings | Show room wins including guests, with equal totals tied. Watching alone never earns a result. | P08.3 | 0.5 | 🟠 **On Beta/TestDB** — Deployed; full-match settlement coverage pending |
| P08.5 | Expiry | Deny reads on close or expiry and cascade temporary records with the room. | P08.2 | 0.5 | 🟠 **On Beta/TestDB** — Applied; physical disposal checks pending |
| P08.6 | Result checks | Test rematches, seat changes, duplicate names, lost confirmations, unauthorized reads, cleanup and clearing preferences. | P08.1, P08.4-P08.5 | 1 | 🟡 **Verified locally** — Unit/browser coverage; hosted checks pending |

The 49-player outline-avatar set is owner-supplied artwork, not generated
application artwork. `public/avatars/png/` supplies runtime color variants and
the matching SVG filenames define validated IDs. The selected ID is stored in
guest preferences, carried by v4 room membership and preserved through recovery
and results for later profile reuse. The forward
`20261228010000_yayplay_room_avatars.sql` migration was applied to the approved
disposable beta/testdb on 2026-12-28. The guarded workflow validated the pinned
project and confirmation, previewed exactly this migration and applied it over
the transaction pooler. The client retains strict v2/v3 fallback for existing
rooms and legacy saved sessions. The workflow is now registered on the default
branch.

### P09

**Game persistence and host recovery.** Restore the same deal only to
the same active host session. [Recovery paths](#h-same-host-pause-and-recovery)
&middot; [Save and restore rules](REALTIME_AND_DB.md#host-save-and-restore).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P09.1 | Feasibility | Measure representative save size, long-game growth, latency and free-tier cost. Stop and re-estimate if limits cannot hold. | P08.2 | 1 | ⬜ **Planned** |
| P09.2 | Save format | Capture ordered cards, hands, turn, pending effects, remaining timers, versions and action receipts. Validate before restoration. | P09.1 | 1.5 | ⬜ **Planned** |
| P09.3 | Host-only storage | Review lease, host generation and version checks. Reject other readers and stale writers; expire saves with rooms. | P09.2 | 1.5 | ⬜ **Planned** |
| P09.4 | Save before publishing | Persist the initial deal and each changed version before acknowledgement. Reconcile ambiguous writes; retire the save with final settlement. | P08.3, P09.3 | 2 | ⬜ **Planned** |
| P09.5 | Returning host | Detect an eligible room before creating another. Offer Resume or confirmed End room, with clear lost-session and corrupt-save states. | P09.4 | 1 | ⬜ **Planned** |
| P09.6 | Match resumption | Reconcile presence, rebuild deadlines from saved time and replace client snapshots. Disable input until matching public and private versions arrive. | P09.5 | 1.5 | ⬜ **Planned** |
| P09.7 | End states | Restore a finished podium without replaying a win. Remove saves on abort or closure; distinguish expiry from transient failure. | P09.4-P09.5 | 1 | ⬜ **Planned** |
| P09.8 | Recovery checks | Interrupt deal, last-card call, disconnect and final move. Compare exact hands, timers and outcomes; reject stale tabs and repeat actions. | P09.6-P09.7 | 1.5 | ⬜ **Planned** |

### P10

**Permanent profiles and authentication.** Keep the room session separate.
[Profile plan and shared paths](#p-optional-profiles-and-private-history)
&middot; [Session design](ARCHITECTURE.md#optional-profile-boundary-planned).

**Open decision:** During P10 and P11.7 planning, consider requiring a
signed-in account to host while letting players join as guests or signed-in
users. Compare it with the current account-free hosting plan before approving
any change; see [audit history planning](#audit-history-planning).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P10.1 | Provider readiness | Confirm Google setup, callback origins, email sender/domain, no-charge limits and approval requirements. Record unavailable email delivery as a blocker. | - | 1 | ⬜ **Planned** |
| P10.2 | Session isolation | Prove separate profile and anonymous room sessions in one browser. Neither sign-in nor sign-out may replace a host or seat. | - | 1 | ⬜ **Planned** |
| P10.3 | Profile records | Specify owner-only profile access and temporary participant links. Review with P11's history schema as one migration before application. | P08.2, P10.2 | 1 | ⬜ **Planned** |
| P10.4 | Google | Handle sign-in and callback in a separate window during play. Support cancellation, blocked windows and retry without leaving the room. | P10.1-P10.2 | 1 | ⬜ **Planned** |
| P10.5 | Email code | Request and verify codes with the approved sender. Cover resend limits, invalid or expired codes and delivery failures. | P10.1-P10.2 | 1 | ⬜ **Planned** |
| P10.6 | Profile screen | Add `/profile`, chosen alias and avatar, confirmed account state and sign-out. No account details on shared screens. | P10.3-P10.5 | 1 | ⬜ **Planned** |
| P10.7 | Identity checks | Verify both sign-in methods, private access, shared-device sign-out and cross-device return without changing active gameplay. | P10.6, P11.1 | 1 | ⬜ **Planned** |

### P11

**Personal history and guest conversion.** Keep earlier guest matches
private. [Shared paths](#p-optional-profiles-and-private-history)
&middot; [Claim and import rules](REALTIME_AND_DB.md#private-linking-and-imports).
Plan P11.1 alongside P10.3, not after all of P10.

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P11.1 | History storage | Complete the shared profile migration with owner-only results, claim uniqueness and deletion rules. Review both parts before use. | P08.3, P10.3 | 1 | ⬜ **Planned** |
| P11.2 | Verified linking | Confirm the intended profile from both sessions. Reject expired links, conflicting accounts, duplicate seats and other players' claims. | P10.6, P11.1 | 1 | ⬜ **Planned** |
| P11.3 | Current game | Let a guest link during play or at the podium. Save the current result once on completion, including a simultaneous finish and link. | P11.2 | 1 | ⬜ **Planned** |
| P11.4 | Earlier games | Preview and import selected own results from this open room. Never publish retroactively, import after closure or award old wins globally. | P11.2 | 1 | ⬜ **Planned** |
| P11.5 | My history | List only personal outcomes across devices. Confirm deletion, prevent reimport of deleted claims and explain any effect on rankings. | P11.1, P10.6 | 1 | ⬜ **Planned** |
| P11.6 | History checks | Verify all three save windows, lost replies, account switching, private reads, repeat claims, expiration and deletion. | P10.7, P11.3-P11.5 | 1 | ⬜ **Planned** |
| P11.7 | App audit history | Scope a private administrative room and match history alongside P11/P12; resolve privacy, access, retention and implementation approval before building. | P08.2-P08.3 | TBD | ⛔ **Blocked** — owner decisions and review needed |

P11.7 is an additional proposal, not included in the tracker counts or effort
estimates and not an approval to retain guest data. See
[audit history planning](#audit-history-planning).

### P12

**Public results and global Hall of Fame.** Keep publication separate
from ranking consent. [Publication plan and paths](#f-public-matches-and-hall-of-fame)
&middot; [Hall of Fame design](UI_UX_DESIGN.md#future-hall-of-fame-layout-proposed).

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P12.1 | Publication policy | Review indefinite owner-only removal and family use. Default to private; lock the choice at room creation. | P08.2 | 1 | ⬜ **Planned** |
| P12.2 | Admission notice | Show the policy before QR/manual join, host participation or profile linking. Recheck it if the room changes. | P12.1, P11.2 | 1 | ⬜ **Planned** |
| P12.3 | Public records | Freeze eligible profiles at Start and publish only their real placements on finish. Omit guest-only matches and leave guest wins blank. | P12.2, P11.3 | 1.5 | ⬜ **Planned** |
| P12.4 | Ranking consent | Offer separate opt-in before Start. Require unchanged consent at finish; never backfill earlier wins. | P10.6, P12.1 | 1 | ⬜ **Planned** |
| P12.5 | Lifetime rankings | Award each eligible win once. Rank overall and per game with ties, not by name or unrelated numeric scores. | P12.3-P12.4 | 1.5 | ⬜ **Planned** |
| P12.6 | Withdrawal | Remove a deleted result's win. Clear totals on opt-out, restart fresh on return and leave owner-managed public entries separate. | P11.5, P12.5 | 1 | ⬜ **Planned** |
| P12.7 | Hall of Fame | Present genuine summary cards, podiums, rankings, per-game leaders and recent games. Handle partial, empty, loading and failed states. | P12.5 | 1 | ⬜ **Planned** |
| P12.8 | Publication checks | Verify actual response fields, guest exclusion, ties, consent races, deletion and owner removal before replacing the placeholder. | P11.6, P12.6-P12.7 | 1 | ⬜ **Planned** |

### P13

**End-to-end testing and release readiness.** Record evidence, not a
deployment. [Combined acceptance](TESTING_AND_DEPLOYMENT.md#platform-plan-acceptance)
&middot; [Verification gates](#verification-gates). Only the two common
planning and testing documents are updated for this phase.

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P13.1 | Regression | Repeat local checks across the integrated build. Verify upgraded yUno rules, access, room versions, routes and failure handling. | P01A.6, P02.4, P03.4, P04.4, P05.5, P06.8, P07.6, P08.6, P09.8, P12.8 | 1 | ⬜ **Planned** |
| P13.2 | Real-device match | Repeat the baseline with a playing host, private phone hand, TV, mobile data, sign-in, host recovery, rematch and close on approved beta. | P01.4, P13.1 | 1 | ⬜ **Planned** |
| P13.3 | Accessibility | Check phone and tablet controls, screen readers, keyboard, TV remote, viewing distance, zoom, contrast and reduced motion. | P13.1 | 1 | ⬜ **Planned** |
| P13.4 | Data and operations | Verify reviewed access boundaries, expired-room cleanup, history retention, public withdrawal behavior, usage and no-charge limits. | P13.1 | 1 | ⬜ **Planned** |
| P13.5 | Release decision | Record pass/fail/not run, unresolved blockers, compatible rollback and owner acceptance. Hold if a required gate fails; no automatic deployment. | P13.2-P13.4 | 1 | ⬜ **Planned** |

### P14

**Post-build legal and public-launch readiness (deferred).** Start only after
all games and platform features approved for the product are built, including
any future game phases, and P13 is complete. This is a planning gate before
an open public launch, not authorization to change the current beta, deploy,
or make hosted changes. Legal requirements depend on the actual operator,
audience, launch jurisdictions, data flows and whether the product takes
payments; obtain qualified legal review rather than treating this checklist
as a legal opinion.

| ID | Subphase | What happens / completion evidence | Depends on | 6h blocks | Status |
| --- | --- | --- | --- | ---: | --- |
| P14.1 | Scope and legal review | Record launch jurisdictions, operator details, intended age group and monetization plans with the owner and qualified counsel. Resolve whether business/contact disclosures, grievance handling or child-specific requirements apply. | All approved game and feature phases, P13 | TBD | ⏸ **Deferred** |
| P14.2 | Data and service inventory | Inventory each shipped game's data, browser storage, forms, identity/recovery flows, sharing/publication, retention/deletion and third-party services/scripts against the deployed app. | P14.1 | TBD | ⏸ **Deferred** |
| P14.3 | Notices and consent | Draft and review accurate privacy, terms and support/contact information. Decide which notices and consent controls are required; gate non-essential tracking where applicable. Do not invent addresses, contacts, data practices or policy claims. | P14.1-P14.2 | TBD | ⏸ **Deferred** |
| P14.4 | Consumer and content review | Check product/privacy/availability claims, reviews, urgency and pricing for accuracy; verify asset permissions and image alternatives. Add payment, pricing, refund and cancellation disclosures only if monetization or a payment provider is approved. | P14.1-P14.3 | TBD | ⏸ **Deferred** |
| P14.5 | Readiness evidence | Record counsel's review, owner decisions, policy-to-implementation checks, unresolved issues and any required fixes. Hold open public launch on unresolved applicable legal, privacy or accessibility blockers; do not claim that AI review guarantees compliance. | P14.1-P14.4 | TBD | ⏸ **Deferred** |

**Alternatives considered:** fold this into P13 now, or defer it as a separate
gate. Defer it because the review must describe the finished games, features,
data flows and launch configuration; doing it earlier risks stale notices and
missed collection paths. P13 remains the technical verification phase and is
not replaced by legal review.

**Paths:** this planning entry edits `docs/IMPLEMENTATION_PLAN.md` only. The
later implementation is expected to review `src/platform/App.tsx`,
`src/platform/index.css`, `docs/PRD.md`, `docs/ARCHITECTURE.md`,
`docs/REALTIME_AND_DB.md`, `docs/UI_UX_DESIGN.md` and
`docs/TESTING_AND_DEPLOYMENT.md`; create or change policy/contact pages and
tests only after P14.1-P14.2 establish the applicable requirements and exact
scope. No payment pages, cookie banner, legal identity or policy text are
pre-approved by this plan entry.

## Implementation phases and paths

Paths below are relative to the project root.
Read each existing file before editing; integrate existing work and do not
discard unrelated changes.

### 5. Reference-baseline visual rebuild (Phase 1)

Approved; implementation and verification status is recorded in the status
section above. Reuse the current routing, room, identity, QR, CAPTCHA, game
selection and Realtime behavior while refreshing the shared presentation.
Create a Hall of Fame placeholder only; do not add fake results or database
calls.

Files: edit `src/platform/App.tsx`, `src/platform/index.css`,
`src/platform/pages/HostPage.tsx`, `src/platform/pages/JoinPage.tsx`,
`src/platform/components/lobby/GamePicker.tsx`,
`src/platform/components/lobby/PlayerList.tsx`, `src/games/registry.ts`,
`tests/app.e2e.spec.ts`, `docs/IMPLEMENTATION_PLAN.md`, `docs/PRD.md`,
`docs/UI_UX_DESIGN.md` and `docs/TESTING_AND_DEPLOYMENT.md`; create
`src/platform/pages/LeaderboardPage.tsx` and
`src/tests/gameRegistry.test.ts`.

**Alternatives considered:** restyling only the landing page would not show
the main TV/phone flows; rebuilding the shared screens while reusing current
room logic gives a complete visual preview without changing platform
behavior. Adding history and recovery in this same change would mix the
preview with privacy-sensitive database work, so that remains deferred.

### Platform work and estimates

**Planning baseline, 2026-12-27.** The first separate-host yUno
[device test](#a-first-yuno-test-separate-host-and-phones) follows P01A
and needs an approved beta revision. No additional playable games, content
packs, replacement transport, paid services or host transfer.

Rough effort for one developer familiar with this app, in focused working
days. Includes implementation, focused tests, fixes, review preparation and
documentation. Assumes existing tools and access to test devices. Excludes
provider and approval waits, domain procurement, legal advice, production
rollout and major redesign after device tests.

| Work | Depends on | Days | Exit evidence |
| --- | --- | ---: | --- |
| L. Launcher, full screen and static dashboard preview | Existing app | 1-2 | Three destinations visible without scrolling on TV |
| U. Library, instructions, host setup, join and lobby | Existing app | 2-4 | Filters on both shelves; working QR, roster and Start |
| S. Settings including hidden rounds and kids mode | Existing picker | 2-3 | yUno timer unchanged; capability tests pass |
| B. Host & play, including lobby role changes | Existing room model | 4-7 | Two phones finish and replay; queue and privacy enforced |
| C. Live display | L, not B | 4-6 | Separate public board reconnects without affecting play |
| R. Room results and guest preferences | Existing room model | 3-5 | Wins across rematches in that active room only |
| H. Same-host recovery | R for final settlement | 6-10 | Restore one deal; no duplicated move or winner |
| P. Google and email-code profiles, import and private history | R | 7-12 | Return on another device, save and delete own results |
| F. Published matches and lifetime Hall of Fame | R and P | 5-8 | Guest exclusion, tied ranks, withdrawal and deletion verified |
| V. Combined device, accessibility and release checks | Delivered work | 3-5 | Record devices, interruptions, permissions and free-tier use |
| **Total** | **All above** | **37-62** | **About 8-13 five-day weeks, rounded up** |

**Scope choices:** L + U is the smallest visible improvement (3-6 days).
L through C is the recommended first platform milestone (13-22 days):
two-phone play and an optional TV without accounts or saved hands. The full
plan adds R/H/P/F (21-35 days) and V. Allow device checks for any smaller
release; count V only once for the full plan. Re-estimate H after measuring
save latency and P after proving session isolation and free email delivery.

**Common paths:** each slice edits `docs/IMPLEMENTATION_PLAN.md` and
`docs/TESTING_AND_DEPLOYMENT.md`. UI slices also edit `docs/PRD.md`,
`docs/UI_UX_DESIGN.md`, `src/platform/index.css` and `tests/app.e2e.spec.ts`.
Database slices also edit `docs/ARCHITECTURE.md`, `docs/REALTIME_AND_DB.md`
and `tests/realtime.integration.test.ts`. Additional paths below are relative
to the root. No moves, deletions or packages proposed. V edits only the two
common documents. **Alternatives considered:** emulation misses TV input,
mobile suspension and email delivery; combine isolated and device checks.

**Rollout gates:** before each database slice, review scope and paths, then
review the actual new migration, policies, functions, grants and cleanup
before use. Check migration numbers against real history. Apply additive
changes first in an approved disposable environment. Keep old rooms on
their original contracts, reject incompatible clients clearly in new rooms,
and never enable publication on legacy rooms. Verify the server before
exposing controls. On failure, hold the affected release, let compatible
sessions finish and seek approval to restore the compatible frontend or
apply a forward database fix. Never revert applied migrations or recreate
deleted history. Separate permission for providers, testdb, beta and live.

**Compatibility:** the first room migration adds a server-set contract
version on `yay_rooms`, defaulting existing rooms and old creation calls
to v1. New creation and admission functions negotiate supported versions;
old functions must reject newer rooms, not skip their checks. Pin the
version until closure. Check old/new joins, refresh and queued rematches
in both directions. Include `src/platform/lib/hostRoom.ts`,
`src/platform/lib/clientRoom.ts`, `src/platform/types/room.ts`,
`src/tests/hostRoom.test.ts` and `src/tests/clientRoom.test.ts` in that
first slice. Release each later version with its matching server contract.

### Arcade launcher and dashboard preview

**Deployed to beta; physical display verification incomplete.** The original yUno
spotlight and static dashboard preview were superseded by the owner's
platform-wide homepage direction and the deployed read-only display build.
Host/player Realtime passed a hosted round; separate display authorization
and physical TV checks remain open. See
[milestone C](#c-dedicated-read-only-tv-or-laptop-dashboard).

1. Replace only the homepage's opening view with the
   [TV-first launcher](UI_UX_DESIGN.md#proposed-arcade-launcher). Show the
   platform-wide copy and owner-supplied game-night image. Keep the
   three choices visible on landscape browser sizes and the catalogue,
   instructions and Hall of Fame reachable below.
2. **Show dashboard** -> `/display`; **Host a game**
   -> `/host`; **Join a game** -> `/join`. Focus Dashboard on initial load
   without overriding a hash or existing focus. Use normal links with visible
   focus, arrow keys and Enter/OK. Navigation does not create or join a room.
3. Share an optional Full screen control between the launcher and preview.
   Use native browser capability checks and actual fullscreen events. A
   rejection or exit must not lose focus, disable links or claim success.
   Preserve browser Back, direct URL entry, refresh and zoom. No new package,
   account, database operation, environment variable or hosting configuration.
4. Run the [screen checks](TESTING_AND_DEPLOYMENT.md#arcade-launcher-checks)
   and existing local checks. Verify direct `/display` on an approved beta
   build before sign-off. If navigation or readability regresses, hold the
   release; restoring the prior frontend requires no data rollback. Deployment
   or rollback still needs separate permission.

**Implementation paths:** `src/platform/pages/DisplayPage.tsx` and
`src/platform/components/FullscreenButton.tsx`; edit `src/platform/App.tsx`,
`src/platform/index.css`, `tests/app.e2e.spec.ts`,
`src/tests/vercelRoutes.test.ts`, `docs/PRD.md`, `docs/UI_UX_DESIGN.md`,
`docs/ARCHITECTURE.md`, `docs/TESTING_AND_DEPLOYMENT.md` and
`docs/IMPLEMENTATION_PLAN.md`. No file moves or deletions. The existing
Vercel page rewrite should handle `/display`; verify it rather than adding
another rule preemptively.

**Alternatives considered:** widening the existing hero (hours) leaves the
playable title hidden and choices too small. A launcher with a preview makes
each destination clear without requiring new service permissions. A live
board (several days plus database and device review) belongs in C.

### Website-review improvements

**Status: built and locally verified (hosted/device checks and user walkthrough pending).** This core-platform
build is a prerequisite for starting implementation of any new playable
game: complete the build scope and the local acceptance and verification
checks below first. The follow-up user walkthrough does not block this
build; existing hosted and device release gates remain unchanged. The owner
selected the scope and wording below after a review informed by the
[wondelai skills](https://github.com/wondelai/skills). This is a separate
small platform UI slice; its effort is not included in the P01-P14 estimates,
and it does not claim that the
external skills were installed. A request to build is separate from permission
to commit, push, deploy or change a hosted service.

**Keep:** Arcade at Night, the approved fonts and artwork, Dashboard first
and initially focused, existing launcher navigation and keyboard behavior,
the room and recovery contracts, and the current beta access gate. Do not add
a dependency, migration, analytics, new service, native sharing flow or game.

#### Build scope

1. **Theme controls:** make each Light and Dark button's actual clickable
   rectangle at least 44 by 44 CSS pixels on every route, including at 320px.
   Keep accessible names, pressed state, keyboard focus and the existing
   storage-error announcement. The header must not overflow or cover controls.
2. **Recovery-code copy:** after a successful clipboard write, show and
   announce `Recovery code copied.` beside the private recovery code. On an
   unavailable clipboard or failed write, show `Could not copy the recovery
   code. Select and save it manually.` Never show success before the write
   completes. Keep copy feedback separate from unrelated errors; clear or
   replace stale feedback on another attempt and when leaving the room or
   changing seats. Do not log, transmit or add the private code to a URL.
3. **Scanner wording:** while scanning, say `Point your camera at the room QR
   code.` Preserve the camera-permission flow, same-origin validation,
   cancellation, camera release, manual entry and existing error handling.
4. **Browser titles:** set a descriptive title for each route: home
   `YayPlay | game night, anywhere`, host `Host a game | YayPlay`, both join
   routes `Join a game | YayPlay`, display `Show dashboard | YayPlay`,
   leaderboard `Hall of Fame | YayPlay`, and unknown paths
   `Page not found | YayPlay`. Never put room or recovery codes, names or
   other participant data in the title. Preserve direct entry, hashes, Back
   and current routing.
5. **Homepage clarity:** keep the existing headline and replace its supporting
   paragraph with `Play online party games together. Host from your device,
   then invite friends by code or QR. yUno is playable now; more games are
   coming.` Replace the Dashboard choice's small text with `Connect an
   existing room`. Keep the three choices, their destinations and order,
   initial focus and the facts about joining, accounts and internet access.
6. **Phone instructions:** below the launcher facts, show a `How to play`
   link at widths of 760px and below. Link to the existing `#how-it-works`
   section; do not create a page or change desktop navigation. Keep the link
   keyboard-accessible, visibly focused and at least 44 by 44 CSS pixels.
7. **Game-card feedback:** remove card-level hover movement and hover border
   changes from non-clickable game articles, including the playable card.
   Preserve the host shelf's actual Select game button, its states and
   feedback, category filters and availability labels.
8. **Host invitation:** while in the host room lobby (hidden in the compact
   live-game corner header), place a `Copy invite link` button in the room
   banner. Construct the same current-origin `/join/<room code>` URL already
   encoded in the room QR. Explain next to the action: `Anyone with this link
   can request to join this room.` Copy only after a deliberate button press.
   After the clipboard write succeeds, announce `Invite link copied.` If the
   clipboard is unavailable or rejects the write, show `Could not copy the
   invite link. Select and copy it manually.` and expose the current link as
   selectable text. Keep this feedback separate from room and connection
   errors; replace stale feedback on retry and remove it when the room closes
   or changes. Do not copy or expose a private recovery code, player identity,
   hand or beta password. Keep the existing room code and QR available; the
   invite neither joins automatically nor bypasses the beta gate or server
   admission checks.
9. **Player-facing beta copy:** on `/display`, replace the developer-oriented
   `DASHBOARD · TEST BUILD` eyebrow with `PUBLIC BOARD` and replace the
   verification-status note with plain player-facing copy (`Connect a TV,
   laptop or tablet to follow a room without showing player hands.`). On
   `/leaderboard`, replace `this visual preview` with plain coming-soon copy
   (`Saved results are coming soon. Opted-in games will appear here.`). Keep
   both screens honest about what is not yet connected.
10. **Shared Brand mark:** extract `Brand` (`Gamepad2` icon + `YayPlay` +
    `BetaPill`) into a shared component and reuse it across `/`, `/host`,
    `/join`, `/display`, `/leaderboard` and unknown paths. Keep the tagline
    and byline on home only.
11. **Accessible End room confirmation:** on `/host`, replace native
    `window.confirm(...)` for `End room` with an accessible `<dialog>` modal
    matching the `YunoGuide` pattern (traps focus via `showModal()`, explains
    that ending the room closes it for everyone, offers `Cancel` and `End
    room` actions, cancels on `Escape`, and returns focus to the triggering
    button on cancel).
12. **Targeted CSS token cleanup:** replace hardcoded light-mode hover/surface
    values in touched styles (including `.button-secondary:hover`) with
    semantic CSS custom properties so dark and light themes stay consistent
    without changing unrelated layouts.

**Implementation paths:** read and update `src/platform/App.tsx`,
`src/platform/components/Brand.tsx`, `src/platform/index.css`,
`src/platform/components/ThemeControl.tsx` if needed,
`src/platform/components/lobby/GamePicker.tsx`,
`src/platform/components/lobby/QrScanner.tsx`,
`src/platform/pages/HostPage.tsx`, `src/platform/pages/JoinPage.tsx`,
`src/platform/pages/DisplayPage.tsx` and
`src/platform/pages/LeaderboardPage.tsx`.
Add focused coverage to existing tests, including `tests/app.e2e.spec.ts`,
using synthetic room and recovery codes and mocked clipboard/room behavior.
Do not connect tests to a hosted project. Update this plan,
`docs/PRD.md`, `docs/UI_UX_DESIGN.md` and
`docs/TESTING_AND_DEPLOYMENT.md` to reflect the actual built behavior and
checks; update other existing documents only if their statements are affected.

#### Acceptance and verification

- Check each theme button's bounding rectangle at 320px and desktop widths
  on home, host, join, display and Hall of Fame. Check 200% text enlargement,
  visible focus, both themes, no overlap and no horizontal page overflow.
- Test successful, rejected and unavailable clipboard writes for both copy
  actions; repeat attempts, unrelated errors, and room/seat changes. A
  rejected or unavailable write must never produce a success message. The
  invite fallback must be selectable and contain the same synthetic URL as
  the room QR, without private data. Check keyboard operation and status
  announcements. Keep manual recovery-code selection available on failure.
- Test each direct route title, including a prefilled join URL and unknown
  route; titles must not include the synthetic room code. Check scanner text,
  camera denial and cancellation, and the existing QR scan behavior.
- At 320px, 390px, 1280x720 and 1920x1080, check launcher choices, focus,
  normal hash navigation, the phone-only shortcut, text wrapping and
  keyboard/remote-style navigation. The three choices must remain visible
  without scrolling at the previously specified landscape TV sizes. Check
  home and host shelves: non-interactive articles do not suggest a hover
  action, while the actual host selection button still works.
- Run focused tests first, then `npm test`, `npm run build`, and
  `$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e`. Record exact
  results and any failures; do not claim device, hosted or deployment
  verification from isolated tests. No hosted test or deployment is approved
  by this plan.
- **After the build, not a build gate:** observe first-time participants
  choosing Host, Join and Dashboard and locating the instructions, without
  leading them. Record the device, task, unaided result and points of
  confusion without storing names, room codes or private data. A small
  walkthrough identifies possible problems, not statistical proof. Bring any
  further design changes back for owner approval; physical-TV, screen-reader
  and hosted-display checks remain separate open release gates.

### U. Shared screens and library

Apply the [supporting screen designs](UI_UX_DESIGN.md#supporting-screens-and-sections)
as a separate pass. Keep existing routes. Both shelves use the same registry,
All plus six filters and the same cards. Only a host can select a playable
game. Filtering changes the list, not the selection, timer or Start state.
Keep the selected title and Start reason above the shelf. Preserve manual
join, scanner, verification, reconnect and errors. The playing host's name
and color preview ships with B. Test both shelves independently, locked-only
results, keyboard/remote focus, zoom, scanner failure, empty/full rosters
and one versus two connected seats. No data change; revert only the
presentation if navigation regresses.

**Paths:** additionally edit `src/platform/App.tsx`,
`src/platform/components/lobby/GamePicker.tsx`,
`src/platform/components/lobby/PlayerList.tsx`, `src/platform/pages/HostPage.tsx`,
`src/platform/pages/JoinPage.tsx` and `src/tests/gameRegistry.test.ts`.
**Alternatives considered:** a library route or separate pickers duplicate
catalogue logic. Keep one picker with local filter state.

### S. Shared settings

Use the [settings contract](GAME_DESIGNS.md#shared-settings-plan). Host
chooses a playable title -> show supported options -> validate again inside
the serialized Start operation -> freeze a copy for the deal. Keep yUno's
timer wire format. Exercise hidden controls with synthetic test definitions,
including missing safe content, unsupported values, repeated Start and
rematch. Retain the old timer UI if checks fail; never relax game rules.

**Paths:** edit `docs/GAME_DESIGNS.md`, `src/games/registry.ts`,
`src/platform/pages/HostPage.tsx`, `src/platform/lib/hostSession.ts`,
`src/tests/gameRegistry.test.ts` and `src/tests/hostSession.test.ts`;
create `src/platform/components/lobby/GameSettings.tsx`,
`src/platform/lib/gameSettings.ts` and `src/tests/gameSettings.test.ts`.
**Alternatives considered:** one global form offers irrelevant choices;
per-game forms duplicate validation. Use typed, opt-in settings per title.

### yUno playtest and device roles

**Planning only.** The owner chooses when to proceed with each item. A follows
P01A but does not require B or C. B and C are separate proposals, not Phase 2
persistence. All use the [current local yUno rules](GAME_DESIGNS_CARD.md#yuno-how-to-play)
once implemented, private Realtime, real human verification on beta and
disposable test data. No new dependency, paid service, permanent result,
saved hand or host-refresh recovery.

#### A. First yUno test: separate host and phones

**New P01A build needed.** Allow extra time for a complete 500-point game;
do not report an unfinished game as passed.
Use one laptop (optionally connected to a TV) or a supported TV browser as
host, two or more phones as players and an independent spectator session.
The host is not a seat. Follow the
[device walkthrough](TESTING_AND_DEPLOYMENT.md#first-yuno-playtest) in order.

1. Review the entire proposed beta change, including existing local commits
   and uncommitted files. Re-run `npm test`, `npm run build` and the isolated
   `npm run test:e2e` with `PLAYWRIGHT_BROWSERS_PATH=0`. Stop on failure.
   These checks do not exercise live sign-in or a real match.
2. Only after separate owner approvals for commits, push and beta deployment,
   verify the intended revision on beta/testdb, direct routes, yUno tile,
   beta password gate and free-tier capacity. P01A's reviewed migration requires
   separate testdb approval before this test. If the new
   beta fails, stop testing and request approval to restore the last working
   beta deployment; never switch to live or apply the beta no-CAPTCHA mode to
   a public project.
3. Host creates room -> Supabase checks identity, code and membership ->
   authorized phones join -> host validates each turn, card and retry ->
   shared board plus separate private hands -> winner -> lobby -> fresh game
   -> end room. The host tab owns the match; the database holds the room,
   seats and current match ID, not cards. No host refresh during the match.
4. Pass only with recorded real-device evidence for the full walkthrough,
   including spectator, reconnect, mobile data and rematch. A hand leak,
   duplicate move, conflicting winner, stuck room or failed sign-in blocks
   sign-off. Record untested cases separately; plan fixes against observed
   failures, not speculative changes. This is not public-release approval.

**Paths:** edit `docs/IMPLEMENTATION_PLAN.md` and
`docs/TESTING_AND_DEPLOYMENT.md` for the plan and subsequent results only.
No new files, routes, settings or app edits planned for A.

**Alternatives considered:** a 15-30 minute two-phone win is a useful smoke
test but misses reconnection, privacy and replay. Testing the current beta
alone would test an older build. The full device run is the first milestone.

#### B. Host and play on one device

**Future proposal, several development days plus review and device testing.**
The owner wants both role selection at creation and changes between games.
The design below requires approval before implementation. No dependency on
the separate display: two phones alone must be enough for a match.

- Offer **Host only** (default, no seat) or **Host & play** (name and avatar
  color required) on `/host` on any supported device. Use device-neutral
  home copy. Keep the six-character code, QR, roster and start controls.
  An active host seat counts once toward 2-10, so one other connected player
  is enough. The host alone still starts, ends and closes the room.
- In the lobby, including after a win or early end, offer **Join as player**,
  **Withdraw request** or **Leave player seat** as appropriate. Staying
  seated is the default between games. Releasing a seat keeps hosting, clears
  the private view and promotes the next eligible request. No role changes
  during play or on the podium. A full table puts the host at the back of
  the normal connected queue, counting toward the 20 spectator slots. If
  those are full too, explain and keep host-only. No displacement or priority.
- Treat playing or waiting to play as a private-device choice. Warn before
  switching on a shared screen; never mirror this tab to a TV. Keep the hand
  hidden until deliberately revealed for each deal, including after queue
  promotion. Hide on backgrounding and when leaving play. Reuse `PhoneView`
  and `CardHandPad` for the host's own hand, not a second tab. Keep turn,
  color and call status nearby; separate host controls from card taps and
  confirm destructive actions. Host-only shows the public board as today.
- Warn all hosts to keep the tab awake and foregrounded. Phone locking may
  suspend the entire host, not just its player seat. Keep the normal timer
  choice, including Off; do not invent a host-only skip. While unreachable
  block input, sync on return and explain expiry. Test screen lock on both
  sides of the five-minute lease. Only H later adds page-loss recovery.
- **Data flow:** verified anonymous host -> new host-only database functions
  to create with a seat in one transaction or set the desired lobby seat ->
  lock the live room, verify owner, phase and validated name/color, reconcile
  queue and capacity, then return confirmed membership. Reuse `yay_create_room`,
  `yay_members` and `yay_reconcile_members`; keep ordinary `yay_join_room`
  closed to the host. Bind the member to the signed-in host, never a supplied
  player ID. Keep the existing host-only start check. Start and seat changes
  serialize on the same room; repeats cannot create two seats or move a
  request forward. While queued, only the host-seat operation may change
  this member's request, not the ordinary spectator operation. No new
  table or identity.
- `HostSession` treats its own member as local, connected for the lifetime of
  the valid host lease. Skip its remote presence and hand channels. Route local
  taps through the same serialized membership, action ID, version, rate,
  clock, turn and ownership checks in `GameAuthority` as remote actions.
  Derive only that seat's hand and legal moves locally from the same version.
  Publish only public state to the room and individual hands to authorized
  remote players. The trusted host still holds all hands in memory; this is
  screen privacy, not protection against a dishonest host. Do not log names,
  hands, room codes, identity values or tokens.
- Show setup/loading, empty lobby and disabled reasons. While pending, offline,
  stale or denied, disable affected controls and show the reason. On uncertain
  writes re-read confirmed membership/room state before retry. If an initial
  creation cannot be confirmed, show the uncertainty and require an explicit
  restart, never assume a seat or repeat a deal. On lost action confirmation
  synchronize and retry only the same action. A dropped host connection blocks local play until
  reconciled; host refresh, closure or lease expiry still ends the match.
- **Acceptance:** test host-only regression, host plus one phone through a
  win and rematch, queue promotion/withdrawal, full limits, seat versus Start
  races, repeated taps, invalid membership, failed writes, Wild/call/timeouts,
  network interruption and expiry. Verify the private view on a narrow phone
  and tablet, keyboard and touch, with no hand in public snapshots or shared
  views. Use local unit/mocked rooms, isolated browser tests, reviewed
  disposable database checks and a separately approved beta device run.

**Paths proposed:** create
`supabase/migrations/20261226010000_yayplay_host_seat.sql` and
`src/platform/components/lobby/PlayerDetails.tsx` (extract the existing
name and color fields for both forms);
edit `src/platform/App.tsx`, `src/platform/pages/HostPage.tsx`,
`src/platform/pages/JoinPage.tsx`, `src/platform/index.css`,
`src/platform/lib/hostRoom.ts`, `src/platform/lib/hostSession.ts`,
`src/platform/components/lobby/PlayerList.tsx`, `src/tests/hostRoom.test.ts`,
`src/tests/hostSession.test.ts`, `src/tests/roomFlow.test.ts`,
`tests/app.e2e.spec.ts`, `tests/realtime.integration.test.ts`,
`AGENTS.md`, `README.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`,
`docs/REALTIME_AND_DB.md`, `docs/UI_UX_DESIGN.md`, `docs/GAME_DESIGNS.md`,
`docs/TESTING_AND_DEPLOYMENT.md` and `docs/IMPLEMENTATION_PLAN.md`.
No new route or hosting setting.

**Alternatives considered:** two tabs create separate identities and can
lose focus on phones; a host-only local seat bypasses server capacity. A
verified seat under the existing identity keeps one roster and one turn order.

#### C. Dedicated read-only TV or laptop dashboard

**Future proposal, several development days plus review and device testing.**
Build on the [preview](#arcade-launcher-and-dashboard-preview), independently
of host participation. A shared screen is optional. This is not the ordinary
spectator controller and never takes over as host.

- Replace the preview at `/display` and remove **Coming Soon** only with
  the working, verified room connection. Choose **Show dashboard** on a
  separate device. Enter the six-character code, complete normal anonymous human
  verification and explicitly connect. Use a separate browser session, not
  a mirrored host tab. Show joining, waiting for players, lobby code/QR and
  connected roster, public board, countdown, winner/standings and next lobby.
  Use a readable 2D presentation of the public parts of `HostView` with
  TV-safe margins. Keep 3D host-only. Keep Full screen and Disconnect
  available without covering the board. No hand, player actions, seat requests,
  start/end controls or automatic promotion. Disconnect exits only the display.
- **Data flow:** authenticated display -> proposed display admission function
  -> validate active room and capacity under the room lock -> reserve one
  of 20 spectator places, labelled **Shared display**, with a `display_only`
  flag on `yay_members` (default false for existing members). Enforce
  spectator-only and no queue entry in the database. Reject role conversion
  and seat requests; do not reuse a host or ordinary member identity for
  display admission. Permit presence on its member channel and public sync
  requests on the join channel. Deny action broadcasts on its member channel,
  private hand access and host operations, not merely the buttons. Reuse existing
  authorized room topics, validated public snapshots and version ordering;
  never subscribe to a hand or load saved participant details. No new table
  or unauthenticated feed.
- Keep the display tied to its confirmed room and session. On network loss
  mark the board stale, reconnect and sync; discard old match state before a
  rematch. Reload requires explicit reconnect. The same valid identity and
  room reuse the display slot within the 60-second grace period, even at
  capacity. Require verification for a new anonymous session, not a second
  challenge solely for reload. Each independent display uses one of the
  same 20 places; no separate display pool. Invalid/full,
  denied, expired or unavailable rooms show a reason and return path, never
  another role. A display failure must not interrupt play. Closing its tab
  uses the normal spectator grace period. Host loss still cannot be recovered.
- **Acceptance:** test admission limits and permission boundaries in the
  disposable database, public-only subscriptions and reordering in mocked
  sessions, direct routing, reconnect, TV layout and missing controls in
  browser tests. On beta, use a separate host, two players and a TV or laptop
  dashboard. Join mid-game, reconnect the display, finish, rematch and close
  the room. Once B exists, repeat with a playing phone host, a second phone
  and a TV; switch host participation in the lobby. Confirm no private cards
  even during role changes, loading, errors or replay.

**Paths proposed:** create `src/platform/lib/displaySession.ts`,
`src/tests/displaySession.test.ts` and
`supabase/migrations/20261226020000_yayplay_display.sql`;
edit `src/platform/App.tsx`, `src/platform/index.css`,
`src/platform/pages/DisplayPage.tsx`, `src/platform/lib/clientRoom.ts`,
`src/games/yuno/HostView.tsx`,
`src/tests/clientRoom.test.ts`, `src/tests/hostView.test.tsx`,
`src/tests/vercelRoutes.test.ts`, `tests/app.e2e.spec.ts`,
`tests/realtime.integration.test.ts`, `AGENTS.md`, `README.md`, `docs/PRD.md`,
`docs/ARCHITECTURE.md`, `docs/REALTIME_AND_DB.md`, `docs/UI_UX_DESIGN.md`,
`docs/GAME_DESIGNS.md`, `docs/TESTING_AND_DEPLOYMENT.md` and
`docs/IMPLEMENTATION_PLAN.md`. The existing page rewrite covers `/display`;
verify direct access before considering any hosting change.

**Alternatives considered:** mirroring a playing host could reveal cards. A
normal spectator can request a seat and lacks the big board. A restricted
display membership reuses the room limit and public snapshots without
granting player rights.

**B and C rollout, each gated separately:** a fresh reader restated B, C and
Phase 2 and flagged room compatibility, host suspension, display reload,
sign-in windows and settlement sequencing. The proposals now address those
points; this was not implementation or database approval. Obtain owner approval
for scope and paths. Review the new migration, functions, grants and policies; test locally
with synthetic data, including failures and unchanged existing clients.
Never edit applied migrations. Check migration order against actual history
before approval. Obtain separate permission for testdb migration, then beta
deployment. Verify the server contract before exposing each new UI. Keep
existing host-only and join flows compatible. If a gate fails, stop; request
approval to restore the previous beta build (the static preview for C), retain
restrictive checks and use a separately reviewed forward correction for
database changes. No live
rollout. Do not replace real CAPTCHA to run older hosted automation.

### 6. Persistent results and same-host recovery (Phase 2 target)

**Not started.** Four independently gated changes replace the earlier idea
of a single history/recovery migration. Keep private Realtime for messages
and the trusted host for rules. Use Postgres for durable state, not polling.
See the [data contract](REALTIME_AND_DB.md#phase-2-data-contract),
[screen states](UI_UX_DESIGN.md#profiles-and-results-plan) and
[verification matrix](TESTING_AND_DEPLOYMENT.md#platform-plan-acceptance).
All four use the common UI and database paths and rollout gates above.

#### R. Room standings and guests

- Remember only validated guest nickname, avatar color and avatar ID in this browser
  until cleared. Offer Forget on shared devices; storage failure warns but
  still allows manual entry. Keep the existing tab-only room session.
- At Start freeze the confirmed roster. At a normal finish the host submits
  one result per player for that match. Validate roster, room, phase,
  winner, accumulated points, DQ and placements together; identify a
  walkover separately. Save once before confirming the podium.
  Retry a lost reply by the same match ID; reject different outcomes. On
  failure show **Results not saved** or **Checking save**, not a new deal.
  Early end has no winner. No second score on rematch, reconnect or retry.
- R introduces one host-only settlement operation storing room results only.
  H extends that transaction to retire the save; P adds private copies and
  F adds publication and wins. Each migration preserves the earlier room
  contracts. No independent browser writes for the extra copies.
- Show the podium plus room wins across completed matches, including guests
  and a seated host. Same wins share rank. Keep standings for the open
  room only, including earlier players; no seat or import by nickname. A
  spectator or display may view, never earn results by watching.

**Paths:** edit `src/platform/pages/HostPage.tsx`, `src/platform/pages/JoinPage.tsx`,
`src/platform/pages/DisplayPage.tsx` when C exists, `src/platform/lib/clientRoom.ts`,
`src/platform/lib/hostSession.ts`, `src/platform/lib/hostRoom.ts`,
`src/platform/types/room.ts`, `src/tests/clientRoom.test.ts`,
`src/tests/hostSession.test.ts` and `src/tests/roomFlow.test.ts`; create
`src/platform/components/lobby/RoomStandings.tsx`, `src/platform/lib/results.ts`,
`src/tests/results.test.ts` and `supabase/migrations/20261227000000_yayplay_room_results.sql`.
**Alternatives considered:** local totals vanish on refresh; permanent guest
history would violate room-only play. Bind totals to temporary room participants.

#### H. Same-host pause and recovery

- Protect new matches only. Save the initial deal before showing cards and
  each changed game version before acknowledging, updating UI or broadcasting.
  Include clock transitions, disconnects, local host plays and pending effects;
  do not write on every 250 ms timer check. Commit the final result and remove
  the live checkpoint together. Never retry a deal, move or winner as new.
- After refresh, before creating a room, offer **Resume** or confirmed **End
  room** only to the same anonymous host in the still-active room. Others
  wait with controls disabled. Reconcile membership and hands, then resume
  saved time, not elapsed wall time: if the last save had 30 seconds and
  refresh happened with 10 left, Resume restores 30. This can give extra
  time. No outage penalties. The room lease itself never pauses.
- Missing identity, expired lease or invalid save: explain why recovery is
  unavailable. Never transfer ownership to a profile. A phone refresh alone
  follows existing reconnect rules. Test refresh during a call, final play,
  lost save reply, old host tab, paused reconnect and rematch.

**Paths:** edit `docs/GAME_DESIGNS_CARD.md`, `src/platform/pages/HostPage.tsx`,
`src/platform/pages/JoinPage.tsx`, `src/platform/lib/hostRoom.ts`,
`src/platform/lib/hostSession.ts`, `src/platform/lib/playerSession.ts`,
`src/platform/lib/protocol.ts`, `src/platform/lib/snapshots.ts`,
`src/platform/lib/clientState.ts`, `src/platform/types/room.ts`,
`src/games/yuno/authority.ts`, `src/games/yuno/logic.ts`,
`src/games/yuno/types.ts`, `src/tests/authority.test.ts`,
`src/tests/logic.test.ts`, `src/tests/hostSession.test.ts`, `src/tests/protocol.test.ts`,
`src/tests/snapshots.test.ts`, `src/tests/clientState.test.ts` and
`src/tests/roomFlow.test.ts`; with C edit `src/platform/lib/displaySession.ts`,
`src/platform/pages/DisplayPage.tsx` and `src/tests/displaySession.test.ts`.
Create `src/platform/lib/gamePersistence.ts`, `src/tests/gamePersistence.test.ts`
and `supabase/migrations/20261227010000_yayplay_recovery.sql`.
**Alternatives considered:** running clocks penalize players who cannot act;
periodic saves lose accepted moves. Save changed versions, then pause on restore.

#### P. Optional profiles and private history

- Guests always play without login. Offer Google and emailed one-time codes
  before joining, during play, on the podium and in the lobby. Use a separate
  profile session and a verified link to the existing anonymous participant;
  no seat changes, page redirect away from live play or new host identity.
  Sign-in never pauses the game. If blocked, cancelled, expired or offline,
  stay a guest, keep playing and retry before the room closes.
- Use the [separate profile window](ARCHITECTURE.md#optional-profile-boundary-planned)
  for Google during play. If blocked, offer inline email code or retry at
  the podium. Warn that switching away can suspend a phone host.
- Confirm which profile will receive results. Offer the current match
  (save on completion), the finished match or earlier own matches from the
  same still-open room. A guest import is private, never a retroactive
  publication or ranked win. A linked profile keeps its own subsequent
  results until deleted. No other players' names or hands in personal history.
- Verify two independent sessions, callback handling, no cross-account
  claims and both providers on mobile before release. Require separate
  approval of Google configuration, allowed redirects, email template,
  sender/domain, delivery limits and a no-charge mail service. Supabase's
  [default sender](https://supabase.com/docs/guides/auth/auth-smtp) is
  team-only. If no compliant sender exists, hold email codes; do not call
  profiles complete or substitute a paid service.

**Paths:** edit `README.md`, `AGENTS.md`, `src/platform/App.tsx`,
`src/platform/pages/HostPage.tsx`, `src/platform/pages/JoinPage.tsx`,
`src/platform/lib/supabase.ts`, `src/platform/lib/results.ts`,
`src/tests/results.test.ts` and `src/tests/vercelRoutes.test.ts`; create
`src/platform/pages/ProfilePage.tsx`, `src/platform/lib/profile.ts`,
`src/tests/profile.test.ts` and `supabase/migrations/20261227020000_yayplay_profiles.sql`.
**Alternatives considered:** replacing the anonymous session breaks room
authority; a remembered nickname proves nothing. Isolate profile sign-in
from play and require proof from both sessions.

#### Audit history planning

**Proposed, not built or approved for collection.** Alongside P11/P12, review
the owner's request for a private administrative history of rooms: who hosted,
how many players joined, and each match's player scores and placements. The
current room-scoped data is temporary and is deleted with the room; personal
history and public rankings do not themselves provide this audit history.

Consider whether hosts should sign in before creating a room to associate it
with an account, while players may join signed in or as guests. Compare
account-free hosting with required host sign-in, including hosting friction,
identity and audit benefits, and effects on the separate profile and room
sessions, host recovery, sign-in failure and privacy. An account identifies
the account, not necessarily a real person, and does not verify game results.
This is an open question, not an approved change to current hosting.

Before any implementation, agree which host and player identifiers may be
retained, whether the player count means unique joiners or match participants,
whether join/leave events are needed, how unfinished games are represented,
and which scores and standings to keep. Decide who may access the history,
notice or consent requirements, retention, deletion, handling of minors,
and free-tier limits. Review how these choices interact with private guest
play, profile deletion and publication opt-ins. Do not retain hands, recovery
codes, credentials or other unnecessary sensitive data.

After those decisions, choose whether existing results or a separate audit
record best meets the approved scope; specify failure behavior, trusted data
sources and access controls. Add a separately reviewed forward migration only
if needed, test authorization, duplicate events, retention and deletion, and
obtain the normal separate approvals for implementation and hosted changes.

#### F. Public matches and Hall of Fame

- Hosting defaults to private. Lock the choice at room creation. Show
  publication status before admission, including QR joins and host seats.
  For published games use only profiles linked at Start; no guests, no
  renumbering and no guest-only listing. A guest beating a profile leaves
  the profile second and the winner field blank. Keep public match records
  indefinitely, removable only by the app owner, not the room host.
- Rank by wins overall and per game, not summed points. Require both room
  publication and profile opt-in before Start. Equal wins share rank.
  Removing an own result removes its ranked win. Opting out erases ranking
  contributions; rejoining starts fresh. Neither edits public match pages.
  yUno records match points and outcome, including DQ and walkover status.
  Exclude walkovers from global rankings. Show only real eligible stats, recent
  games, match podiums and per-game leaders. No fabricated third place.
- Keep the placeholder until access, withdrawal, partial results, ties and
  retention are verified. Review indefinite publication and family use
  before release: kids mode filters gameplay, not identity or publication.
  Host-reported wins are for friendly play, not independently verified.

**Paths:** edit `src/platform/pages/HostPage.tsx`, `src/platform/pages/JoinPage.tsx`,
`src/platform/pages/ProfilePage.tsx`, `src/platform/pages/LeaderboardPage.tsx`,
`src/platform/lib/profile.ts`, `src/platform/lib/hostRoom.ts`,
`src/platform/lib/clientRoom.ts`, `src/platform/lib/results.ts`,
`src/tests/profile.test.ts`, `src/tests/results.test.ts`,
`src/tests/hostRoom.test.ts` and `src/tests/clientRoom.test.ts`; create
`supabase/migrations/20261227030000_yayplay_public_results.sql`.
**Alternatives considered:** grouping by nickname merges strangers; comparing
points mixes scoring scales. Use explicitly opted-in profiles and wins.

### 1. Scaffold, configuration and project instructions

Implemented: `package.json`, `package-lock.json`, `.gitignore`, `.env.example`,
`index.html`, `tsconfig.json`, `vite.config.ts`, `src\vite-env.d.ts`,
`src\main.tsx`, `src\platform\App.tsx`, `src\platform\index.css`,
`AGENTS.md`, `README.md` and `playwright.config.ts`. The README marks the
dependency installation command as not rerun in the latest verification.

The approved `@playwright/test` and Supabase CLI npm packages and a local
test browser are installed; do not install globally. Other dependencies include
React, Three.js, Supabase JS, Vite, Tailwind, TypeScript, Vitest and
`qrcode.react`. `qrcode.react` is ISC-licensed; TypeScript and Playwright are
Apache-2.0; the other listed packages are MIT-licensed. Pin compatible versions
in the lockfile. Only placeholder public configuration belongs in the example
environment file; no real credentials belong in source or chat.

**Alternatives considered:** use native browser navigation instead of adding a
routing package; use a local QR package instead of sending room codes to a
hosted QR service.

### 2. Room security and transport

The initial and cleanup-schedule migrations are applied to the approved test
project; neither may be edited in place. The following platform-file moves
and their initial implementations are complete:

| Previous path | Current path |
| --- | --- |
| `src\types\room.ts` | `src\platform\types\room.ts` |
| `src\lib\roomCode.ts` | `src\platform\lib\roomCode.ts` |
| `src\lib\supabase.ts` | `src\platform\lib\supabase.ts` |
| `src\lib\realtime.ts` | `src\platform\lib\realtime.ts` |

Created `src\platform\lib\hostRoom.ts`, `src\platform\lib\clientRoom.ts` and
`src\platform\lib\captcha.ts`, `src\platform\lib\protocol.ts`, plus
`src\platform\components\lobby\HumanCheck.tsx` for the shared verification
widget.

Use atomic, host-authorized and least-privilege database operations for
reservation, admission, queue transitions, lifecycle, lease and cleanup.
The SQL received database-safety review before application. Future changes
require a new reviewed migration and appropriate approval.

**Alternatives considered:** public topics with target IDs cannot protect hands;
UUID-scoped private topics and server-enforced membership provide the needed
boundary. Configuration errors are preferable to an insecure user-facing mock.

### 3. Rules, controllers and presentation

The initial `src\games\registry.ts`, game and lobby implementations and the
following moves are complete; broader gameplay verification remains.
yUno's card rules, deck and types moved out of the old `cards` grouping
into `src\games\yuno\logic.ts`, `src\games\yuno\deck.ts` and
`src\games\yuno\types.ts`.

| Previous path | Current path |
| --- | --- |
| `src\components\lobby\GamePicker.tsx` | `src\platform\components\lobby\GamePicker.tsx` |
| `src\components\lobby\PlayerList.tsx` | `src\platform\components\lobby\PlayerList.tsx` |

Created `src\games\yuno\authority.ts` for serialized, idempotent game
actions, `src\games\yuno\wire.ts` for bounded private-hand encoding,
`src\games\yuno\HostView.tsx` and
`src\games\yuno\PhoneView.tsx`;
`src\platform\components\controllers\CardHandPad.tsx`,
`src\platform\components\three\TableScene.tsx`,
`src\platform\App.tsx` for the landing page,
`src\platform\pages\HostPage.tsx` and `src\platform\pages\JoinPage.tsx`.
The shared `src\platform\components\ThemeControl.tsx` and
`src\platform\lib\theme.ts` apply device-aware Light/Dark appearance across
the app and preserve an explicit browser-local choice.
Affected imports were updated.

Keep rules independent of rendering and network delivery. Lazy-load HostView
and dispose Three.js resources when the scene unmounts.

**Alternatives considered:** one folder per game keeps its related views and
rules together without premature host/phone subfolders. Direct Three.js meets
the scene requirements without another rendering framework; a 2D fallback
keeps the game usable when WebGL is unavailable.

### 4. Tests and documentation

Expanded `src\tests\roomCode.test.ts`, `src\tests\deck.test.ts`
and `src\tests\logic.test.ts`. Created `src\tests\authority.test.ts`,
`src\tests\captcha.test.ts`, `src\tests\clientRoom.test.ts`,
`src\tests\hostRoom.test.ts`, `src\tests\protocol.test.ts`,
`src\tests\wire.test.ts`, `src\tests\realtime.test.ts`,
`tests\realtime.integration.test.ts` and `tests\app.e2e.spec.ts`. Update the
existing `docs\PRD.md`, `docs\ARCHITECTURE.md`,
`docs\GAME_DESIGNS.md`, `docs\GAME_DESIGNS_CARD.md`,
`docs\REALTIME_AND_DB.md`,
`docs\TESTING_AND_DEPLOYMENT.md` and `docs\UI_UX_DESIGN.md` to reflect agreed
behavior, implementation status and verified results. The realtime document
owns database/API contracts and retention; the testing and design documents
own setup, operations, accessibility and owner-walkthrough checklists. Keep
the README current with actual, verified commands and configuration names.

**Alternatives considered:** unit-level transport simulations keep fast tests
independent of a network; a designated disposable project is still required
for real authorization, concurrency and Realtime integration tests.

## Verification gates

1. Unit-test exact deck composition, unique IDs, opening card and shuffle;
   legal and illegal plays, ownership, all effects, two-player Reverse, no
   stacking, immediate draw, last-card call/expiry, winning effects, draw
   exhaustion, reshuffle, optional timers, disconnects and ties.
2. Test code normalization and alphabet, collision retries and stale or
   duplicate actions. Use a controllable clock for all deadlines.
3. Test room and queue transitions, full limits, names, session loss, host
   refresh, per-member presence, snapshot ordering, reconnect and explicit
   errors. Verify worst-case message sizes and free-tier rate handling.
4. In the approved disposable project, test concurrent code reservations and
   seat races; unauthorized subscriptions and publishes; spectator actions;
   attempts to access another player's hand; stale room/game topics; cleanup
   scoping; room expiry; CAPTCHA success and failure; and Realtime settings.
   Never assume policies work merely because the UI hides a control.
5. Run repeatable browser tests with independent host, player and spectator
   contexts. Check complete gameplay, touch-sized controls, keyboard behavior,
   reduced motion, TV/mobile layouts and the visible WebGL fallback. Verify
   that the join form and spectators do not load the player-hand scene, and
   that player and spectator routes do not load the host scene.
   The free project's sign-in and Realtime quotas apply to test identities
   too; do not bypass or weaken them.
6. Run the app's focused tests, integration and browser scripts, type-check and
   production build. Report the exact commands and results. Official Turnstile
   dummy keys may be used only in the named disposable test project; ensure
   they cannot be used in a production build or public release.
7. Actual phones on different networks, a public HTTPS deployment and
   production configuration are separate release gates. Browser emulation or
   passing local checks is not evidence that those gates passed.

## Hosted-project prerequisite

The originally planned before-go prerequisite is partly complete: the owner
has identified a **dedicated disposable free-tier Supabase project**.
Access, anonymous Auth, private Realtime and test-only Turnstile settings
have been checked in that project. Never ask for secrets in chat.
Further hosted changes require approval limited to that project.
The owner requested a separate test project, distinct from any future live
project. Approval to test the named project does not authorize changes to a
live project.

On 2026-12-25 the Supabase dashboard showed an existing Free organization.
[Supabase billing guidance](https://supabase.com/docs/guides/platform/billing-on-supabase)
says two active free projects are allowed across organizations where the user
is an owner or administrator; paused projects do not count. Usage quotas are
organization-wide, so a separate Free organization can isolate its usage
from other apps, but does not add project slots. Supabase can restrict services
after sustained free-quota overuse; free availability is not guaranteed.
The owner must choose the organization and approve creation before any project
or organization is created. Do not pause, restore or change other projects.
The owner approved creating `yayplay-testdb` in the existing Free
organization, in Mumbai. It was created on 2026-12-25; the dashboard reported
it healthy with project reference `bvfowszswkvmiglwplrg`, on the Free plan,
with no migrations or GitHub repository connected. The creation form enabled
automatic row-level security for new tables without automatic table API
grants. The owner entered the database password privately; never capture it
in chat or source. The owner approved reviewed setup and testing in this
test project only. This is not permission to deploy or touch other projects.
The reviewed migration is applied to the test project; future SQL changes
must use a new migration.

If the project, access, required provider features or verification tools are
unavailable, stop at the relevant gate and explain what remains unverified.
Do not connect to production, change other projects, delete unrelated data,
deploy publicly or silently weaken the checks.
