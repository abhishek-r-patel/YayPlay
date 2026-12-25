# YayPlay

YayPlay is a free-tier hobby party-game platform: a TV or laptop hosts Color
Clash while phones join with a room code. The build is in progress; see the
[implementation plan](docs/implementation_plan.md) for verified work and
remaining release checks.

## Run locally

Install the project's Node.js dependencies with `npm ci` (not rerun during the
latest verification). Put the approved test project's public Supabase URL,
public key and Turnstile site key in `.env.testdb.local`, using the variable
names shown in `.env.example`. The test file is ignored by Git. Without
configuration the app shows a setup message instead of creating rooms.

```powershell
npm run dev:testdb
```

Open the address printed by Vite. A phone cannot reach the computer's
`localhost` through its own `localhost`; testing over the internet requires
an approved HTTPS deployment or tunnel.
Keep live settings separate, for example in `.env.production.local`; they
must use a production-safe CAPTCHA. Vite also loads common `.env` and
`.env.local` files, and existing process variables take precedence, so avoid
putting live values in those common locations. Test mode refuses a Supabase
URL other than the approved test project.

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
upgrades or billable overages. The dedicated test project's CAPTCHA always
passes and must never be used for a public release. Keep secrets out of source
and obtain approval before changing hosted settings or deploying.
