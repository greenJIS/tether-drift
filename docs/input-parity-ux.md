# Tether Drift — Cross-Device Input Parity & UX

## Parity Principle
One boolean (`isHolding: true | false`) gives **100% identical mechanical fidelity** across thumb, mouse, and keyboard.

## Input Contract

| Action | Touch / Pointer | Keyboard |
| --- | --- | --- |
| Latch / Hold orbit | Press & hold **anywhere** on stage | Hold `Space` or `ArrowUp` |
| Slingshot release | Lift finger / release mouse button | Release `Space` or `ArrowUp` |
| Instant restart | Tap stage (on Game Over) or **Restart** button | `R` (or `Space` on Game Over) |

## Mobile & Responsive UX Rules
- **Full-Stage Hit Target:** Entire game canvas acts as the touch pad (`touch-action: none`, `user-select: none`) so players never miss a button while looking at the ship.
- **Thumb Occlusion Prevention:** Keep the ship centered vertically around `55–65%` screen height and allow holding *below* the anchor or in bottom margin without blocking upcoming anchors.
- **Clear Timing Telegraphs:**
  - Dashed outer circle = capture latch radius.
  - Pulsing golden inner ring = Hyper-Slingshot release window.
  - Red hazard core = decay crash threshold.
  - Dotted white tangent ray = exact release vector.

## Accessibility & Feel
- **Zero-latency Input:** Sample `pointerdown`/`keydown` directly into fixed-timestep simulation queue with `e.repeat` ignored.
- **Reduced Motion Option:** Disable screen shake on crash/shatter while keeping clear color flashes and audio pitch cues.

## Shared QA Gate
- Must pass all checks in [parity-checklist.md](../../cross-device-game-analysis/parity-checklist.md).
