# P13 Real-Device Acceptance & Release Checklist

P13 is the final technical and device gate before open public launch. Local unit, build and isolated browser checks are prerequisites, not substitutes for this checklist.

Run this checklist only against an owner-approved beta/testdb revision or a separately approved live revision. Record the URL/commit, date, device/browser, network and observed result. Do not mark a row passed because UI code exists or a mock test passed.

Detailed commands and release rules: [TESTING_AND_DEPLOYMENT.md](TESTING_AND_DEPLOYMENT.md). P14 legal requirements: [P14_LEGAL_NOTES.md](P14_LEGAL_NOTES.md).

## 1. Device and network matrix

- [ ] Host on iPhone/Safari or supported iOS browser creates a room and keeps the tab active.
- [ ] Host on Android/Chrome or another supported phone creates a room.
- [ ] Host on laptop creates and closes a room.
- [ ] TV or laptop `/display` connects by its pairing QR and remains readable from normal viewing distance.
- [ ] Each family TV (Hisense VIDAA, Fire TV, Android/Google TV) either runs YayPlay or shows the "browser is too old" message, never a blank page.
- [ ] On each TV a 3D board is smooth or changes to 2D by itself, the 3D/2D button works with the remote, and no edge of the screen is cropped.
- [ ] With the TV remote only: pair the TV, or host a room, choose a game, start it and press Play again.
- [ ] One guest joins over the host Wi-Fi or LAN.
- [ ] One guest joins over mobile data or a separate network.
- [ ] QR join and manual six-character code both work.
- [ ] Someone who is just watching joins remotely, sees public state and receives no private hand.
- [ ] Theme, text zoom and 320px/phone layouts remain usable.
- [ ] On an iPhone and an Android phone, a game fits the screen upright and on its side with the browser's own bars showing, and typing games stay usable with the keyboard open.
- [ ] Sounds play on the TV and phones after the first tap, Android phones vibrate on a turn, and the sound button stops both.

## 2. Room, lobby and gameplay

- [ ] Lobby admission, queue order and kept seats behave as documented.
- [ ] Disconnected lobby players do not block start.
- [ ] Start rules match each game registry minimum. Memory Match starts solo.
- [ ] The host player/private tab is opened only through the host page and its `#k=` secret fragment.
- [ ] Opening the host-player URL without `#k=` shows “Open this from the host page” and no private card state.
- [ ] yUno opening, Skip, Reverse, Draw Two, Wild, Wild Draw Four and last-card behavior resolve cleanly.
- [ ] yUno challenge accept/correct/incorrect and disconnected draw-choice timeout behavior are exercised.
- [ ] Memory Match labels cards accessibly and reports solved pair count on solo finish.
- [ ] Word Rush waits for all connected finishes or timer end.
- [ ] Fib Finder choice IDs do not expose the true answer.
- [ ] Make 21 skips a player with no chips.
- [ ] Bomb Defuse: phones show the same countdown as the TV, holding and releasing the button on a digit works over mobile data, and manual pages move when a holder disconnects.
- [ ] Bomb Defuse saves "Team won" or "Team lost" to each linked profile and adds nothing to the Hall of Fame.
- [ ] Mini-Golf: drag and button aiming work on a small phone, the ball rolls on the TV and phones at the same time, and a finished match saves to history.
- [ ] Bumper Blobs: with 4 or more phones, aims stay hidden until launch, the launch plays smoothly on the TV and phones, a ghost can nudge, and a finished match saves to history.
- [ ] Doodle Dash: lines drawn with a finger appear on the TV and other phones within about a second, the word stays hidden from guessers, a near miss is shown only to that player, a refresh mid-turn keeps the drawing, and a finished match saves to history.
- [ ] Shape & Guess: the artist can build comfortably on a small phone, the sculpture appears on the TV and other phones within about a second, the word stays hidden from guessers, a refresh mid-turn keeps the sculpture, and a finished match saves to history.
- [ ] Pass the Poison ranks later-eliminated players higher.
- [ ] Away players: disconnect a player on their turn in Bluff/Cheat, Pass the Poison and timer-off Ludo; the game moves on after 60 seconds, and **Skip** moves it at once.
- [ ] Battleships: fleets can be placed comfortably on a small phone, and unplaced fleets are filled after 60 seconds.
- [ ] Word Rush and Category Crunch: the host can accept unlisted words and score the round, and phones only watch.
- [ ] Hall of Fame tied ranks share rank and display-pairing failures show an error.

## 3. Settlement and history

- [ ] Settlement happens once for a normal finish and does not duplicate personal/public rows.
- [ ] Draw match settlement writes a result without a winner.
- [ ] Solo Memory Match settlement writes personal history without a public rank.
- [ ] Disqualified seats do not write personal history.
- [ ] Walkover and guest-only matches do not publish.
- [ ] Non-yUno settlement failure shows result pending and Retry; Retry cannot duplicate history.
- [ ] Host publish is sent with settlement and matches the host checkbox choice.
- [ ] The host checkbox starts checked in the client while the database publish default remains false.
- [ ] Profile Hall of Fame opt-in is separate from host publish.

