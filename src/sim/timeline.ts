// Timeline_Track geometry: the position of an hour on the 0 to 72 track and the lanes that
// keep close markers apart (Requirements 10.1, 10.12, 10.14). The Dawn_Mix lives in
// src/sim/lighting.ts (Lane A). Pure: no DOM, deterministic.

/** The track spans the scenario's 72 hours. */
export const TRACK_HOURS = 72;

/** The hours labeled under the track (Requirement 10.2). */
export const TRACK_LABEL_HOURS: readonly number[] = [0, 24, 48, 72];

/**
 * Position of an hour as a percentage of the track: clamp(hour / 72) × 100. Nondecreasing,
 * 0 at hour 0, 100 at hour 72, never outside [0, 100]; a non-number counts as hour 0.
 */
export function hourPosition(hour: number): number {
  if (Number.isNaN(hour)) return 0;
  const ratio = Math.min(1, Math.max(0, hour / TRACK_HOURS));
  return ratio * 100;
}

/**
 * The lane (0, 1, 2, ...) of each marker, in input order. Markers are placed from left to right
 * (ties keep input order) in the lowest lane whose last marker sits at least `minGapPercent`
 * to the left, so two markers in one lane are never closer than the gap and never overlap.
 * A marker width of w px on a track of W px needs a gap of (w / W) × 100 percent.
 */
export function assignLanes(markers: readonly { hour: number }[], minGapPercent: number): number[] {
  const gap = Number.isFinite(minGapPercent) && minGapPercent > 0 ? minGapPercent : 0;
  const order = markers.map((m, i) => ({ i, pos: hourPosition(m.hour) })).sort((a, b) => a.pos - b.pos || a.i - b.i);
  const laneEnds: number[] = [];
  const lanes = new Array<number>(markers.length).fill(0);
  for (const { i, pos } of order) {
    let lane = laneEnds.findIndex((end) => pos - end >= gap && (gap > 0 || pos > end));
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(pos);
    } else {
      laneEnds[lane] = pos;
    }
    lanes[i] = lane;
  }
  return lanes;
}

/** The number of lanes a lane assignment uses (0 for no markers). */
export function laneCount(lanes: readonly number[]): number {
  return lanes.length === 0 ? 0 : Math.max(...lanes) + 1;
}
