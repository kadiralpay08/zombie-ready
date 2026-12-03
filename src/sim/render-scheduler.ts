// Render_Scheduler: decides whether House_3D renders a frame and whether to ask for the next one.
// Pure state machine with the modes idle, once and running (Requirements 46.1 to 46.6, 15.5, 15.11).
//
// The one animation-frame loop in src/ui feeds every input here, plus a "frame" input on each
// animation-frame callback, and only draws when the step says `render`. A step's `requestNext`
// says whether a frame callback should be pending after this step.

/** idle: no frame wanted. once: one frame owed. running: one frame per display frame. */
export type SchedulerMode = "idle" | "once" | "running";

export type SchedulerInput =
  | "invalidate" // a Scene_State change, a resize, a look change or a context change
  | "animationStart"
  | "animationEnd"
  | "ambientOn"
  | "ambientOff"
  | "hidden"
  | "visible"
  | "reducedMotionOn"
  | "reducedMotionOff"
  | "frame"; // an animation-frame callback arrived

export interface SchedulerState {
  readonly mode: SchedulerMode;
  /** Running one-shot animations: Camera_Pan, View_Drag, spring-back, reactions, Walk_In, Star_Pop, Screen_Shake. */
  readonly animations: number;
  /** An Ambient_Loop wants to run (weather Particles, fog drift, idle bob, sway, flicker, Turntable_Turn). */
  readonly ambient: boolean;
}

/** The environment after the input: reduced motion, and whether the document and the House_View screen are both visible. */
export interface SchedulerContext {
  readonly reduced: boolean;
  readonly visible: boolean;
}

export interface SchedulerStep {
  readonly state: SchedulerState;
  readonly render: boolean;
  readonly requestNext: boolean;
}

export const INITIAL_SCHEDULER: SchedulerState = { mode: "idle", animations: 0, ambient: false };

/** True while something must draw every display frame. Ambient_Loops never count under reduced motion. */
function continuous(s: SchedulerState, ctx: SchedulerContext): boolean {
  return ctx.visible && (s.animations > 0 || (s.ambient && !ctx.reduced));
}

function settle(s: SchedulerState, ctx: SchedulerContext, owe: boolean): SchedulerStep {
  if (!ctx.visible) return { state: { ...s, mode: "idle" }, render: false, requestNext: false };
  const mode: SchedulerMode = continuous(s, ctx) ? "running" : owe ? "once" : s.mode === "idle" ? "idle" : s.mode;
  return { state: { ...s, mode }, render: false, requestNext: mode !== "idle" };
}

export function step(state: SchedulerState, input: SchedulerInput, ctx: SchedulerContext): SchedulerStep {
  switch (input) {
    case "frame": {
      if (!ctx.visible || state.mode === "idle") return { state: { ...state, mode: "idle" }, render: false, requestNext: false };
      const keepGoing = continuous(state, ctx);
      return { state: { ...state, mode: keepGoing ? "running" : "idle" }, render: true, requestNext: keepGoing };
    }
    case "invalidate":
    case "visible":
    case "reducedMotionOn":
    case "reducedMotionOff":
      // Each of these changes what is on screen, so one frame is owed (Requirements 46.3, 46.6).
      return settle(state, ctx, true);
    case "hidden":
      return { state: { ...state, mode: "idle" }, render: false, requestNext: false };
    case "animationStart":
      return settle({ ...state, animations: state.animations + 1 }, ctx, true);
    case "animationEnd": {
      // One more frame shows the settled end state of the animation.
      const next = { ...state, animations: Math.max(0, state.animations - 1) };
      return settle(next, ctx, state.animations > 0);
    }
    case "ambientOn":
      return settle({ ...state, ambient: true }, ctx, !ctx.reduced && !state.ambient);
    case "ambientOff":
      return settle({ ...state, ambient: false }, ctx, false);
  }
}
