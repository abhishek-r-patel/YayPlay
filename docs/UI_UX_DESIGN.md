# UI and UX design

**Status:** The `beta` build (`20d5f8f`) runs **UI/UX v2 — 3D Tactile Tabletop Realism** (Walnut Dark + Sunlit Light themes, rear-view arcade-at-home hero art, PBR Three.js `TableScene` with physical CSS-3D fallback, linen-weave `CardFace 3D`, 49 smooth flat `currentColor` tintable SVG avatars in a `<dialog>` drawer, 6 category defaults with 3-tier fallback, 5 promoted 3D game-art photos, compact roadmap strip, 2-col Host Lobby, centered modal dialogs, and zero-scroll `100dvh` phone `Key`/`Menu` drawers). The bundled Fredoka, Nunito, and Chakra Petch fonts remain locked. 21 upcoming game-art studio photos remain queued for later generation when image quota allows. Live beta `/profile`, real-TV readability, and assistive-technology walkthroughs remain open; see [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and [P13_RELEASE_CHECKLIST.md](P13_RELEASE_CHECKLIST.md).

## UI/UX v2 — 3D tactile tabletop & anti-AI-slop direction (approved plan)

The core foundation of YayPlay is **3D & realistic physical tabletop gaming with cozy evening arcade-at-home energy** — inspired by *Clubhouse Games*, *Mario Party*, *Apple Arcade*, and real designer board-game studio photography (walnut/oak wood, wool felt, linen-weave thick cardstock, brass trim, warm tungsten lighting, and physical cast shadows).

### Approved v2 theme tokens (Dark-first + Warm Daylight Light)

Follow the device's `prefers-color-scheme` until the player chooses Light or Dark; save the choice in browser storage. Use **semantic CSS variables only** (`--bg`, `--surface`, `--surface-2`, `--felt`, `--wood`, `--brass`, `--teal`, `--coral`, `--line`, `--line-strong`, `--ink`, `--ink-muted`) — do **not** scatter hardcoded dark hex values across component rules or reference undefined variables (`--primary`, `--border-control`).

| Token | Walnut Dark (default) | Sunlit Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#13161B` | `#EFE9DC` | Page canvas |
| `--felt` | `#1E282B` | `#2F5D4E` | Tabletop wool-felt mat |
| `--wood` | `#5A3A24` | `#A8764A` | Table rim / wood accents |
| `--surface` | `#1B1F27` | `#FAF6EE` | Main elevated panels |
| `--surface-2` | `#242A34` | `#EAE1D0` | Secondary surfaces & pills |
| `--line` / `--line-strong` | `#323946` / `#4A5364` | `#D4C8B4` / `#B3A286` | Subtle structural borders |
| `--ink` / `--ink-muted` | `#F5F2EB` / `#B4B0A6` | `#221E19` / `#5F584D` | Primary & secondary text |
| `--teal` / `--teal-deep` | `#0FA695` / `#096C61` | `#0B7F71` / `#06574E` | Primary actions & active turn |
| `--brass` | `#D9A441` | `#C28A20` | Active trim, podium & accents |
| `--coral` | `#D4474D` | `#C83E44` | Urgent calls, buzzers & alerts |

### Anti-AI-slop & craft guardrails

- **No eyebrow inflation:** Do not place wide-tracked uppercase eyebrow labels above every heading or section. Let hierarchy, weight, and spacing speak.
- **No ambient glow soup or diagonal card sheen:** No stacked purple/cyan radial-gradient background blobs or unmotivated white sheen overlays. Use physical materiality (subtle felt/linen texture, soft warm tungsten key light, tactile bevel lips, real cast shadows).
- **Real rear-view hero & studio 3D game art:** Keep hero people strictly **seen from behind** (no visible faces, eyes, or identifiable age). Approved style references live in `docs/proposals/uiux-v2/art/` (`game-night-3d.jpg` arcade-at-home rear-view hero; `yuno-3d.jpg` macro linen cards on wool felt). Generate Quiz Show and upcoming game art in the same tactile 3D studio-photo style.
- **Physical `CardFace 3D`:** Thick cream-bordered cardstock stack edges, subtle linen-weave micro-texture, embossed matte color pigments matching `yuno-3d.jpg`, bold Fredoka numerals, subtle tilt/lift feedback, and preserved non-color labels/shapes (`● ◆ ■ ▲`) on **every** card and wild picker (including opening & draw-choice wild dialogs).
- **Approved flat color-shifting avatars (v2 plan):** Replace the jagged auto-traced `public/avatars/svg/` files and 245 pre-baked PNGs with the **49 approved smooth flat `currentColor` SVGs** in `docs/proposals/uiux-v2/art/avatars-flat/`. Render via CSS `mask-image` + `background-color: var(--avatar-color)` (or inline SVG) so player color swatches update instantly without downloading duplicate files, while keeping all 49 canonical v4 DB avatar IDs unchanged.
- **No giant gray filler grids:** Spotlight playable games (`yUno`) prominently; show the 25 upcoming games in a compact, scannable roadmap strip on `/` and hide them behind a toggle in the live `/host` lobby so hosts reach **Start** immediately.
- **No micro-text on TVs:** Enforce readable minimums — no text smaller than `14px` on mobile/laptop and no sub-22px effective labels on `1920×1080` TVs (replacing current `0.48rem`–`0.72rem` host-stage tags).
- **Natural copy:** Write short, warm, sentence-case headings without trailing slogan periods.
- **Tactile controls:** Give primary and secondary actions a physical beveled bottom press-lip and subtle active press-down translation (honoring `prefers-reduced-motion`).

### Responsive v2 screen rules (approved target)

- **`/` Home (Q4 host-on-phone → TV flow):**
  - Landscape/TV (`≥ 1024px`): **Show dashboard** leads as the primary D-pad-focused tile alongside **Host a game** and **Join a game**, paired with `game-night-3d.jpg`.
  - Phone/portrait (`< 768px`): Prioritize **Host a game** and **Join a game** in the thumb zone, with **Show dashboard** directly below as a compact third choice.
  - Show `:focus-visible` outlines cleanly for keyboard/D-pad without forcing a loud stuck border on first mouse/touch load.
- **`/host` Setup & TV Lobby:**
  - Two-column desktop/TV lobby: oversized `Chakra Petch` room code + white-framed QR + copy link on left; tactile raised avatar tokens grouped **Players** / **Watching** on right.
  - Playable-only game selector upfront; sticky bottom bar with player count, turn-timer segmented pill (`Off / 30s / 60s / 90s`), and `Start`. Keep tab-open warning as a compact inline pill during live play and tuck `End room` away from primary taps.
- **`/host` & `/display` Live 3D Tabletop Stage:**
  - Upgrade Three.js (`TableScene`, `PlayerHandScene`) to PBR walnut wood rim + procedural wool-felt `bumpMap`/`roughnessMap`, brass inlay ring, physical stacked draw deck, crooked discard pile with spring-physics toss/land animations, warm tungsten key + rim light, and `PCFSoftShadowMap`.
  - Provide a **photorealistic CSS-3D tabletop fallback** (perspective-tilted felt mat, wooden rim, layered cardstock) when WebGL is unavailable or on constrained smart TVs.
  - Keep a single **compact top-bar `Join CODE` pill** (expandable QR) and **Rules** button visible during play, and render **one** `ThemeControl` (remove the duplicate control on live `/display`).
- **`/join` & `/join/:code` Phone & Laptop:**
  - **Join form:** Display one live **avatar token preview + color swatches** beside a **Change** button that opens the 49-icon picker inside a bottom sheet/modal drawer so the entire join form fits on one phone screen without scrolling.
  - **Phone live play (`100dvh` zero-scroll):** Slim top bar (avatar, connection dot, `Key` drawer for recovery code, `Menu` drawer for rules/standings/sound/theme/sync/leave), visual **3D top discard card** in the center, and thumb-zone tilted **fanned 3D hand** with pinned `Draw` / `Call!` / `Catch!` buttons.
  - **Laptop hybrid (`≥ 900px`):** Two-zone felt workspace with fixed `--teal`/`--line-strong` tokens, visual top card, turn rail, and fully wired keyboard shortcuts (`ArrowLeft`/`ArrowRight`, `Enter`/`Space`, `D`, `C`, `1`–`4` wild picker).

## Theme and accessibility (current beta baseline)

Use “Arcade at Night” as the default dark theme and provide a readable light
version. Follow the device's `prefers-color-scheme` setting until the player
chooses Light or Dark; save that explicit choice in browser storage and apply
it across the app. If storage is unavailable, keep the choice for the current
visit and announce that it could not be saved. Keep the current app's
bundled Fredoka for headings and Nunito for body text and controls; do not
switch to Plus Jakarta Sans. The approved brand palette is:

| Token | Value | Use |
| --- | --- | --- |
| `background` | `#08090B` | Near-black page background |
| `primary` | `#00A492` | Teal primary actions and host identity |
| `secondary` | `#E64294` | Hot-pink secondary and celebration accents |
| `text` | `#FDFFFF` | Main text |
| `success` | `#00AA44` | Success feedback |
| `alert` | `#C97600` | Alert feedback |
| `error` | `#F04545` | Error feedback |
| `surface` | `#141922` | Main panels |
| `surface-raised` | `#1C2235` | Secondary panels and game-state banners |
| `muted` | `#D1D8E8` | Secondary text |
| `border-control` | `#657084` | Input and control boundaries |
| `red` | `#B71C1C` | Red selector/active indicator, circle symbol |
| `yellow` | `#FFE082` | Yellow selector/active indicator, triangle symbol |
| `green` | `#1B5E20` | Green selector/active indicator, square symbol |
| `blue` | `#0D47A1` | Blue selector/active indicator, diamond symbol |

The light theme uses a `#F5F7FB` page, white surfaces, `#172033` text,
`#536176` secondary text, `#CCD4E1` borders and darker versions of the teal
and status accents. The yUno card faces and 3D table artwork retain their
game-specific colors in both themes.

The card colors remain game-specific and do not replace the platform's teal
and pink brand colors. Never communicate card color or status with color
alone. Verify final rendered contrast: at least 4.5:1 for normal text, 3:1
for large text and essential controls/indicators against adjacent colors.
Give each card a color name and shape in addition to its number or action
symbol. Validate contrast with actual overlays and disabled styling, not just
token values.

The approved card-game direction is premium arcade: original bold card faces,
an overlapping, player-facing hand and a matching public top card. yUno
card faces use red, blue, green, yellow and black for Wild, while selectors
retain the colors above. Use the same direction for future card games without
implying those games are built. A private 3D player hand must keep individual
touch and keyboard controls, readable non-color labels, and a 2D fallback.

Use locally bundled Nunito for body text and controls, and Fredoka for the
brand, headings, game titles and countdowns, with system sans-serif fallbacks.
Use bold Nunito for buttons and names. Use locally bundled Chakra Petch Bold
for six-character room codes on host, join and dashboard entry surfaces.
All three fonts use the SIL Open Font License; their license files are bundled
alongside them.
Proposed mobile type scale: body 16 px, secondary 14 px, headings 24/32 px,
and prominent page headings 40 px; never shrink essential controls to fit.
TV scale at 1920x1080: body at least 32 px, headings 48-64 px, room code
96 px or larger. Scale with viewport while retaining the hierarchy; verify
legibility from across a room on a real TV.

Use the eight-step type scale from 0.5rem to 4rem and spacing
range from 2 to 80px. Use responsive spacing while retaining TV safe margins.

Use the corner scale: 4, 8, 12 and fully rounded. Check any glow
or decorative emphasis against text clarity and contrast.

Use Lucide icons for suitable actions alongside visible text labels. Hide
decorative icons from screen readers; preserve the distinct card-color shapes.

Interactive targets are at least 44x44 CSS px with spacing; show keyboard
focus, descriptive accessible names, screen-reader status announcements and
full keyboard operation. Do not rely on hover, gestures, animation or sound.
Respect reduced motion. Modals trap focus, return it on close and explain
required choices. Announce status changes without repeatedly interrupting.

**Future visual direction:** make the platform playful and quirky with
appropriate motion and the installed Three.js where useful. Keep essential
information readable without animation, honor reduced motion, retain the
2D fallback, and check phone performance and TV readability. Effects and any
new dependencies require their normal scope and approval; this is not a
claim that new effects are already built.

## Device roles

Host and player roles are not tied to a particular device. A phone, tablet,
laptop or TV can host; a TV/laptop can optionally show shared public
information. A host is intended to play from the same device, with private
controls kept distinct from common information. The local host page now has
private controls for a confirmed player seat; the supporting migration is
applied to testdb and deployed to beta. The proposed
[device roles](IMPLEMENTATION_PLAN.md#yuno-playtest-and-device-roles) separate
private host controls from a read-only shared display.

## `/` - home

Closed beta deployments may show a server-rendered password screen before any
app page. Follow the device's light or dark appearance independently of the
saved app choice, with one labelled password field, a prominent Enter
beta action and an inline wrong-password message. The screen uses no external
assets or tracking and is absent in local and future main/live builds.

### Current screen

The local homepage uses a compact, platform-wide hero and places the game
shelf before the three-step introduction. Its decorative game-night image
was supplied by the owner; the screen in the image is illustrative, not a
playable game. Desktop and phone screenshots are not a physical TV or
assistive-technology test.

### Proposed arcade launcher

The first screen should answer **What do I press?** while introducing the
whole platform, not centering one game. Keep the Arcade at Night palette,
Fredoka and Nunito. The owner's dashboard-first, platform-wide direction
supersedes the former Host-first yUno spotlight.

**Proposed composition:** use a slim header with the gamepad and YayPlay
wordmark on the left, the line "Good Games. Great Company. Your Kind of
Night." beneath it, secondary links in the middle, and Full screen and the
Light/Dark selector on the right. Separate it from the play area with a thin
rule. Do not add sign-in, another Join action or a second product name.

On wide screens pair the heading and short copy on the left with the
owner-supplied game-night image on the right. It is decorative, not a live
room. Keep key facts as text: **Join by code or QR**, **No account needed**
and **Internet required**. On phones put the choices before the image.

The homepage keeps Fredoka and Nunito. In the tested browser sizes, its hero
heading is 40px on narrow phones and capped at 64px on large screens; body
text is at least 16px on phones and reaches 32px at 1920px. Small choice and
catalogue labels are at least 14px at the default text size. These CSS
measurements do not establish legibility from a couch.

| Primary choice | Explain before selection | Destination |
| --- | --- | --- |
| **Show dashboard** | Show a room's public board on this screen. | `/display` (hosted verification remains open) |
| **Host a game** | Create a room and share its code. | `/host` |
| **Join a game** | Scan a QR or enter a code to play or watch. | `/join` |

- On a wide screen use a compact wordmark and utilities at the top, with
  three fully clickable choices in one row. Give Dashboard a solid teal
  treatment and the others clear outlines. Keep Games, How to play and Hall
  of Fame as secondary links.
- At 1280x720 through 4K landscape, no scrolling to discover or activate
  the three choices. At narrow widths stack them, shorten decorative space
  first and allow vertical scrolling for zoom, short screens and large text.
  Never crop controls or prevent access to the shelf. Keep 44px targets.
- Use real links. Initially focus Dashboard with a high-contrast outline,
  unless a hash destination or another focused element is present. Left/right
  move across horizontal choices; up/down move through stacked choices.
  Perpendicular arrows retain their normal behavior. Enter/OK activates once.
  Preserve Tab, Shift+Tab, browser Back and ordinary scrolling. No hover-only
  cues or focus trap.

### Supporting screens and sections

Planned separately from the launcher. Preserve the current join scanner,
manual entry and inline error recovery throughout.

- **How to play:** show three numbered steps: choose a host, scan or enter
  the code, then choose an available game and start. Stack the steps on small
  screens.
- **Games:** keep the grouped shelf below the launcher. Show yUno first and
  mark all 25 upcoming games **Coming Soon**. Use the same card layout in
  the lobby, but keep game selection a host action.
- **Header state:** when `VITE_BETA_ACCESS_ENABLED=true`, place a compact
  **BETA** pill beside YayPlay in every header. Omit it from production builds;
  it identifies the deployed environment without changing navigation.
- **Footer:** put the YayPlay brand and "by Abhishek Patel" on the left, a
  small optional Buy Me a Coffee link in the center and Hall of Fame,
  Privacy Policy (`/privacy`) and Terms (`/terms`) on the right.
- **Host setup:** use one focused panel with a short explanation, verification
  and an obvious Create room action. Show a persistent warning that the host
  browser owns the live game and must stay open. For the Host & play option,
  preview the entered nickname, player color and owner avatar as they will appear in the
  roster. Host only should not require a player profile.
- While room transitions or Start are pending, lock selection/settings and
  disable repeated transition actions. Disable Sync after room expiry and hide
  role controls during seat recovery because the recovered server role is fixed.
- Phone timers sit above turn or challenge controls. Use the same red urgency
  treatment as the host display so a decision cannot expire without warning.
- **Room lobby:** lead with a single instruction, an oversized six-character
  code on the left and a QR on a plain white field on the right. Keep all
  six characters inside the panel. Put the short manual join address below
  and stack the code and QR on phones. Separate **Players** and **Watching**
  with counts and clear empty states. Only connected players count towards
  Start. Keep the selected game, turn timer, ready count and Start together
  on the host; keep End room apart. The read-only dashboard shares the join
  panel and roster, never the host controls.

### Games library layout (proposed)

- On the homepage use equal-sized cards and five columns on wide screens.
  Reduce columns on narrower screens so cards remain readable and can grow
  with their content. Keep the host lobby's existing responsive layout.
- Give each card a thin accent strip, matching icon tile, availability label,
  bold title and short description of what players do. Align the bottom rows
  across each grid row. Below a divider show player range, duration when
  known and category, each with an icon and text. Omit the clock for yUno;
  its optional turn timer is not an estimate of match length.
- Put a wide artwork banner at the top of each card. Load optional local art
  from `public/game-art/<game-id>.webp` (recommended 1200x600 px). The image
  scales to fill the banner without distortion, cropping edges as needed, so
  keep its subject near the center. If art is absent or fails to load, show
  the bundled `public/game-art/default.svg` artwork. Keep upcoming games
  visibly muted across artwork, icon, category, badge and metadata, including
  a softer title color. Keep the playable card colorful and prominent while
  preserving readable text and a non-selectable card without card-level hover
  movement or border changes.
- Load decorative game icons from `public/game-icons/<game-id>.png`. If a game
  icon is missing or fails to load, use `default-<category>.png` from the same
  folder (lowercase category); if that also fails, use the built-in icon.
  Keep the icon tile and muted treatment for upcoming games. Non-clickable
  catalogue cards do not lift or change borders on hover; interactive hover
  and focus feedback belong only to the host's `Select game` button.
- On home and in the host lobby, use **All** plus Party, Word, Puzzle,
  Creative, Board and Card filters drawn from the registry. Each shelf
  starts on All, with yUno first. Do not add a library route.
  Use a filled pill and an announced selected state, distinct from keyboard
  focus. Let filters wrap on phones. A category with only upcoming titles
  still shows its cards and their availability, not a blank screen. Announce
  the result count without moving focus. Filtering does not change the host's
  selection; keep its name, supported settings and Start above the list.

### Full screen and dashboard

The layout must work **without** the browser Fullscreen API. On home and
`/display`, offer **Full screen** when the browser supports and permits it.
Only request it on user action. Change to **Exit full screen** on confirmed
entry and update on browser exit (e.g. Escape). If denied, explain briefly
without blocking navigation. Leave the control out when unsupported. Normal
page navigation can exit full screen; never force re-entry or promise that
the browser's own controls can always be hidden.

**Current local build:** `/display` asks for a room code, human verification
and explicit connection. It shows the connected lobby and
QR, then a read-only 2D board with top card, active color and direction, turn,
counts, connectivity, timers, winner and standings. Show reconnecting or
ended states clearly. No player hand, queue, turn or host controls. Leaving
the display never ends the host's room. See the
[implementation plan](IMPLEMENTATION_PLAN.md#yuno-playtest-and-device-roles).

**Public platform polish (2026-12-29):** provide a Mute/Unmute sound toggle
alongside `ThemeControl` on `/host`, `/display`, and `/join`, using procedural
Web Audio API sound effects (unlocked on first gesture). Add Screen Wake Lock
while connected, subtle phone vibration haptics and `(Your Turn) YayPlay`
tab-title cues on players. At `900px+` widths, `/join` switches to a wide
two-zone laptop layout with a visible public turn rail/top card and wider
fanned hand, plus keyboard shortcuts (`ArrowLeft`/`ArrowRight`, `Enter`/`Space`,
`D` draw, `C` call/catch, `1`–`4` wild color picker). Phones stay
portrait-first.

## `/leaderboard` - Hall of Fame preview

- Use the selected Light/Dark palette, a trophy accent and a calm, centered empty state.
  Reserve summary panels, rankings and recent games for real, authorized
  results. Do not display blank tables or imply that yUno awards points.
- Do not invent or seed scores. Explain that saved results are not connected
  in this preview, and link back to hosting or the home page.
- Replace the placeholder with authorized, persisted results only in a
  separately reviewed phase.

### Future Hall of Fame layout (proposed)

Only completed games the host opted to publish may contribute to this
page, including its totals. Keep private room results separate.

Use the same compact result hierarchy for yUno's in-room round and match
screens: trophy accent, short winner heading, readable standings rows, and a
clear primary next action. Timed active play places a red countdown at the top
of the host view so it remains visible independently of the 3D table.

1. **Summary:** use compact, tinted panels with icons, labels and prominent
   values. Start with published games played. Omit unsupported statistics
   rather than showing zeros. yUno records rank and cards remaining, not points.
2. **Podium and standings:** for an eligible ranking, emphasize first place
   in the center with second and third alongside. Keep reading order first
   to last, label ranks in text, respect ties and show only actual finishers.
   A two-player yUno match needs no third slot. Continue with a readable
   ranked list; stack entries on phones.
3. **Per-game highlights:** use the library's icon and accent for each game
   with published results. Keep scores specific to their game; do not compare
   unrelated point scales.
4. **Recent games:** show game, completion time and only published profile
   placements. Keep actual ranks; leave the winner field blank if a guest
   won. Omit guest-only matches, guest counts, room codes, join links, hands
   and account IDs. Never promote a runner-up to fill the podium.

### Profiles and results plan

- - **Implemented locally in P08 — Room:** show the last podium and a separate room wins list including
  guests. Use visible tie labels and distinguish duplicate names without
  exposing identifiers. A room with no finishes has no champion.
- **Implemented locally — Private screen preferences:** remember the saved
  guest name, color and avatar ID and offer Forget. Keep guest play primary.
  Optional profiles later offer Google or email code on `/profile`
  and from the player's own screen. Do not put profile sign-in in the
  launcher tiles or shared dashboard. Keep the active game open and warn
  that timers keep running. Show verifying, cancellation, blocked window,
  expired code, retry and confirmed link states. Do not show account details
  in the roster. During play keep status, turn and call visible above the
  playing host's concealed hand; put host controls away from card taps.
- **History:** preview eligible own matches before import. Distinguish
  pending current match, saved, already saved, no results and room expired.
  Confirm deletion and explain its effect on wins. Offer sign-out. Show the
  host's publication choice and indefinite owner-only removal notice before
  joining or linking. A guest can keep playing without linking.
- **Lifetime:** separate Overall and per-game views, ordered by wins with
  shared ranks. Explain opt-in separately from match publication. Confirm
  that leaving the rankings resets totals permanently, not public match
  pages. Distinguish loading, empty, denied, failed and retry states.
- **Recovery:** only the returning host sees Resume and End room. Everyone
  else sees Waiting for host with input disabled, not a running countdown.
  Explain restored time, invalid save and expired room without showing hands.

## `/host` - host and shared dashboard

- Use a focused layout with the YayPlay wordmark,
  prominent room code and QR, an easy-to-scan player roster and a clear game
  shelf. Do not show the site's full navigation.
- Support host use on phones, tablets, laptops and TVs. Use a landscape 16:9
  layout with at least 5% safe margin for TV overscan when used as a shared
  display; keep essential information visible in smaller windows too.
- Lobby: show `XXXXXX` in large type, a high-contrast QR and a short manual
  join instruction; show player names, connection status, selection and a
  clearly enabled/disabled Start control with a reason. QR uses the deployed
  origin and the unformatted code in `/join/<CODE>`. Offer an optional turn
  timer, off by default, with 30-, 60- and 90-second choices.
- Game: use one 16:9 stage rather than stacked panels. Put the previous player
  on the left, current player in the center and next player on the right.
  Keep the tabletop and public discard card central; show the previous player's
  latest confirmed card only as a small visual card, not as a history strip.
  Show the action sentence beside the table, with the card name visually
  distinct from ordinary copy. Use a short deal/play entrance animation and
  respect reduced motion.
- Keep player numbers out of active play when names are already available.
  Show the compact roster with name, card count and score. Connected,
  disconnected and left are icon states with accessible labels/tooltips, not
  repeated text. Never show hands. Keep the turn/decision timer at the top.
  Show call/catch state, winner and tied standings. Provide a host-only End
  Game control that returns to the lobby without a winner.
- If 3D is unavailable, explain the failure and show a readable, usable 2D
  board rather than stopping the game.
- Connection and unrecoverable host-state errors remain visible; avoid an
  indefinite spinner or a false claim of recovery.
-   The local host can use player controls on a separate same-browser tab via
  **Open player tab** (`/host/play/:code`, synced over `BroadcastChannel`) so
  the public host board and private controller stay cleanly separated, or toggle
  **Show here** for single-screen devices. For yUno, the inline hand remains
  hidden by default and hides again when the page loses focus. The v2
  migration and physical-device verification remain open.

## `/join` and `/join/:code` - player and spectator

- Use a focused, touch-first controller screen with the YayPlay wordmark
  and no site navigation.
- On phones, use a portrait-first layout; allow ordinary vertical scrolling, safe-area insets,
  zoom and a visible keyboard. Put frequent actions within thumb reach without
  obscuring the hand or system navigation.
- `/join` asks for the six-character code, required display name and avatar
  player color. The five colors are compact circle swatches sampled from the
  supplied artwork: coral `#FF8D9C`, blue `#60A5FA`, teal `#18D9C4`, gold
  `#FFC857` and violet `#B58CFF`. Phone widths keep the swatches compact; wider
  layouts stretch the five choices across the fieldset and show each color
  name. The selected swatch changes the avatar artwork tint and the
  player's accent across the phone, lobby, TV roster and results.
  On phones, active-turn states across all games display a shared bold,
  high-contrast, gently bouncing **YOUR TURN!** banner (`prefers-reduced-motion`
  safe) plus an active controller glow so players do not miss their turn.
  Joined players can also change their color and avatar from the lobby using
  the **Change color / avatar** drawer (backed by draft migration `v12`).
  The 49-icon outline picker uses the owner-supplied PNG color variants
  in `public/avatars/png/`, while the matching SVG names define the stable
  icon IDs. The picker is 8 columns on desktop and 4 on phones, uses one
  selected accent and follows the existing color choice. The stable icon ID is
  saved with guest preferences, sent with room membership and reused by lobby,
  phone, TV/results and later profile flows. New room icons require contract 4;
  the approved migration is local and not yet applied to beta.
  `/join/:code` pre-fills the normalized code; both let the visitor
  choose player or spectator and explicitly join. Uppercase and strip invalid
  code characters. Show invalid, full, expired and network errors inline,
  preserving input where safe; distinguish duplicate names on screen. Phone
  session errors remain visible until the player dismisses them or retries
  joining; dismissing one does not hide other current status or errors.
- Present the alphanumeric room code as six visual slots backed by one
  accessible text input. Keep it visible alongside a link-style "Join via QR
  Code" action that opens the scanner. Show camera permission, preview,
  invalid-code and error states, and a cancel control.
  Stop the camera after a scan, cancellation, page exit or backgrounding.
  Present player and spectator as a radio group.
- Lobby shows the room, player list and connection state. The spectator view
  shows public game information, no hand and no gameplay controls. Spectators
  can request or withdraw a next-game player seat and see their queue state.
- The player view uses the [CardHandPad](GAME_DESIGNS_CARD.md#phone-cardhandpad):
  state banner, touchable cards, draw-then-play choice, call/catch, Wild Four
  accept/challenge, a dismissible private reveal and explicit pending/rejected
  states. The in-app yUno guide and private recovery code remain keyboard and
  touch accessible.

## Lobby and registry states

yUno has available, selected, loading and start-disabled states.
Show the player-count requirement when starting is unavailable. Each of the
25 future games is locked, labeled **Coming Soon**, and is not a link or
clickable action; do not make color the only lock cue. Its card may respond to
hover without implying that it can be selected. Errors and disconnected
players must remain understandable to screen readers and from the TV viewing
distance.
