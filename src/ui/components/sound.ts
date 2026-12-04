// Sound_Effects and the Sound_Toggle (game-feel Requirement 14). Every effect is synthesized with the
// Web Audio API from sound-plan.ts, so no sound file ships and nothing is fetched. The audio context is
// created only inside a user action: the toggle's click, or (after a reload with sound saved on) the
// first key press or tap. Nothing plays while sound is off or unavailable.
import { t } from "../../i18n/index.ts";
import type { Settings } from "../../services/app-state.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";
import type { Store } from "../store.ts";
import { FOOTSTEP_VARIANTS, MASTER_VOLUME, footstepVoices, toggleView, voicesFor } from "./sound-plan.ts";
import type { AnyEffectId, FootstepSurface, Voice } from "./sound-plan.ts";

type ContextConstructor = new () => AudioContext;

/** The browser's AudioContext, or undefined where Web Audio is missing. */
export function browserAudioContext(): ContextConstructor | undefined {
  const g = globalThis as { AudioContext?: ContextConstructor; webkitAudioContext?: ContextConstructor };
  return g.AudioContext ?? g.webkitAudioContext;
}

export interface SoundEngine {
  /** Create or resume the audio context. Call it only from a user action. False (and "unavailable") when it cannot start. */
  start(): boolean;
  /** Mirror the saved choice. Nothing plays while this is false. */
  setEnabled(on: boolean): void;
  isEnabled(): boolean;
  /** True once Web Audio is missing or the context failed to start. */
  isUnavailable(): boolean;
  /** True once an audio context exists. */
  hasContext(): boolean;
  play(effect: AnyEffectId): void;
  /** The audio context once it exists (Soundtrack spec, Requirement 6.2). */
  context(): AudioContext | null;
  /** Call `listener` each time a context is created. Returns the unsubscribe function. */
  onContext(listener: (ctx: AudioContext) => void): () => void;
  /** Send effects into the Soundtrack effects bus (and its limiter) instead of the destination; null restores it. */
  setOutput(pick: ((ctx: AudioContext) => AudioNode) | null): void;
  /** Play a list of voices (for example a footstep) with the same rules as `play`. */
  playVoices(voices: readonly Voice[]): void;
  subscribe(listener: () => void): () => void;
  /** After a reload with sound saved on, create the context on the first user action. */
  armOnGesture(target: Pick<Document, "addEventListener" | "removeEventListener">): void;
}

