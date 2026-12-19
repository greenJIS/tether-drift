import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../constants';
import { decodeGhostCode, encodeGhostCode, GhostPlayback, GhostRecorder } from '../ghost';
import { createSimulation, isHyperRadius, stepTick } from '../sim';

function runWithDisplayRefresh(fps: 60 | 120, inputScript: (tick: number, r: number | null) => boolean) {
  const sim = createSimulation({ mode: 'daily', seed: 20261219, dateKey: '2026-12-19' });
  const recorder = new GhostRecorder();
  const frameDt = 1 / fps;
  let accumulator = 0;

  for (let frame = 0; frame < fps * 5; frame++) {
    accumulator += frameDt;
    while (accumulator >= FIXED_DT - 1e-12) {
      const held = inputScript(sim.tick, sim.latch ? sim.latch.r : null);
      recorder.record(sim.tick, held);
      stepTick(sim, held);
      accumulator -= FIXED_DT;
      if (sim.phase === 'over' || sim.phase === 'won') break;
    }
    if (sim.phase === 'over' || sim.phase === 'won') break;
  }

  return { sim, recording: recorder.finalize(sim) };
}

describe('ghost recorder & zero-desync replay', () => {
  it('produces identical final pixel & score across 60Hz and 120Hz accumulators and replays exactly', () => {
    // Deterministic rhythmic script: hold until inside golden ring, release, then hold to catch next
    const script = (tick: number, r: number | null) => {
      if (r !== null) {
        return !isHyperRadius(r);
      }
      return tick % 20 < 12;
    };

    const run60 = runWithDisplayRefresh(60, script);
    const run120 = runWithDisplayRefresh(120, script);

    expect(run60.sim.tick).toBe(run120.sim.tick);
    expect(run60.sim.player.x).toBe(run120.sim.player.x);
    expect(run60.sim.player.y).toBe(run120.sim.player.y);
    expect(run60.sim.score).toBe(run120.sim.score);
    expect(run60.sim.hyperCount).toBe(run120.sim.hyperCount);
    expect(run60.recording.transitions).toEqual(run120.recording.transitions);

    // Compact encoding check (< 500 bytes) & round-trip
    const encoded = encodeGhostCode(run120.recording);
    expect(encoded.length).toBeLessThan(500);
    const decoded = decodeGhostCode(encoded);
    expect(decoded).toEqual(run120.recording);

    // Playback verification against live run
    const playback = new GhostPlayback(decoded!);
    while (playback.state.tick < run120.recording.finalTick) {
      playback.step();
    }
    expect(playback.state.player.x).toBe(run120.sim.player.x);
    expect(playback.state.player.y).toBe(run120.sim.player.y);
    expect(playback.state.score).toBe(run120.sim.score);
    expect(playback.state.hyperCount).toBe(run120.sim.hyperCount);
  });

  it('rejects malformed ghost codes', () => {
    expect(decodeGhostCode('bad')).toBeNull();
    expect(decodeGhostCode('TD1:!!!')).toBeNull();
    expect(decodeGhostCode('TD1:AAAA')).toBeNull();
  });
});
