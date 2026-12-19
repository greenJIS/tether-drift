# Tether Drift — MVP Roadmap

## Milestones

### M0 — Prototype Reference (Done)
- Validated 1-button orbit + tangent launch feel in `../cross-device-game-analysis/demo/games/tether-drift.js`.

### M1 — Deterministic Fixed-Timestep Core
- Implement `120Hz` fixed-timestep physics loop + Mulberry32 daily course generator.
- Implement inward orbit decay, red hazard core, golden resonance ring, and Hyper-Slingshot gate shatter + 40ms hit-stop.
- Add input-transition ghost recorder & deterministic replay verification test in Vitest.

### M2 — Daily Gauntlet & Ghost Replay UX
- 25-anchor Daily Gauntlet mode (`YYYY-MM-DD`) + Endless Arcade mode.
- Render translucent personal-best ghost ship + shareable daily summary card (anchors, hyper count, time).
- Add oscillating and fragile anchor variants with crisp visual telegraphs.

### M3 — Audio & Cross-Device Polish
- Web Audio dynamic pitch ramp during inward decay + metallic gate shatter + hyper chord.
- Verify 60Hz/120Hz parity on desktop & touch phones (`touch-action: none`, full-area hold).

## Definition of Done (MVP)
- Identical input recording replays to the exact same final pixel & score across 60Hz and 120Hz runs.
- Daily Gauntlet completable cleanly with Spacebar alone or single thumb hold/release.
