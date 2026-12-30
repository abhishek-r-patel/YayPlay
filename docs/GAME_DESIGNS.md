# YayPlay game catalogue and design index

## Status and boundaries

This is the canonical catalogue and index for game designs.
All **13 previous playable games** are merged on `beta` (`72d6cac`, PRs #20–#24)
with `v1`–`v10` applied on `yayplay-testdb`; the **7 batch-3 titles** are built
and UAT-verified locally on `feature/ux-refresh-and-batch3-games` (**20
playable**, **6 Coming Soon**) with a draft `v11` migration tested on local
Docker Postgres 17 and pending approval for `yayplay-testdb`.
Detailed gameplay lives in category documents:

- [Card games](GAME_DESIGNS_CARD.md)
- [Board games](GAME_DESIGNS_BOARD.md)
- [Party games](GAME_DESIGNS_PARTY.md)
- [Creative games](GAME_DESIGNS_CREATIVE.md)
- [Puzzle games](GAME_DESIGNS_PUZZLE.md)
- [Word games](GAME_DESIGNS_WORD.md)

The game's transport and security follow the app's chosen
[architecture](ARCHITECTURE.md) and
[Realtime/data rules](REALTIME_AND_DB.md), not an alternate shared-record or
polling model. The host remains authoritative for live game actions. Public
state and each player's private state stay separate.

## Shared design contract

- A room can host several games in sequence. Each game defines its own setup,
  state, actions, scoring and end condition; returning to the lobby does not
  require players to join again.
- Round-based games follow **setup → play → settle → reveal → next round**.
  A phase changes only from the expected current phase. The host's clock is
  authoritative; clients display the remaining time and submit actions.
- Board and other continuous games use validated turns or claims instead of
  forcing their gameplay into rounds. Only the current player may make a
  turn-based move.
- Validate every action against the current game, phase, player, turn and
  target. Reject duplicate or late actions. Settle a round or finish a game
  once, even if messages are retried or more than one display is open.
- Spectators can see public game information but cannot submit player actions
  or appear in player standings. A player's private controls and data must not
  appear on a shared public display.
- **Shared turn-order strip (Previous → Current → Next):** Every turn-based
  game uses the shared platform `<TurnStrip />` component on TV/host views so
  players always see the previous player (and last action), current active
  player, and next player up in the same format as yUno.
- **3D tabletop & animation standard (all existing and future games):** Every
  playable game (including yUno, the 5 newly built titles, and all future
  Coming Soon titles) must deliver a **real-life Three.js 3D tabletop scene**
  (Walnut Dark / Sunlit Light, procedural textures, soft shadows) with smooth
  **gameplay animations** (piece drops, hops, tumbling dice, card deals/flips,
  winning highlights) on the TV/host view, paired with tactile **3D-feel
  animations** on phone controllers and an accessible CSS-3D fallback when
  WebGL is unavailable. Honor `prefers-reduced-motion` everywhere.
- Use the approved premium-arcade card direction for yUno and future card
  games: bold original artwork, a fanned player hand and a matching public
  card. Future games remain unbuilt and may adapt the artwork to their rules.
  Keep individual accessible controls, color-independent labels and a 2D
  fallback; never put private cards on the public board.
- A game view explains what the group should do next; a player view presents
  the one action that player needs. The approved platform direction allows the
  host to play from the same device and allows a separate TV/laptop to show
  common information. The local P06/P07 build provides private host controls
  and a display-only connection. Their v2/v3 schema is applied to the
  disposable test database, but current-frontend hosted verification is pending.
- Future prompt-based games may use host settings for round count, seconds per
  round and a room-level kids mode. The defaults below are design targets, not
  settings currently available in the app. Kids mode filters marked content
  and removes Colour Clash's wrong-answer penalty.

## Catalogue

The IDs below match the app's game registry. Follow the category link for the
detailed specification.

| ID | Game | Category | Players | Typical duration | Status |
| --- | --- | --- | --- | --- | --- |
| `battleships` | [Battleships](GAME_DESIGNS_BOARD.md#battleships) | Board | 2–6 | 10 min | Playable (local batch-3) |
| `dots-and-boxes` | [Dots and Boxes](GAME_DESIGNS_BOARD.md#dots-and-boxes) | Board | 2–4 | 10 min | Playable (local batch-3) |
| `four-in-a-row` | [Four in a Row](GAME_DESIGNS_BOARD.md#four-in-a-row) | Board | 2 | 5–10 min | Playable |
| `ludo-blitz` | [Ludo Blitz](GAME_DESIGNS_BOARD.md#ludo-blitz) | Board | 2–4 | 10–20 min | Playable |
| `noughts-and-crosses` | [Noughts and Crosses](GAME_DESIGNS_BOARD.md#noughts-and-crosses) | Board | 2 | 5 min | Playable |
| `snakes-and-ladders` | [Snakes and Ladders](GAME_DESIGNS_BOARD.md#snakes-and-ladders) | Board | 2–6 | 15 min | Playable |
| `bluff-cheat` | [Bluff / Cheat](GAME_DESIGNS_CARD.md#bluff--cheat) | Card | 2–8 | 10–15 min | Playable (local batch-3) |
| `cabo` | Cabo | Card | Not specified in original design | — | Coming Soon |
| `make-21` | [Make 21](GAME_DESIGNS_CARD.md#make-21) | Card | 2–6 | 10 min | Playable |
| `snap` | [Snap!](GAME_DESIGNS_CARD.md#snap) | Card | 2–8 | 5 min | Playable (local batch-3) |
| `yuno` | [yUno](GAME_DESIGNS_CARD.md#yuno) | Card | 2–10 | — | Playable |
| `3d-pictionary` | 3D Pictionary | Creative | Not specified in original design | — | Coming Soon |
| `doodle-dash` | [Doodle Dash](GAME_DESIGNS_CREATIVE.md#doodle-dash) | Creative | 3–8 | 15 min | Coming Soon |
| `bomb-defuse` | Bomb Defuse | Party | Not specified in original design | — | Coming Soon |
| `bomb-pass` | [Bomb Pass](GAME_DESIGNS_PARTY.md#bomb-pass) | Party | 2–8 | 5 min | Playable |
| `bumper-blobs` | Bumper Blobs | Party | Not specified in original design | — | Coming Soon |
| `colour-clash` | [Colour Clash](GAME_DESIGNS_PARTY.md#colour-clash) | Party | 2–8 | 5 min | Playable |
| `fib-finder` | [Fib Finder](GAME_DESIGNS_PARTY.md#fib-finder) | Party | 2–8 | 5 min | Playable |
| `hot-potato-meteor` | [Hot Potato Meteor](GAME_DESIGNS_PARTY.md#hot-potato-meteor) | Party | 2–8 | 5 min | Playable |
| `mini-golf-showdown` | Mini-Golf Showdown | Party | Not specified in original design | — | Coming Soon |
| `pass-the-poison` | [Pass the Poison](GAME_DESIGNS_PARTY.md#pass-the-poison) | Party | 2–8 | 10 min | Playable (local batch-3) |
| `quiz-show` | [Quiz Show](GAME_DESIGNS_PARTY.md#quiz-show) | Party | 2–8 | 10–20 min | Playable |
| `simon-says` | [Simon Says](GAME_DESIGNS_PARTY.md#simon-says) | Party | 2–8 | 5 min | Playable |
| `memory-match` | [Memory Match](GAME_DESIGNS_PUZZLE.md#memory-match) | Puzzle | 1–6 | 5 min | Playable (local batch-3) |
| `category-crunch` | [Category Crunch](GAME_DESIGNS_WORD.md#category-crunch) | Word | 2–8 | 6 min | Playable (local batch-3) |
| `word-rush` | [Word Rush](GAME_DESIGNS_WORD.md#word-rush) | Word | 2–8 | 10 min | Playable |

## Original app-design entries

These titles and the short catalogue descriptions below are confirmed from the
original app design preserved in Git history and screenshots of the library.
No detailed rules, player ranges, durations or settings were retained for these
titles, so they must not be inferred or implemented without a later approved
design.

| Game | Category | Original description |
| --- | --- | --- |
| Bluff / Cheat | Card | Keep a straight face. |
| Cabo | Card | A little memory goes a long way. |
| 3D Pictionary | Creative | Make a masterpiece together. |
| Bomb Defuse | Party | Work together under pressure. |
| Bomb Pass | Party | Pass it before time runs out. |
| Bumper Blobs | Party | A colorful collision course. |
| Hot Potato Meteor | Party | Don't get caught holding it. |
| Mini-Golf Showdown | Party | Line up your perfect shot. |
| Pass the Poison | Party | Trust is part of the game. |

## Shared settings plan

**Platform work only.** A registry entry explicitly declares supported
controls, permitted choices and defaults. An absent capability has no control
and accepts no value. Only the host edits in the lobby. Validate against the
selected playable title again at Start; reject unsupported keys, non-boolean
toggles or values outside the declared choices. Explain invalid settings and
remain in the lobby. Never silently substitute a value.

| Control | Planned behavior |
| --- | --- |
| Turn timer | yUno only for now: Off by default, 30, 60 or 90 seconds. |
| Rounds | Only for titles declaring adjustable rounds. A fixed round count is not editable. |
| Seconds per round | Independent of turn time. Use each title's allowed positive whole-second choices and default below. |
| Kids mode | Room toggle, initially off, shown and applied only to supporting titles. Include only explicitly safe marked content; block Start if insufficient. Apply any game-specific scoring rule. No change to publication or ranking consent. |

Changing a filter never resets settings. Switching titles loads that title's
defaults and retains the room's kids-mode preference without applying it to
unsupported games. Freeze effective rules for a match, reuse them for a
rematch unless edited in the lobby, and reset on a new room. Test round and
kids-mode controls with synthetic definitions only; no future game becomes
playable. A future title must specify its allowed values and resolve any
conflicting defaults before enabling them. yUno has neither control.

## Defaults and content inventory

The common defaults specify five rounds of 20 seconds for games not listed
below. These are future-game targets, not settings for the current playable
game.

| Game | Default |
| --- | --- |
| Memory Match | 1 round, 120 seconds |
| Doodle Dash | Rotating drawer, 90 seconds |
| Fib Finder | 45 seconds |
| All other upcoming games | 5 rounds, 20 seconds |

Planned starter content counts: Quiz Show (24 questions in 3 packs), Word Rush
(16 prompts), Memory Match (2 decks), Doodle Dash (30 words), Category Crunch
(32 prompts), Fib Finder (20 questions), and Battleships (4 fleet definitions).
The actual prompt/question text and fleet layouts are not included in these
specifications; prepare and review that content before implementing those
games. Kids-mode filtering needs explicit kid-safe flags on relevant content.

## Implementation and test checklist

For each future game, verify:

- The game has a registry entry, minimum/maximum player gate, defaults,
  explicit setup and end conditions.
- Actions are rejected for spectators, wrong players, wrong phases, wrong
  turns, invalid targets, duplicate submissions and expired timers.
- A round or game settles only once; retries cannot double-apply points or
  produce duplicate results.
- The display and player view agree on public state and timer; no private
  answers, hands, boards or drawings leak to other players.
- Empty, unanswered, disconnected, tie, no-move and final-turn cases end in a
  clear state rather than waiting forever.
- Scores match the category specification exactly, including intentional
  differences in scale. Do not silently normalize scores across games.
