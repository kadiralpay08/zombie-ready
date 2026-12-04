// Gamepad mapping for Walk_Mode (game feel round, step 4). Pure: no DOM, no Gamepad API objects.
// The standard layout: left stick axes 0 and 1, right stick axis 2, A = button 0, B = button 1,
// shoulders 4 and 5, triggers 6 and 7, d-pad 12 to 15.

export const PAD_DEADZONE = 0.4;
export const PAD_NUDGE_THRESHOLD = 0.6;

/** What one controller reports right now: stick axes and which buttons are down. */
export interface PadSnapshot {
  readonly axes: readonly number[];
  readonly buttons: readonly boolean[];
}

/** The edges of the last poll, so a held button fires once. */
export interface PadEdges {
  readonly search: boolean;
  readonly close: boolean;
  readonly nudge: -1 | 0 | 1;
}

export interface PadOutput {
  /** Held walking direction, like the arrow keys. */
  readonly dx: -1 | 0 | 1;
  readonly dz: -1 | 0 | 1;
  /** A trigger is down: walk faster, like Shift. */
  readonly run: boolean;
  /** Fired once per press. */
  readonly search: boolean;
  readonly close: boolean;
  readonly nudge: -1 | 0 | 1;
  /** Pass this back as `previous` on the next poll. */
  readonly edges: PadEdges;
}

export const NO_EDGES: PadEdges = { search: false, close: false, nudge: 0 };

const axis = (a: readonly number[], i: number): number => {
  const v = a[i];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
};
const down = (b: readonly boolean[], i: number): boolean => b[i] === true;
const sign = (n: number): -1 | 0 | 1 => (n > 0 ? 1 : n < 0 ? -1 : 0);

/** Map one poll to walking, run, search, close and the view nudge. Pure and deterministic. */
export function mapGamepad(pad: PadSnapshot, previous: PadEdges = NO_EDGES): PadOutput {
  const sx = axis(pad.axes, 0);
  const sz = axis(pad.axes, 1);
  let dx = sign(down(pad.buttons, 15) ? 1 : 0) - sign(down(pad.buttons, 14) ? 1 : 0);
  let dz = sign(down(pad.buttons, 13) ? 1 : 0) - sign(down(pad.buttons, 12) ? 1 : 0);
  if (dx === 0) dx = Math.abs(sx) >= PAD_DEADZONE ? sign(sx) : 0;
  if (dz === 0) dz = Math.abs(sz) >= PAD_DEADZONE ? sign(sz) : 0;
  const rx = axis(pad.axes, 2);
  const stick: -1 | 0 | 1 = Math.abs(rx) >= PAD_NUDGE_THRESHOLD ? sign(rx) : 0;
  const shoulder: -1 | 0 | 1 = down(pad.buttons, 4) ? -1 : down(pad.buttons, 5) ? 1 : 0;
  const want: -1 | 0 | 1 = shoulder !== 0 ? shoulder : stick;
  const search = down(pad.buttons, 0);
  const close = down(pad.buttons, 1);
  const edges: PadEdges = { search, close, nudge: want };
  return {
    dx: dx as -1 | 0 | 1,
    dz: dz as -1 | 0 | 1,
    run: down(pad.buttons, 6) || down(pad.buttons, 7),
    search: search && !previous.search,
    close: close && !previous.close,
    nudge: want !== 0 && want !== previous.nudge ? want : 0,
    edges,
  };
}
