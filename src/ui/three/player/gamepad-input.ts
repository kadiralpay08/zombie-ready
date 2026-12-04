// Controller input for Walk_Mode (game feel round, step 4): the browser Gamepad API, no dependency.
// It polls only while this object lives (Walk_Mode is active) and a controller is connected, on a
// short timer, so an idle game with no controller costs nothing.
import { NO_EDGES, mapGamepad } from "../../../sim/gamepad.ts";
import type { PadEdges, PadOutput } from "../../../sim/gamepad.ts";
import { t } from "../../../i18n/index.ts";
import { toast } from "../../components/hud-toast.ts";

const POLL_MS = 33;
/** The "Controller connected" toast shows once per page session. */
let told = false;

export interface GamepadHandlers {
  /** Every poll: the held direction and run state, and the edges of this poll. */
  onPoll(out: PadOutput): void;
  /** The controller went away: let go of everything. */
  onLost(): void;
}

export interface GamepadInput {
  dispose(): void;
}

function firstPad(): Gamepad | null {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return null;
  for (const pad of navigator.getGamepads()) if (pad !== null && pad.connected) return pad;
  return null;
}

export function createGamepadInput(handlers: GamepadHandlers): GamepadInput {
  let timer: ReturnType<typeof setInterval> | null = null;
  let edges: PadEdges = NO_EDGES;
  let disposed = false;

  function poll(): void {
    const pad = firstPad();
    if (pad === null) {
      stop();
      return;
    }
    const out = mapGamepad({ axes: pad.axes, buttons: pad.buttons.map((b) => b.pressed) }, edges);
    edges = out.edges;
    handlers.onPoll(out);
  }
  function start(): void {
    if (disposed || timer !== null) return;
    if (!told) {
      told = true;
      toast(t("walk.pad.connected"));
    }
    timer = setInterval(poll, POLL_MS);
  }
  function stop(): void {
    if (timer === null) return;
    clearInterval(timer);
    timer = null;
    edges = NO_EDGES;
    handlers.onLost();
  }
  const onConnect = (): void => start();
  const onDisconnect = (): void => {
    if (firstPad() === null) stop();
  };
  window.addEventListener("gamepadconnected", onConnect);
  window.addEventListener("gamepaddisconnected", onDisconnect);
  if (firstPad() !== null) start();
  return {
    dispose() {
      disposed = true;
      window.removeEventListener("gamepadconnected", onConnect);
      window.removeEventListener("gamepaddisconnected", onDisconnect);
      if (timer !== null) clearInterval(timer);
      timer = null;
      handlers.onLost();
    },
  };
}
