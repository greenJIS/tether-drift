# Tether Drift — Game Design Document

## Vision
A **one-button gravity slingshot arcade** built for pure cross-device skill expression and daily seeded competition.

## Closest Comps & Differentiation
- **Closest Comps:** *One More Line* (SMG Studio), *Alto's Odyssey*, *Sling Drift*
- **Why Players Switch:** In *One More Line*, you can camp in a safe orbit forever. **Tether Drift** eliminates passive orbiting and adds a competitive daily race via **"Decay Orbit + Daily Ghost."**

## Signature Hook — "Decay Orbit + Daily Ghost"
1. **Inward Orbit Decay:** Every anchor slowly pulls your orbit inward toward a deadly central core—forcing tight, rhythmic releases instead of safe camping.
2. **Golden Resonance Ring:** Each anchor displays an outer **golden timing window**. Releasing while inside it fires a **Hyper-Slingshot**:
   - +25% tangential launch speed
   - Brief phase invulnerability (shatters red barrier gates cleanly)
   - Crisp 40ms hit-stop + golden burst
3. **Daily Seeded Gauntlet + Replay Ghosts:** Every player worldwide runs the identical 25-anchor daily course (`YYYY-MM-DD`) and races translucent local/peer replay ghosts using one button.

## Core Loop
1. Start latched on Anchor #1; hold to maintain orbit, watch the tangent launch arrow.
2. Release inside the golden resonance ring to launch upward through gates or stars.
3. Hold before entering the next anchor's capture ring to latch cleanly.
4. Chain 25 anchors in the Daily Gauntlet (best time/score) or survive endlessly in Arcade mode.

## Anchor & Hazard Variants
- **Standard Anchor:** Steady decay rate, generous golden ring.
- **Oscillating Anchor:** Slides horizontally on a predictable sine track.
- **Fragile Anchor:** Shatters `0.8s` after release (or 1 orbit max).
- **Red Barrier Gate:** Fatal on normal flight; shattered for bonus points during a Hyper-Slingshot!

## Non-Goals (MVP)
- No second action button (boost/brake/steer); strictly one boolean input.
- No manual camera pan or virtual joystick.