## 4. Profile linking

- [ ] A valid player or host seat can request a profile-link token in the lobby/game.
- [ ] The token expires after five minutes and cannot be reused successfully.
- [ ] Google or email sign-in stays separate from the anonymous room/session.
- [ ] The signed-in profile confirms only the requesting seat in the active room.
- [ ] Linking does not change the active seat or create a retroactive claim for old matches.
- [ ] Expired, conflicting or already-used tokens fail visibly.
- [ ] Sign-out unlinks all room memberships and fails visibly if unlinking is incomplete.

## 5. Personal history and Hall of Fame

- [ ] Linked, eligible seats receive personal history after settlement.
- [ ] Personal history is visible only to the confirmed profile.
- [ ] The player can opt out and already-published public rows disappear.
- [ ] Profile erasure removes personal/public data and cannot be re-added by concurrent settlement.
- [ ] Hall of Fame shows at least the latest public rows and handles empty/loading/error states.
- [ ] Public Hall of Fame rows omit disqualified and guest-only matches, room codes and account IDs.
- [ ] Hall of Fame grouping and displayed placement match the actual profile and seat result.

## 6. Recovery, dialogs and accessibility

- [ ] Refreshing a player retains the seat only when the anonymous session and recovery path are intact.
- [ ] On another phone or after losing browser storage, **I was already playing** lists only eligible away places and asks the host; approval preserves the private hand, score and linked profile.
- [ ] Two approvals, two claimants and an old phone returning first cannot give one place to two people; the old phone can start as someone new only with a fresh identity.
- [ ] Empty, offline, refused, cancelled and expired return requests explain the next action and fit a 360x640 phone with 44-pixel targets.
- [ ] Three-minute request expiry does not close the room or free a seat; one request per identity, three per room and two-refusal limits work.
- [ ] The host and its private player tab can answer with remote/touch controls during play; the TV never shows requests.
- [ ] Refresh the host mid-match in yUno and at least two other games: the page returns by itself with seats, hands and timers, and the finished result is saved.
- [ ] Closing the host tab is explained as pausing play; reopening on the same device offers **Go back to room**.
- [ ] Avatar, Key/Menu, yUno guide, profile and End room dialogs are keyboard and touch usable.
- [ ] Reduced motion is respected and movement has equivalent text/status feedback.
- [ ] Walnut Dark and Sunlit Light maintain readable contrast and 44-pixel targets.
- [ ] Increased text/zoom, TV distance and narrow phone layouts do not obscure controls.

## 7. Hosted authorization and operations

- [ ] The beta/testdb migration ledger is exact and v14 is applied before its matching client.
- [ ] v23 is applied to the backend before a client with the return flow is deployed (it is on unless `VITE_CODELESS_RETURN_ENABLED=false`).
- [ ] Real Android/iPhone/host/TV acceptance of the return flow is recorded.
- [x] Apply the separately approved v24 migration on testdb and verify its guard, old-call revocations, verifier clearing, code-free joins and claims. Verified by local SQL, guarded hosted rollout and post-retirement hosted Chromium return. The owner confirmed old beta/testdb tabs closed or refreshed on 2027-01-01; that is not main/live approval.
- [x] Apply approved v25 profile/history permissions and pass rollback-only hosted checks for owner access, anonymous denial, result-write denial, linking, settlement, opt-out and erasure. Passed in [run 53185758663](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53185758663); this is not Google/email sign-in proof.
- [ ] Private Realtime channels and each room policy behave under real subscriptions.
- [ ] No other participant can receive another player's private hand or act as host.
- [ ] Room expiry, cleanup and audit retention behave as recorded.
- [ ] Audit log retains only aggregate fields and purges after 90 days.
- [ ] The release has no secret, hand, recovery token or personal data in logs or chat evidence.
- [ ] No live/production project has been touched by this beta acceptance run.

## 8. Live profile and legal smoke tests

- [ ] Google OAuth works on the approved beta revision and does not lose room state.
- [ ] Brevo/email OTP delivery, resend, invalid and expiry behavior are observed.
- [ ] `/privacy` English/Hindi notice is accurate, and `/terms` and support links work.
- [ ] The real Grievance Officer contact is present and tested.
- [ ] Third-party DPA/region, governing-law and formal-counsel findings are recorded.
- [ ] Main/live remains blocked until P14 and the release gates below pass.

## 9. Pre-launch release gates

- [ ] Exact beta commit and testdb migration set are recorded.
- [ ] `npm test`, `npm run build`, migration-target, release-path and isolated E2E are current.
- [ ] CI, Greptile Review and Greptile Security findings are resolved for the PR.
- [ ] Real-device and profile/history evidence is recorded separately from mock/local tests.
- [ ] A live Supabase project is separate from testdb and is protected by real CAPTCHA.
- [ ] Migration ledger, preview, rollback point and matching-client sequence are approved.
- [ ] `/privacy`, `/terms`, operator contact and counsel findings are complete.
- [ ] Owner acceptance is recorded before `main` or live deployment.

Do not open public launch if any required gate is failed or not run. A beta password or beta no-CAPTCHA mode is not production configuration.
