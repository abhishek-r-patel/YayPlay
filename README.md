# YayPlay

YayPlay is a free-tier hobby party-game platform. A supported phone, tablet,
laptop or TV can host a room. The local build supports an optional `/display`
dashboard and Host & Play private controls. The v2 platform and v3 recovery
migrations are applied to the approved disposable test database, but the
current frontend is not deployed with them and hosted authorization remains
unverified. Yuno's UNO-based rounds, challenge reveal and seat recovery are
implemented locally and await beta deployment and hosted verification. See the
[implementation plan](docs/IMPLEMENTATION_PLAN.md) for verified work and
remaining release checks, the [product requirements](docs/PRD.md) for the
platform behavior, and [game designs](docs/GAME_DESIGNS.md) for the category
catalogue and rules.

## Run locally

Install the project's Node.js dependencies with `npm ci` (not rerun during the
latest verification). Put the approved test project's public Supabase URL,
public key and Turnstile site key in `.env.testdb.local`, using the variable
names shown in `.env.example`. The test file is ignored by Git. The default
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
checks. Vercel routing is configured locally but has not been verified on a
deployment.

## Safety and cost

Only free services or no-charge free tiers are approved. Do not enable paid
upgrades or billable overages. The approved beta hostname uses a real CAPTCHA
widget; never use test-only CAPTCHA settings in a public release. Keep secrets
out of source and obtain approval before changing hosted settings or deploying.
