# Testing and deployment

**Status:** The build is in progress. The latest local unit run passed 62 tests,
including ten-player setup and turn advance;
the production build and 17 isolated Chromium tests passed. Mocked room
flows cover two phones, a spectator, a draw with a lost confirmation, and a
last-card call, winner and lobby return using shortened test hands;
synthetic PostgreSQL checks include concurrent last-seat admission and code
reservation, but are not actual
Supabase Realtime tests. In the approved disposable project the migration and
test-only Auth and Realtime settings are applied; a guarded integration run
passed after an initial private-channel failure, including isolation of a new
game from an old still-connected channel. A hosted browser run with a
host, two phones and a spectator passed a draw, phone refresh, last-card call,
winner and return to the lobby after two test-harness corrections. A later
hosted run after shared UI changes also completed and recovered from one
stale-action rejection. A dismiss control was subsequently added for phone
errors and passed its focused browser test; the full hosted game has not been
rerun with that control. The last capacity check found 29 recent tracked test
identities; that is only a proxy, not the provider's exact usage. Wait and
recheck the 30-per-hour sign-in limit before another four-identity hosted run.
Cleanup
schedules are installed in the test project and the first hourly run succeeded;
the daily job's first run,
broader real-service testing and deployment remain unfinished. Use
synthetic names and the dedicated disposable project.

## Local verification

- `npm test` runs local unit and mocked room tests. `npm run build` runs
  TypeScript checking and builds the app.
- Run `$env:PLAYWRIGHT_BROWSERS_PATH = '0'; npm run test:e2e` in PowerShell
  to use the locally installed Chromium. These isolated tests deliberately use
  placeholder service configuration; they do not prove internet multiplayer.
