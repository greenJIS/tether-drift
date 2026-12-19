# Tether Drift — Technical Specification

## Demo Reference
- Throwaway prototype for feel reference: `../cross-device-game-analysis/demo/games/tether-drift.js`

## Recommended Stack
- **Build:** Vite + TypeScript + HTML5 2D Canvas (`devicePixelRatio` scaled).
- **Testing:** Vitest for deterministic physics, seeded course generation, and ghost serialization.

## Deterministic Fixed-Timestep Engine (Critical)
To prevent cross-device (60Hz vs 120Hz phone) desync in Daily Gauntlets and replay ghosts:
- **Simulation Tick:** Fixed `dt = 1 / 120` seconds (`8.333ms` step accumulator); rendering interpolates smoothly between previous and current physics ticks.
- **Seeded PRNG:** Mulberry32 seeded by integer hash of UTC date (`YYYYMMDD`) for Daily Gauntlet anchor layout.
- **Ghost Format:** Record only **input transition tick indices** (`[{ tick: number, held: boolean }]`) — tiny `< 500 bytes` replay payload that reproduces the exact run deterministically!

## Core Physics Equations
```ts
const DECAY_RATE = 18;      // px/sec inward orbit pull
const CORE_RADIUS = 16;     // crash threshold
const HYPER_MIN_R = 24;     // golden ring inner bound
const HYPER_MAX_R = 40;     // golden ring outer bound

// During orbit at radius r, angular velocity omega:
// Maintain tangential speed ~ constant or gently accelerating as r shrinks:
// v_tangent = clamp(baseSpeed * (refR / r)^0.25, minV, maxV)
// r = max(CORE_RADIUS, r - DECAY_RATE * dt)
```

## Guaranteed Reachability Generator
- Place anchor `i+1` at vertical step `dy ∈ [125, 165]` and horizontal delta bounded so a tangent release from anchor `i` with upward arc (`gravity = 210 px/s²`) cleanly intersects anchor `i+1`'s capture ring (`LATCH_RANGE = 112`).
- Run a fast automated reachability check on generated daily seeds during tests.
