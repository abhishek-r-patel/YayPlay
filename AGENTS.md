# YayPlay - project rules

## Product and documents

YayPlay is a free-tier hobby party-game platform. Any supported phone, tablet,
laptop or TV can host. The local P02-P08 build includes a display-only dashboard
and Host & Play private controls. The v2 platform and v3 recovery migrations
are applied to the approved disposable test database, but the current frontend
is deployed with them on beta and current-frontend hosted authorization is not
fully verified. P01A yUno rules, private challenge controls and player recovery
are deployed to the disposable beta. A local v4 avatar migration and 49-icon
TV/player experience are built but not applied or deployed. The UI/UX v2
**3D Tactile Tabletop Realism** design (Walnut Dark + Sunlit Light, arcade-at-home
rear-view hero, upgraded PBR Three.js + physical CSS-3D fallback, and anti-AI-slop
rules) is approved in docs (`docs/proposals/uiux-v2/`) and awaiting build
approval. Read the relevant documents:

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
