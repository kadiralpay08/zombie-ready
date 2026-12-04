// The Soundtrack controller (soundtrack spec, Requirements 7 and 8): it joins the sound engine's audio
// context, the Mixer, the Music_Scheduler and the Ambience, and keeps them in step with the Sound_Toggle,
// the Music_Toggle, the Music_Volume, the screen and the document's visibility. It never creates the
// audio context itself: the engine does, in the Sound_Toggle click or at the First_Gesture.
import type { ThreatId } from "../../model/threat.ts";
import { musicSettings } from "../../services/app-state.ts";
import type { Settings } from "../../services/app-state.ts";
import type { AmbienceCue } from "../../sim/music-ambience.ts";
import { thunderDelay } from "../../sim/music-ambience.ts";
import { MASTER_FADE_SECONDS, VOLUME_RAMP_SECONDS, musicBusGain } from "../../sim/music-mix.ts";
import type { ThemeId } from "../../sim/music.ts";
import type { AnyEffectId } from "../components/sound-plan.ts";
import { createAmbience } from "./ambience.ts";
import type { AmbiencePlayer } from "./ambience.ts";
import { createMixer } from "./mixer.ts";
import type { BusId, Mixer } from "./mixer.ts";
import { createMusicScheduler } from "./scheduler.ts";
import type { IntervalTimers, MusicScheduler } from "./scheduler.ts";

/** What the Soundtrack needs from the sound engine of sound.ts. */
export interface EngineLike {
  context(): AudioContext | null;
  onContext(listener: (ctx: AudioContext) => void): () => void;
  isEnabled(): boolean;
  subscribe(listener: () => void): () => void;
  setOutput(pick: ((ctx: AudioContext) => AudioNode) | null): void;
  play(effect: AnyEffectId): void;
}

export interface VisibilityLike {
  readonly hidden: boolean;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
}

export interface SoundtrackOptions {
  readonly engine: EngineLike;
  readonly getSettings: () => Settings;
  readonly subscribeSettings: (listener: () => void) => () => void;
  readonly doc?: VisibilityLike;
  readonly seed: number;
  readonly timers?: IntervalTimers;
  readonly setTimeout?: (fn: () => void, ms: number) => unknown;
}

export interface SoundtrackSnapshot {
  readonly context: "none" | AudioContextState;
  /** The theme the screen asks for. */
  readonly wantedTheme: ThemeId | null;
  /** The theme the scheduler plays, or null when the music is silent. */
  readonly theme: ThemeId | null;
  readonly ambience: ThreatId | null;
  readonly fridgeOn: boolean;
  readonly mood: number;
  readonly buses: Readonly<Record<BusId, number>> | null;
  readonly notes: number;
  readonly effects: readonly string[];
  readonly cues: readonly AmbienceCue[];
}

export interface Soundtrack {
  setTheme(theme: ThemeId | null): void;
  /** The Ambience Threat (on the Night_Stage) or null. `fridgeOn` false keeps a power-outage hum off. */
  setAmbience(threat: ThreatId | null, fridgeOn?: boolean): void;
  setMood(mood: number): void;
  cue(cue: AmbienceCue): void;
  /** A Lightning_Flash event happened: thunder follows 0.6 to 1.6 seconds later (Requirement 5.4). */
  lightning(): void;
  /** Play an effect through the engine (silent while Sound is off). */
  effect(id: AnyEffectId): void;
  snapshot(): SoundtrackSnapshot;
  dispose(): void;
}

