# YayPlay - project rules

## Product and documents

YayPlay is a free-tier hobby party-game platform. Any supported phone, tablet,
laptop or TV can host. The `beta` branch (`20d5f8f`) is deployed to
`beta-yayplay` with P01A yUno rules, P02–P08 shared platform, UI/UX v2
**3D Tactile Tabletop Realism** (Walnut Dark + Sunlit Light, rear-view
arcade-at-home hero, PBR Three.js + CSS-3D fallback, 49 flat tintable SVG
avatars, 6 category defaults, 5 promoted 3D game-art photos, 2-col Host Lobby,
and `100dvh` phone drawers), and P10–P14 (isolated `/profile` auth, personal
match history, live Hall of Fame `/leaderboard`, host publish toggle, India
DPDP 18+ consent/erasure, English/Hindi `/privacy` notice, and
`docs/P13_RELEASE_CHECKLIST.md`). Migrations `v1`–`v8` are applied to the
approved disposable `yayplay-testdb` project. Local/isolated UAT plus a local
Docker Supabase 17.12 verification sweep on `docs/sync-beta-v8-status`
(`2026-12-29`) fixed 14 bugs across yUno and shared platform (including
`PhoneView` `Wild Wild` label, `playerSession` `retry()` immediate UI clear,
and `hostSession` parallel `publish()` broadcasts), verified live
`/leaderboard`, `/profile` Email OTP/save/reload/DPDP erasure via Mailpit, and
`pg_cron` cleanup, and passed `173/173` unit tests, `10/10` migration-target,
`3/3` release-path, `npm run build`, and `53/53` Playwright E2E tests. Live
beta `/profile` smoke testing (Google OAuth + Brevo OTP), Grievance Officer
email, real-device acceptance, and `main`/live production promotion remain
open. Read the relevant documents:

- [Implementation plan](docs/IMPLEMENTATION_PLAN.md): decisions, status and
  pending verification; update it when planning the next build.
- [Product requirements](docs/PRD.md): journeys and functional requirements.
- [Architecture](docs/ARCHITECTURE.md): services and platform boundaries.
- [Realtime and database](docs/REALTIME_AND_DB.md): authorization, privacy,
  retention and operations.
- [Game catalogue and designs](docs/GAME_DESIGNS.md): canonical index and
  shared rules; use its category links for detailed gameplay and screens.
- [UI design](docs/UI_UX_DESIGN.md): presentation and accessibility.
- [Testing and deployment](docs/TESTING_AND_DEPLOYMENT.md): test commands,
  current verification and release gates.

## Structure and boundaries

- `src/platform/` contains shared platform code; each implemented game owns
  its folder under `src/games/`.
- The host browser owns game state regardless of device type. Other clients
  receive public state and only their own authorized private hand; they do not
  render the host's 3D scene. The local v2 platform can bind a host player seat
  to the host identity; the applied v2/v3 schema and a hosted yUno round have
  been verified on the disposable beta. Physical-device coverage remains open.
- Applied Supabase migrations are immutable; use a new reviewed migration.
- Use only free services or no-charge free tiers. The dedicated
  `yayplay-testdb` project is the default backend for local development and
  the beta app; use it for preview, demo and test sessions only, not production
  data. The beta website is password-gated and its testdb CAPTCHA is disabled
  for the approved closed-test flow. Keep CAPTCHA on future main/live projects.

## Verified commands

- `npm test` - unit and mocked room tests.
- `npm run test:migration-target` - hosted migration target safeguards.
- `npm run test:release-path` - release pull-request path rules.
- `npm run build` - TypeScript check and production build.
- `$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e` - isolated browser
  tests in PowerShell; see the testing guide for prerequisites.

Passing local tests is not proof of a public deployment, cross-network device
support, or complete hosted authorization. Record actual results and update the
owning documents when behavior or verification changes.

## Commit and release workflow

- Work on a feature branch and promote through a pull request to `beta`, then a
  separate pull request from `beta` to `main`. Do not commit or push directly
  to `beta` or `main`.
- Propose dependency-safe commits and their messages for owner confirmation
  before committing. Each commit must build and pass the relevant tests.
- Use `type (scope): summary` for commit subjects, with a lowercase type,
  scope and imperative summary of at most 72 characters. Add a blank line and
  2-6 concise imperative bullets describing the change.
- Obtain explicit approval before each commit, push, pull request, merge,
  hosted database change or deployment; approval for beta is not approval for
  production.
- Follow the checks, deployment verification and recovery guidance in
  [testing and deployment](docs/TESTING_AND_DEPLOYMENT.md#commit-and-release-workflow).
  Stop and report failures or missing required checks; do not weaken safeguards.
