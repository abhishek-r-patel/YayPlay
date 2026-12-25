# YayPlay - project rules

## Product and documents

YayPlay is a free-tier hobby party-game platform: a TV hosts the game and
phones join as players or spectators. Read the relevant documents before work:

- [Implementation plan](docs/implementation_plan.md): decisions, status and
  pending verification; update it when planning the next build.
- [Product requirements](docs/PRD.md): journeys and functional requirements.
- [Architecture](docs/ARCHITECTURE.md): services and platform boundaries.
- [Realtime and database](docs/REALTIME_AND_DB.md): authorization, privacy,
  retention and operations.
- [Color Clash rules](docs/GAME_DESIGN_COLOR_CLASH.md): game behavior.
- [UI design](docs/UI_UX_DESIGN.md): presentation and accessibility.
- [Testing and deployment](docs/TESTING_AND_DEPLOYMENT.md): test commands,
  current verification and release gates.

## Structure and boundaries

- `src/platform/` contains shared platform code; each implemented game owns
  its folder under `src/games/`.
- The host browser owns game state. Phones do not render the host's 3D scene;
  public state and each player's private hand use separate authorized channels.
- Applied Supabase migrations are immutable; use a new reviewed migration.
- Use only free services or no-charge free tiers. The dedicated
  `yayplay-testdb` project is for approved tests only; its always-passing test
  CAPTCHA is not suitable for public release.

## Verified commands

- `npm test` - unit and mocked room tests.
- `npm run build` - TypeScript check and production build.
- `$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e` - isolated browser
  tests in PowerShell; see the testing guide for prerequisites.

Passing local tests is not proof of a public deployment, cross-network device
support, or complete hosted authorization. Record actual results and update the
owning documents when behavior or verification changes.