- `npm run test:integration` targets only the approved disposable project and
  fails explicitly without its test settings. Set the following environment
  variable names outside source and chat: `YAYPLAY_TEST_SUPABASE_URL`,
  `YAYPLAY_TEST_SUPABASE_ANON_KEY`, `YAYPLAY_TEST_TURNSTILE_TOKEN` and
  `YAYPLAY_DISPOSABLE_CONFIRMED`. The confirmation must match the test
  project's hostname. Alternatively, the Windows command
  `npm run test:integration:testdb` reads `.env.testdb.local` with Node's
  `--env-file`; the shared `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
  can replace the corresponding `YAYPLAY_TEST_` variables. The test CAPTCHA
  response token and explicit confirmation are still required. Never use a
  real-project CAPTCHA secret.
- To run the separate hosted browser test, set `YAYPLAY_HOSTED_E2E=1`,
  `YAYPLAY_DISPOSABLE_CONFIRMED`, `YAYPLAY_TEST_SUPABASE_URL`,
  `YAYPLAY_TEST_SUPABASE_ANON_KEY` and
  `YAYPLAY_TEST_TURNSTILE_SITE_KEY` for the approved test project, then run
  `npm run test:e2e`. Only the documented always-passing test site key is
  accepted in this mode. Alternatively, use
  `npm run test:e2e:testdb` to read `.env.testdb.local` and select hosted mode;
  it accepts the three `VITE_` settings described below plus the explicit
  confirmation. Keep values out of chat and source control.
- After approved service setup, run the real integration tests and open one
  host, at least two independent browser contexts as players, and a
  separate spectator. Sessions use per-tab storage; confirm distinct anonymous
  identities rather than assuming tabs prove identity separation.
- Join by manual formatted/lowercase code and by QR. Confirm invalid
  characters are stripped, incomplete codes are rejected, and expired, full
  and collision cases are visible. Race room creations for atomic uniqueness.
- For the in-app scanner, check camera permission and denial, invalid or
  different-origin QR codes, cancellation and camera release. Use the same
  HTTPS app address on the TV and phone. Confirm that deployment headers allow
  camera access; a real-device scan has not yet been verified.
- Test phones on the same Wi-Fi and separately over mobile data against a
  reachable HTTPS deployment or approved tunnel. `localhost` on a phone is the
  phone, not the host computer. Do not expose a local server without approval.
- Simulate remote 4G/5G with browser network throttling, variable latency,
  offline/online transitions and delayed/duplicated/out-of-order messages.
  Check pending feedback, snapshots, retries and no duplicate actions. Measure
  actual latency on devices; no numeric latency target has been approved.
- Disconnect/reconnect each role; refresh a phone with its session intact and
  with it lost. Refresh/close the host and verify a clear unrecoverable state.
  Test the five-minute lease, 30-second heartbeat, 60-second seat grace, FIFO
  queue, code reuse and old-room/game topic rejection.
- Confirm each player can receive only their own hand, cannot subscribe to
  another hand or publish as host/another player, and a spectator cannot act.
  Attempt unauthorized subscriptions, forged IDs and stale memberships,
  including a connection left open through revocation. Verify private-channel
  configuration, actual policy behavior and failure handling, not UI hiding.
- Verify 2- and 10-player games, the 20-spectator limit, optional turn timers,
  last-card window, final action cards, reshuffle, empty deck, duplicate taps
  and a complete winner display. Check the visible 2D fallback when WebGL fails.

## Focused unit tests

- `roomCode.ts`: exact alphabet and length, invalid-character stripping,
  random generation and collision retry; atomic uniqueness also needs a
  concurrent database integration test, not a unit-test mock.
- `deck.ts`: exact 108-card composition and unique IDs, shuffle preservation,
  deal and number-only opening discard, reshuffle preserving top discard, and
  malformed-card validation. Do not assert a particular random order.
- `logic.ts`: legal/illegal plays and ownership, draw ends turn, all action cards,
  two-player Reverse, Wild choice and +4 without challenge or stacking,
  last-card deadline/penalty, winning effects, partial draws, optional and
  disconnect timeouts, version races and duplicate action IDs.
- Integration tests cover authorized channel directions, server-controlled
  identity/membership, snapshot ordering/resync and reconnect after loss.

## Environment and Supabase setup

The existing root `.env.example` currently names these public values, with
placeholders only:

```dotenv
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
VITE_TURNSTILE_SITE_KEY=your-turnstile-site-key
```

`VITE_` values are shipped to browsers. The anon/publishable key is not a
service-role secret. The Turnstile site key is also public; its secret stays in
Supabase Auth, never in a `VITE_` variable. The CAPTCHA component is wired into
host and join identity setup and has been exercised with the provider's
test-only key.
Keep real credentials outside source control and chat.

For the owner's local test file, use `.env.testdb.local` for the three public
`VITE_` settings above. Also set `YAYPLAY_DISPOSABLE_CONFIRMED` to the approved
test project's hostname for hosted tests, and set
`YAYPLAY_TEST_TURNSTILE_TOKEN` to the provider's documented test response
token for the integration test. The browser test requires the provider's
always-passing test site key and does not need that response token. Do not put
the Supabase access token, service-role key, CAPTCHA secret or other secrets in
any `VITE_` variable. The Supabase CLI access token and certificate setting can
remain in the user's environment; they are not needed to run the app.

Run `npm run dev:testdb` for the local test app. Vite loads `.env.testdb.local`
for that mode, but it also reads common `.env` and `.env.local` files and
gives existing process variables priority. Keep live settings in a separate
file such as `.env.production.local`, not in a common file. Test mode
explicitly rejects a URL other than the approved disposable project. Node's
`--env-file` likewise leaves existing process variables in control; the
`YAYPLAY_TEST_` names take precedence over their `VITE_` equivalents in tests.
The existing URL, confirmation and CAPTCHA checks still prevent hosted tests
from targeting another project. Do not deploy the test CAPTCHA configuration.

The owner created a dedicated disposable free-tier project, `yayplay-testdb`,
and approved reviewed setup and tests in that project only. Access, anonymous
Auth, private Realtime and free Turnstile test settings have been configured
for this project; comprehensive verification remains incomplete. The test
CAPTCHA always passes and must never be used for a public release. Further
hosted schema or setting changes require owner approval limited to that
project. Further verify
reservation uniqueness, membership, expiry, scoped cleanup and policies in
that project, not by inspecting the UI.

CLI access works. The owner approved and the assistant applied the initial
migration and enabled anonymous sign-in, test CAPTCHA, private-only
Realtime and presence. Read-back confirmed these settings. The owner approved
installation of `pg_cron` and a temporary restricted-role smoke test, which
passed; the temporary role and job were removed. The extension and test job
history remain. An owner-approved synthetic cleanup test selected only its
test identity and rolled back successfully; no account was permanently
deleted by that rollback test. The owner then approved and the assistant
installed two scoped `pg_cron` jobs and a private job-ID registry. Simulated
local tests and hosted rollback tests passed; read-back confirmed the jobs.
The first hourly run succeeded; the daily history job's first scheduled run and
ongoing monitoring remain to be verified. Organization
plan lookup was denied; the owner confirmed that the organization is on the
Free plan. See [Supabase Cron](https://supabase.com/docs/guides/cron) and
[retention operations](REALTIME_AND_DB.md#retention-and-operations).

For every development, testing and hosting service, check the current free
plan, limits and overage behavior before use. Do not assume the account cannot
incur charges merely because it has a free allowance. If testing cannot be
kept free, stop and ask; do not enable a paid plan, paid add-on, billable
overage or automatic upgrade.

For automated CAPTCHA tests, use the provider's documented test keys only in
the identified disposable project; never use them in a public release. The
project's free-tier limits apply to test identities and Realtime traffic too.
Do not weaken security settings or upgrade a plan to make tests pass.

## Owner walkthrough and accessibility

Record device, browser, date and result separately from automated test results
and owner acceptance. None of the following has been performed:

- [ ] Host on a TV or landscape laptop; read the code, scan the QR and view the
      table and 2D fallback from normal viewing distance.
- [ ] Join from an Android phone with TalkBack and an iPhone with VoiceOver;
      check labels, focus, turn announcements, Wild modal and color names.
- [ ] Play and draw, call last card, try the optional timer, view the winner
      and end a game early. Check touch targets, zoom, contrast and reduced motion.
- [ ] Join as spectator, request and withdraw a seat, test a full room and
      verify another player's hand is not visible.
- [ ] Disconnect and reconnect a phone; refresh the host and confirm that the
      lost game is explained. Repeat from different networks when an approved
      reachable HTTPS deployment is available.

## Operations and troubleshooting

- Check the provider's free-tier usage and project availability before
  diagnosing a room failure. A paused project, quota or expired room needs a
  clear message; do not silently upgrade or report a successful action.
- Inspect lease-renewal, authorization and scheduled-cleanup outcomes without
  recording names, hands, tokens or secrets. An authorization failure blocks
  release until investigated; never enable public channels as a workaround.
- Review retention and scoped cleanup as described in
  [REALTIME_AND_DB.md](REALTIME_AND_DB.md#retention-and-operations). If cleanup
  cannot safely identify owned anonymous users, stop rather than deleting
  uncertain accounts. Obtain separate approval for hosted changes or recovery.

## Deploy after implementation

This is a future release checklist, not permission to deploy. The current phase
ends after local and approved disposable-project testing.

1. Run the project's documented checks, type-check, tests and production build
   once defined. Resolve failures; do not weaken checks to ship.
2. Provision and verify the Supabase project and server-side functions/policies.
   Do not deploy migrations or change hosted settings without owner approval.
3. Configure the implemented public Vite variables in the hosting dashboard,
   choose the Vite build command and `dist` output directory, and deploy over
   HTTPS only after separate owner approval.
4. **Vercel:** the local `vercel.json` defines SPA rewrites while excluding
   missing asset paths. Local tests check the rewrite patterns; Vercel has not
   yet verified or served them. After approved deployment, test real assets,
   missing assets and direct routes on Vercel. **Cloudflare Pages:** use its
   SPA fallback; verify that project routing and any custom `_redirects` do
   not override it.
5. On the deployed URL, directly open and refresh `/host`, `/join`, and
   `/join/<CODE>`; test QR origin, remote join, authorization, reconnect and
   a complete game on separate real devices. Local passing checks are not
   evidence that deployment works.

References: [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite),
[Cloudflare Pages serving pages](https://developers.cloudflare.com/pages/configuration/serving-pages/),
[Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous).