export function createSoundtrack(options: SoundtrackOptions): Soundtrack {
  const { engine, getSettings, seed } = options;
  const later = options.setTimeout ?? ((fn: () => void, ms: number) => globalThis.setTimeout(fn, ms));
  let theme: ThemeId | null = null;
  let ambienceThreat: ThreatId | null = null;
  let fridge = true;
  let mood = 0;
  let thunders = 0;
  const effects: string[] = [];

  let ctx: AudioContext | null = null;
  let mixer: Mixer | null = null;
  let music: MusicScheduler | null = null;
  let ambience: AmbiencePlayer | null = null;

  function attach(context: AudioContext): void {
    if (ctx === context) return;
    ctx = context;
    try {
      mixer = createMixer(context);
      const m = mixer;
      engine.setOutput(() => m.effects);
      music = createMusicScheduler({ ctx: context, out: m.music, seed, getMood: () => mood, timers: options.timers });
      ambience = createAmbience({ ctx: context, out: m.ambience, cueOut: m.effects, timers: options.timers });
    } catch {
      // A failing graph leaves the effects on their own path; every moment also has text.
      mixer = null;
      music = null;
      ambience = null;
      engine.setOutput(null);
    }
  }

  const hidden = (): boolean => options.doc?.hidden === true;

  function sync(): void {
    const context = engine.context();
    if (context === null) return;
    attach(context);
    if (mixer === null || music === null || ambience === null) return;
    const audible = engine.isEnabled() && !hidden();
    const { musicOn, musicVolume } = musicSettings(getSettings());
    mixer.setBus("master", audible ? 1 : 0, MASTER_FADE_SECONDS);
    const musicWanted = audible && musicOn && musicVolume > 0 && theme !== null;
    if (musicWanted && theme !== null) {
      music.play(theme);
      mixer.setBus("music", musicBusGain(musicVolume), VOLUME_RAMP_SECONDS);
    } else {
      mixer.setBus("music", 0, MASTER_FADE_SECONDS);
      music.stop(MASTER_FADE_SECONDS);
    }
    ambience.set(audible ? ambienceThreat : null, { fridgeOn: fridge });
    // Requirement 7.5: suspend while hidden, resume when visible with Sound on.
    try {
      if (hidden() && context.state === "running") void context.suspend().catch(() => undefined);
      else if (!hidden() && engine.isEnabled() && context.state === "suspended") void context.resume().catch(() => undefined);
    } catch {
      // Some browsers refuse; the master gain already silences everything.
    }
  }

  const offContext = engine.onContext(() => sync());
  const offEngine = engine.subscribe(() => sync());
  const offSettings = options.subscribeSettings(() => sync());
  const onVisibility = (): void => sync();
  options.doc?.addEventListener("visibilitychange", onVisibility);
  sync();

  return {
    setTheme(next) {
      if (theme === next) return;
      theme = next;
      sync();
    },
    setAmbience(threat, fridgeOn = true) {
      if (ambienceThreat === threat && fridge === fridgeOn) return;
      ambienceThreat = threat;
      fridge = fridgeOn;
      sync();
    },
    setMood(next) {
      mood = Math.min(1, Math.max(0, next));
    },
    cue(cue) {
      if (cue === "fridgeOff") fridge = false;
      if (!engine.isEnabled() || hidden() || ambience === null) return;
      if (cue === "rumble" && ambienceThreat === null) return;
      ambience.cue(cue);
    },
    lightning() {
      const delay = thunderDelay(seed, thunders);
      thunders += 1;
      later(() => engine.play("thunder"), delay * 1000);
    },
    effect(id) {
      if (engine.isEnabled() && engine.context() !== null) effects.push(id);
      engine.play(id);
    },
    snapshot: () => ({
      context: ctx === null ? "none" : ctx.state,
      wantedTheme: theme,
      theme: music?.current() ?? null,
      ambience: ambience?.current() ?? null,
      fridgeOn: ambience?.fridgeOn() ?? false,
      mood,
      buses: mixer?.targets() ?? null,
      notes: music?.notesScheduled() ?? 0,
      effects: [...effects],
      cues: [...(ambience?.cuesPlayed() ?? [])],
    }),
    dispose() {
      offContext();
      offEngine();
      offSettings();
      options.doc?.removeEventListener("visibilitychange", onVisibility);
      music?.dispose();
      ambience?.dispose();
      mixer?.dispose();
      engine.setOutput(null);
    },
  };
}
