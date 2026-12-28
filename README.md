# YayPlay

YayPlay is a free-tier hobby party-game platform. A supported phone, tablet,
laptop or TV can host a room. The local build supports an optional `/display`
dashboard and Host & Play private controls. The v2 platform and v3 recovery
migrations are applied to the approved disposable test database, but the
current frontend is deployed with them on beta and its hosted host/player
round has been verified. Yuno's UNO-based rounds, challenge reveal and seat recovery are
deployed to the password-protected beta. A local v4 avatar build adds 54
owner-supplied icons, a TV-first shared board and room-wide avatar membership;
its v4 migration is applied to the approved disposable beta/testdb. See the
[implementation plan](docs/IMPLEMENTATION_PLAN.md) for verified work and
remaining release checks, the [product requirements](docs/PRD.md) for the
platform behavior, and [game designs](docs/GAME_DESIGNS.md) for the category
catalogue and rules.

The footer and GitHub repository may show an optional owner support link. It is
not required for hosting, joining or playing, and YayPlay remains free-to-play.
The app follows the device's light or dark appearance until the player chooses
one; the explicit choice stays in that browser.

## Run locally

Install the project's Node.js dependencies with `npm ci` (not rerun during the
latest verification). Put the approved test project's public Supabase URL and
public key in `.env.testdb.local`, plus `VITE_BETA_ACCESS_ENABLED=true` for
the current no-CAPTCHA testdb flow. Use the variable names shown in
`.env.example`. The test file is ignored by Git. The default
development command uses testdb mode and rejects a missing or non-test project
URL before serving the app.

Closed beta deployments use Vercel Routing Middleware before the static app
loads. Set `YAYPLAY_BETA_ACCESS_REQUIRED=true` and
`YAYPLAY_BETA_PASSWORD` in the Vercel server-only environment. Set the public
build variable `VITE_BETA_ACCESS_ENABLED=true` only when the matching
disposable Supabase project's CAPTCHA is disabled. Never put the password in a
`VITE_` variable. Future main/live deployments omit beta access settings and
keep CAPTCHA.

```powershell
npm run dev
```

Open the address printed by Vite. A phone cannot reach the computer's
`localhost` through its own `localhost`; testing over the internet requires
an approved HTTPS deployment or tunnel. `npm run dev:testdb` remains an
explicit alias for the same testdb mode. The beta app URL also uses testdb;
the separate main/live deployment remains unconfigured. Do not use testdb for
production data. Keep any future live settings separate, for example in
`.env.production.local`, and use a production-safe CAPTCHA. Vite also loads
common `.env` and `.env.local` files, and existing process variables take
precedence, so avoid putting live values in those common locations.

## Verify

```powershell
npm test
npm run build
$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e
```

See [testing and deployment](docs/TESTING_AND_DEPLOYMENT.md) for browser
prerequisites, test-file settings, guarded real-service tests and outstanding
checks. Vercel password routing is configured and verified on beta.

## Support

Supporting YayPlay is optional: [Buy me a coffee](https://buymeacoffee.com/abhishek.patel).

## Safety and cost

Only free services or no-charge free tiers are approved. Do not enable paid
upgrades or billable overages. The approved closed beta is password-gated and
uses password-only anonymous sign-in against disposable testdb. Main/live is
separate and must keep a real CAPTCHA. Never reuse testdb settings there. Keep secrets
out of source and obtain approval before changing hosted settings or deploying.
