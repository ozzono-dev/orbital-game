# OpenCode Agent Instructions — ORBITAL

This repository contains **ORBITAL**, a minimalist 2D web-based game built with vanilla JavaScript, HTML5 Canvas, and procedural Web Audio API synthesizers.

## Quick Start & Commands
- **Run local dev server**: `npm run dev` (Vite)
- **Build production bundle**: `npm run build`
- **Preview local production build**: `npm run preview`
- **Testing/Verification**: There are no automated tests or linting tools configured. All visual, logic, and audio changes **must** be verified manually by launching the dev server.

## Architecture & Code Boundaries
- **Vanilla Stack**: No UI or styling libraries (React, Vue, Tailwind, etc.) are installed. Keep the codebase pure HTML (`index.html`), CSS (`styles.css`), and Vanilla JS (`game.js`).
- **DOM-Canvas Split**:
  - The core gameplay rendering, stars, particles, player, collectibles, and obstacles are drawn entirely inside `<canvas id="gameCanvas">` via the 2D Context.
  - The game menus, buttons, overlays, and score/multiplier displays are DOM elements in `index.html`, styled via `.overlay`, `.active`, and `.hidden` in `styles.css`, and toggled from `game.js`.

## Crucial Implementation Details (Do Not Break!)
- **High-DPI Support**: Canvas sizing is multiplied by `window.devicePixelRatio` and the context is scaled (`this.ctx.scale(dpr, dpr)`) inside `resize()`. Do not assume absolute physical pixel values for calculations; stick to the logical coordinate grid based on `window.innerWidth` and `window.innerHeight`.
- **Procedural Synthesizers**: All sounds are generated programmatically via the Web Audio API (`AudioEngine` class in `game.js`). There are **no external audio files** (MP3, WAV). Modifications or additions of audio must follow the same synthesized node-based pattern (Oscillators, Gains, Filters, LFOs, Noise buffers).
- **Game Physics & Controls**:
  - Player orbits a central gravity core at fixed radii: `ORBIT_RADIUS_INNER` (100px) or `ORBIT_RADIUS_OUTER` (180px).
  - Player transitions smoothly between orbits using a linear interpolation (Lerp) over frames: `this.player.r += (targetRadius - this.player.r) * 0.22`.
  - Player can change rotation direction: `this.player.direction` holds `1` (clockwise) or `-1` (counter-clockwise).
  - Orbit transitions are triggered via Space/Right Click/Right half tap. Direction changes are triggered via Shift/C/Right Click/Left half tap.
  - Collision checks are strictly circular distance checks: `Math.hypot(px - targetX, py - targetY) < (playerSize + targetSize)`.
- **State Persistence**: The high score is saved and read directly from `localStorage` using the key `orbital_highscore`.
- **Power-Up — Crono-Anomalía**: A rare cyan diamond-shaped power-up spawns on random orbits. Collecting it activates slow-motion (`TIME_DILATION_FACTOR = 0.35`) for ~6 seconds (`TIME_DILATION_DURATION = 360` frames). During slow-mo, the background tints blue, the drone audio pitch drops, and a progress ring shrinks around the player. All physics, spawning, and visual updates are multiplied by `timeDilation`. Audio drone frequency drops from 55Hz to 33Hz and restores on timer expiry. The pickup plays a descending sci-fi warp sound.
