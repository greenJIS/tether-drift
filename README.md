# Tether Drift

One-button orbital slingshot arcade built for strict touch + keyboard input parity, deterministic 120Hz physics, and daily seeded ghost racing.

**Play:** https://greenjis.github.io/tether-drift/

## Controls
- **Touch / Mouse:** Press & hold anywhere on the stage to latch/orbit; release to launch.
- **Keyboard:** Hold/release `Space` or `ArrowUp`, `R` instant restart, `P`/`Esc` pause, `M` mute.

## Features
- **120Hz Deterministic Engine:** Fixed-timestep accumulator (`1/120s`) ensures identical runs across 60Hz and 120Hz screens.
- **Decay Orbit & Hyper-Slingshot:** Orbits decay inward toward the hazard core; releasing inside the golden ring triggers `+25%` launch speed, phase invulnerability (shatters red barrier gates), and hit-stop.
- **Daily Gauntlet + Endless Arcade:** 25-anchor UTC-seeded daily course (`YYYY-MM-DD`) plus infinite Endless climb with oscillating rails and fragile anchors.
- **Zero-Backend Ghost Replay:** Personal Best + shareable `TD1:` ghost codes & `#ghost=` challenge links.
- **Cross-Device UX:** Dark/Light telemetry theme with animated transitions, Web Audio synth, colorblind shape redundancy, `100dvh` mobile fit, and `prefers-reduced-motion` support.

## Development
```sh
npm install
npm run dev      # Vite dev server
npm test         # Vitest suite
npm run build    # TypeScript check + Vite production bundle
```
