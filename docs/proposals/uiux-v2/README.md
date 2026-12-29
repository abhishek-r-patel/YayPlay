# YayPlay UI/UX v2 Proposal Pack — 3D Tactile Tabletop Direction

This folder is a **review-only proposal**. No existing application files, `public/` assets, or project docs (`docs/UI_UX_DESIGN.md`, `docs/IMPLEMENTATION_PLAN.md`, etc.) have been modified yet.

## Direction shift

Per your feedback, the proposal is now built around **3D & realistic physical tabletop gaming** — think *Clubhouse Games*, *Tabletop Simulator*, and luxury designer board-game studio photography (real wood, wool felt, linen-textured cardstock, soft warm tungsten lighting, and physical shadows), **not** flat vector clipart and **not** glossy neon-purple AI glow.

## What's inside

- `index.html` — Open directly in your browser to interact with:
  - Live **Dark v2 (Walnut & Charcoal Felt)** vs **Warm Light (Sunlit Oak & Linen)** switcher
  - **Before vs After artwork** comparisons (`game-night-3d.jpg` and `yuno-3d.jpg`)
  - **Home / Launcher** (TV-first `Show dashboard` on landscape, `Host`/`Join` prioritized on phones, real physical lifestyle photo)
  - **Host TV Lobby** (2-column oversized room code + QR + roster + sticky Start bar)
  - **3D Tactile TV Stage** (perspective-tilted wool-felt & walnut gaming table, stacked draw deck, crooked discard pile with animated toss physics, plus the upgraded PBR Three.js plan)
  - **Phone Controller (`390×844`)** (zero-scroll `100dvh` layout, visual 3D top card, tactile tilted 3D fanned hand, compact Join form with 49-icon drawer)
  - **Laptop Hybrid (`900px+`)** (fixed `--teal` / `--border` tokens, turn rail, keyboard shortcuts)
  - **Physical `CardFace 3D`** (linen weave texture, thick stacked cardstock edges, embossed color-blind shapes, interactive 3D mouse tilt)
- `art/` — Photorealistic 3D tabletop studio artwork proposals:
  - `game-night-3d.jpg` — Proposed replacement for `src/platform/game-night.png`
  - `yuno-3d.jpg` — Proposed replacement for `public/game-art/yuno.webp`
  - *(Note: the Quiz Show tactile brass/coral buzzer photo hit a temporary 503 server capacity error from the image model; an interactive 3D CSS physical buzzer preview is included in `index.html` to show the exact target material style until capacity clears.)*

## Next step

Review `index.html` and let me know:
1. Does the **3D tactile tabletop realism** direction hit the exact physical vibe you want?
2. Approve **Dark v2 (Walnut & Felt)** + **Warm Light (Sunlit Oak & Linen)** palettes?
3. Approve **`game-night-3d.jpg`** and **`yuno-3d.jpg`** (and generating the Quiz Show buzzer + remaining upcoming games in this exact studio-photo style later)?
4. Approve the **upgraded PBR Three.js 3D-first plan** (with physical CSS-3D fallback for smart TVs without WebGL)?

Once you approve, I will update the official docs first and wait again before starting the build.
