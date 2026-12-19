import { DAILY_ANCHOR_COUNT, FIXED_DT } from '../engine/constants';
import type { SimulationState } from '../engine/types';

export function formatTimeSeconds(elapsedTicks: number): string {
  const totalSec = elapsedTicks * FIXED_DT;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec - mins * 60;
  if (mins > 0) {
    return `${String(mins).padStart(2, '0')}:${secs.toFixed(2).padStart(5, '0')}`;
  }
  return `${secs.toFixed(2)}s`;
}

export function formatDailyShareCard(state: SimulationState): string {
  const dateLabel = state.dateKey ?? 'Custom';
  const anchors = Math.min(DAILY_ANCHOR_COUNT, state.highestAnchorIndex + 1);
  const status = state.phase === 'won' ? `${DAILY_ANCHOR_COUNT}/${DAILY_ANCHOR_COUNT} CLEAR` : `${anchors}/${DAILY_ANCHOR_COUNT}`;
  const timeStr = formatTimeSeconds(state.elapsedTicks);

  const strip = state.anchorOutcomes
    .slice(0, DAILY_ANCHOR_COUNT)
    .map((o) => (o === 'shatter' ? '💥' : o === 'hyper' ? '⚡' : '●'))
    .join('');

  return [
    `Tether Drift ${dateLabel}`,
    `${status} • ${timeStr} • Score ${state.score}`,
    `⚡${state.hyperCount} Hyper • 💥${state.shatteredGates} Gates • ★${state.stars}`,
    strip,
  ].join('\n');
}
