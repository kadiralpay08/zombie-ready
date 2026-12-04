// The Quality_Controller, UI side (Requirement 56, design "Adaptive quality"). House_3D tells it
// about every frame it renders and about every break in the frame chain; it feeds those to the
// pure warm-up sampler of src/sim/quality.ts, and when a Warm_Up_Window closes it asks
// nextQualityLevel for the next level and applies it through the House_3D it is bound to.
//
// One quality system (lanes.md rule 10): this is the only code that measures frames and picks the
// Quality_Level. Anything else that depends on the level (the art pass's Post_Pipeline, the
// Scene_Mirror, the "Try 3D again" UI) reads `level` and subscribes with `onChange`.
//
// It never asks for a frame, so under reduced motion, with no Ambient_Loop running, a window may
// never fill and the level stays `high` (Requirement 56.16). The level is session-only: it is kept
// in memory and never written to Storage or an export (Requirement 56.12).
//
// No three.js and no DOM here: the module is plain logic over callbacks, so it is tested in Node.
import { EMPTY_WARM_UP, QUALITY_HOLD_KEY, addFrame, nextQualityLevel, parseQualityHold, windowReady } from "../../sim/quality.ts";
import type { QualityHold, QualityLevel, ThreeQualityLevel, WarmUp } from "../../sim/quality.ts";

/** What a House_3D gives the controller: apply a level within the current frame and draw once. */
export interface QualityTarget {
  applyQuality(level: ThreeQualityLevel): void;
}

export type QualityListener = (level: QualityLevel, previous: QualityLevel) => void;

export interface QualityController {
  /** The current Quality_Level; `simple` after a step to Simple or a Context_Loss. */
  readonly level: QualityLevel;
  /** True while a Warm_Up_Window is open and frames are measured. */
  readonly measuring: boolean;
  /** The Quality_Hold in force, or null. */
  readonly hold: QualityHold | null;
  /** Bind the House_3D that renders now; returns the unbind function for its dispose. */
  bind(target: QualityTarget): () => void;
  /** After every frame House_3D renders in its animation-frame loop. */
  rendered(t: number, running: boolean, visible: boolean): void;
  /** The Render_Scheduler went to `idle` or `once`, or the visibility changed: no interval spans it. */
  gap(): void;
  /**
   * House_3D starts again: "Try 3D again", or "3D" picked in the Graphics_Setting while Simple
   * (Requirement 56.5). Re-reads the Quality_Hold, sets `high` (or the held level) and opens a window.
   */
  restart(): void;
  /** Context_Loss (Requirement 56.14): `simple`, and no window until `restart`. */
  contextLost(): void;
  /** Called after every level change. Returns the unsubscribe function. */
  onChange(listener: QualityListener): () => void;
}

export interface QualityControllerOptions {
  /** Reads the Quality_Hold; by default `zr-quality-test` from sessionStorage. */
  readonly readHold?: () => QualityHold | null;
}

/** The Quality_Hold from sessionStorage (Requirement 56.13). Missing storage or a bad value gives null. */
export function readSessionQualityHold(): QualityHold | null {
  try {
    return parseQualityHold(globalThis.sessionStorage?.getItem(QUALITY_HOLD_KEY) ?? null);
  } catch {
    return null;
  }
}

export function createQualityController(options: QualityControllerOptions = {}): QualityController {
  const readHold = options.readHold ?? readSessionQualityHold;
  const listeners = new Set<QualityListener>();
  let hold: QualityHold | null = null;
  let level: QualityLevel = "high";
  let measuring = false;
  let warm: WarmUp = EMPTY_WARM_UP;
  let target: QualityTarget | null = null;
  // With a `frameMs` hold every sample takes that value: the sampler sees a clock that moves by
  // exactly `frameMs` per rendered frame, so each chained interval is `frameMs`.
  let fakeClock = 0;

  function setLevel(next: QualityLevel): void {
    if (next === level) return;
    const previous = level;
    level = next;
    for (const listener of [...listeners]) listener(next, previous);
  }

  function open(): void {
    warm = EMPTY_WARM_UP;
    fakeClock = 0;
  }

  function start(): void {
    hold = readHold();
    open();
    measuring = hold?.hold === undefined;
    setLevel(hold?.hold ?? "high");
  }

  function close(): void {
    const next = nextQualityLevel(warm.samples, level);
    open();
    if (next === level) {
      // Fast enough: stop measuring for the rest of the page session (Requirement 56.7).
      measuring = false;
      return;
    }
    if (next === "simple") {
      measuring = false;
      setLevel("simple");
      return;
    }
    // medium or low: apply within this frame, draw once, then measure again.
    setLevel(next);
    target?.applyQuality(next);
  }

  start();

  return {
    get level() {
      return level;
    },
    get measuring() {
      return measuring;
    },
    get hold() {
      return hold;
    },
    bind(next) {
      target = next;
      return () => {
        if (target === next) target = null;
      };
    },
    rendered(t, running, visible) {
      if (!measuring || level === "simple") return;
      const frameMs = hold?.frameMs;
      let time = t;
      if (frameMs !== undefined) {
        fakeClock += frameMs;
        time = fakeClock;
      }
      warm = addFrame(warm, { kind: "rendered", t: time, running, visible });
      if (windowReady(warm)) close();
    },
    gap() {
      if (measuring) warm = addFrame(warm, { kind: "gap" });
    },
    restart() {
      start();
    },
    contextLost() {
      measuring = false;
      open();
      setLevel("simple");
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
