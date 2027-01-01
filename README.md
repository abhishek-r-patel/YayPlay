# YayPlay

YayPlay is a free, device-independent web party-game platform. A supported phone, tablet, laptop or TV can host. Guests can join without a permanent account, while an optional profile can keep private history and opt into public Hall of Fame rows.

The app uses a trusted host browser for game rules and state, separate phone controllers, public room state and authorized private hands. It is designed for hobby groups, Wi-Fi or mobile data and remote friends. It is not sold as a commercial service.

## Current status

- Beta 7ccb106 (PR #30: review fixes, saved results and more quiz questions) is deployed to `beta-yayplay`.
- The code registry has 26 playable games and no Coming Soon games. Sneak Peek, Bomb Defuse, Mini-Golf Showdown, Bumper Blobs, Doodle Dash and Shape & Guess, the newest six, are built locally and not yet on beta; see the [implementation plan](docs/IMPLEMENTATION_PLAN.md#open-work-and-next-steps).
- The family-night UI/UX fixes, longer room and seat retention and return without a code are also local only. The [UI preview](docs/proposals/uiux-v3/index.html) shows the current TV and phone screens.
- v1-v15 are applied to the approved disposable `yayplay-testdb` project. Saved results have not yet been tried on the live beta site.
- `main`, live production and public acceptance are open.

## Quick start

Requirements: Node.js, npm and access to the approved disposable Supabase test project. Never use testdb configuration for production.

```powershell
npm ci
npm run dev
```

Create `.env.testdb.local` from `.env.example` and use the approved testdb public URL and anon key. The default `npm run dev` command and `npm run dev:testdb` alias use testdb mode.

Open the URL printed by Vite. A phone must use a network or HTTPS URL, not the phone's own `localhost`. The documented beta password and testdb CAPTCHA settings are only for the closed beta. Future live deployments need a separate Supabase project, real CAPTCHA and no beta password/no-CAPTCHA mode.

Useful commands:

```powershell
npm test
npm run build
npm run test:migration-target
npm run test:release-path
$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e
```

The verify guide lists browser prerequisites, local hosted tests and release gates.

## How to use YayPlay

1. Open `/host` to create a room or choose to include the host player in the game.
2. Share the six-character code or join URL. `/join/<CODE>` pre-fills the join form.
3. Choose a name and avatar, then play or just watch. The lobby shows connection and start eligibility.
4. The host starts and controls the match. Players use their own phone controller, while a TV or laptop can show `/display`.
5. Optional profiles in `/profile` can save match history and opt into `/leaderboard` public rows.

The local same-device return build remembers your seat after closing a tab. Reopen the room link to return automatically, or use **Back to room** on home or `/join`. **Not you?** forgets the saved player without removing their old seat. A reopened `/host` asks **Go back to room**; refreshing still restores automatically. Host, player and TV sign-ins stay separate, with one active tab per role and **Use this tab instead** to switch. Device details expire after 24 hours without use; blocked storage may remember only the current tab.

The full local return build adds **I was already playing** for another phone: pick your name and ask the host to let you back in. Approval keeps your cards, score and linked profile; the old phone cannot join twice. Requests last three minutes, not rooms or seats. Host approval works on the host page or its private player tab, never the TV board. This behavior and removal of the old recovery UI are behind `VITE_CODELESS_RETURN_ENABLED=true`, **off by default**. Do not enable a deployed build before the database and real-device gates in the [implementation plan](docs/IMPLEMENTATION_PLAN.md#get-back-in-without-a-code) are met. Legacy behavior stays available while off; final database cleanup is a separately guarded draft, not an automatic migration. Nothing here has been deployed.

The footer can link to an optional owner support page. Supporting the project is optional. Hosting, joining and playing remain free.

## Document map

Read in this order:

1. [PRD.md](docs/PRD.md) for the product, users, journeys and requirements.
2. [GAME_DESIGNS.md](docs/GAME_DESIGNS.md) for the canonical game catalogue and game rules.
3. [UI_UX_DESIGN.md](docs/UI_UX_DESIGN.md) for visual, interaction and accessibility direction.
4. [ARCHITECTURE.md](docs/ARCHITECTURE.md) for routes, runtime boundaries and system components.
5. [REALTIME_AND_DB.md](docs/REALTIME_AND_DB.md) for authorization, data, profiles and Realtime behavior.
6. [TESTING_AND_DEPLOYMENT.md](docs/TESTING_AND_DEPLOYMENT.md) for verification and release gates.
7. [IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) for delivery decisions and open work.

Project-wide contributor rules are in [AGENTS.md](AGENTS.md).

## Safety and costs

Use only free services or no-charge tiers. Do not enable paid plans or billable overages. Keep Supabase service-role keys and beta passwords out of source and public `VITE_` variables. Obtain approval before hosted database changes or deployments.