/** A buffer of white noise for one voice. */
function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.ceil(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playVoice(ctx: AudioContext, out: AudioNode, voice: Voice, base: number): void {
  const start = base + voice.at;
  const end = start + voice.dur;
  const level = ctx.createGain();
  // A short fade in, then an exponential fall to near silence at the end: no clicks.
  level.gain.setValueAtTime(0.0001, start);
  level.gain.linearRampToValueAtTime(voice.gain, start + Math.min(0.02, voice.dur / 4));
  level.gain.exponentialRampToValueAtTime(0.0001, end);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = voice.lowpass;
  filter.connect(level);
  level.connect(out);
  if (voice.kind === "noise") {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(ctx, voice.dur);
    source.connect(filter);
    source.start(start);
    source.stop(end);
    return;
  }
  const osc = ctx.createOscillator();
  osc.type = voice.wave;
  osc.frequency.setValueAtTime(voice.from, start);
  if (voice.to !== voice.from) osc.frequency.exponentialRampToValueAtTime(voice.to, end);
  osc.connect(filter);
  osc.start(start);
  osc.stop(end);
}

export function createSoundEngine(getConstructor: () => ContextConstructor | undefined = browserAudioContext): SoundEngine {
  let context: AudioContext | null = null;
  let enabled = false;
  let unavailable = false;
  const listeners = new Set<() => void>();
  const contextListeners = new Set<(ctx: AudioContext) => void>();
  let output: ((ctx: AudioContext) => AudioNode) | null = null;
  const notify = (): void => {
    for (const listener of [...listeners]) listener();
  };
  const fail = (): false => {
    context = null;
    unavailable = true;
    notify();
    return false;
  };

  const engine: SoundEngine = {
    start() {
      try {
        const Ctor = getConstructor();
        if (Ctor === undefined) return fail();
        const created = context === null;
        context ??= new Ctor();
        if (created) for (const listener of [...contextListeners]) listener(context);
        if (context.state === "suspended") {
          const resumed = context.resume();
          // A refused resume turns into "unavailable" instead of an unhandled rejection.
          if (resumed !== undefined) resumed.catch(() => void fail());
        }
        if (unavailable) {
          unavailable = false;
          notify();
        }
        return true;
      } catch {
        return fail();
      }
    },
    setEnabled(on) {
      if (enabled === on) return;
      enabled = on;
      notify();
    },
    isEnabled: () => enabled,
    isUnavailable: () => unavailable,
    hasContext: () => context !== null,
    play(effect) {
      engine.playVoices(voicesFor(effect));
    },
    context: () => context,
    onContext(listener) {
      contextListeners.add(listener);
      return () => contextListeners.delete(listener);
    },
    setOutput(pick) {
      output = pick;
    },
    playVoices(voices) {
      if (!enabled || unavailable || context === null) return;
      try {
        const ctx = context;
        const master = ctx.createGain();
        master.gain.value = MASTER_VOLUME;
        master.connect(output === null ? ctx.destination : output(ctx));
        const base = ctx.currentTime + 0.01;
        for (const voice of voices) playVoice(ctx, master, voice, base);
      } catch {
        // A failing effect never breaks the night; every moment also has text.
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    armOnGesture(target) {
      const onGesture = (): void => {
        if (context !== null || unavailable) {
          if (context !== null) off();
          return;
        }
        if (enabled && engine.start()) off();
      };
      const off = (): void => {
        target.removeEventListener("pointerdown", onGesture, true);
        target.removeEventListener("keydown", onGesture, true);
      };
      target.addEventListener("pointerdown", onGesture, true);
      target.addEventListener("keydown", onGesture, true);
    },
  };
  return engine;
}

/** The one engine of the page. */
export const sound: SoundEngine = createSoundEngine();

let stepCount = 0;
/** One footstep on a surface; the four variants rotate so steps do not repeat exactly (Requirement 6.2). */
export function playFootstep(surface: FootstepSurface): void {
  sound.playVoices(footstepVoices(surface, stepCount++ % FOOTSTEP_VARIANTS));
}

/**
 * Turn sound on or off from a user action (the toggle or the settings checkbox).
 * Turning on creates the audio context right here, in the click. If that fails the choice stays off.
 */
export function requestSound(on: boolean, update: (patch: Partial<Settings>) => void): boolean {
  if (on && !sound.start()) {
    announce(t("settings.announce.soundUnavailable"));
    return false;
  }
  sound.setEnabled(on);
  update({ soundOn: on });
  announce(t(on ? "settings.announce.soundOn" : "settings.announce.soundOff"));
  return true;
}

export interface SoundToggle {
  readonly element: HTMLButtonElement;
  render(): void;
}

/** The always-visible mute button: text "Sound on", "Sound off" or "Sound unavailable", with aria-pressed. */
export function createSoundToggle(options: { readonly store: Store; readonly update: (patch: Partial<Settings>) => void; readonly id: string }): SoundToggle {
  const element = h("button", { type: "button", class: "sound-toggle", id: options.id, "data-testid": "sound-toggle", "aria-pressed": "false" });
  function render(): void {
    const view = toggleView(options.store.getState().settings.soundOn, sound.isUnavailable());
    element.setAttribute("aria-pressed", String(view.pressed));
    element.textContent = t(view.textKey);
    element.dataset.state = view.textKey.slice("sound.toggle.".length);
  }
  element.addEventListener("click", () => {
    const turnOn = !(options.store.getState().settings.soundOn && !sound.isUnavailable());
    requestSound(turnOn, options.update);
    render();
  });
  render();
  return { element, render };
}
