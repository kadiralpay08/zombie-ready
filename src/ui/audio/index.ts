// The Soundtrack's public API (soundtrack spec): `mountSoundtrack` for the app shell, `onLightning`
// for the Night_Stage and House_3D, and `playFootstep` for Walk_Mode. Nothing here creates an audio
// context: the sound engine does, in the Sound_Toggle click or at the First_Gesture (Requirement 7.1).
import type { Session } from "../context.ts";
import { playFootstep, sound } from "../components/sound.ts";
import type { Store } from "../store.ts";
import { createCueWatcher } from "./cues.ts";
import { createSoundtrack } from "./soundtrack.ts";
import type { Soundtrack, SoundtrackSnapshot } from "./soundtrack.ts";

export { playFootstep };
export type { FootstepSurface } from "../components/sound-plan.ts";

let active: Soundtrack | null = null;

declare global {
  interface Window {
    /** Development only: the Soundtrack's state for the e2e tests and the Sound_Board. */
    __zombieAudio?: { snapshot(): SoundtrackSnapshot };
  }
}

export interface MountOptions {
  readonly store: Store;
  readonly session: Session;
  readonly main: HTMLElement;
  readonly seed: number;
}

/** Start the Soundtrack for the app: music per screen, Ambience on the Night_Stage, and the Cue_Watcher. */
export function mountSoundtrack(options: MountOptions): Soundtrack {
  const track = createSoundtrack({
    engine: sound,
    getSettings: () => options.store.getState().settings,
    subscribeSettings: (listener) => options.store.subscribe(listener),
    doc: document,
    seed: options.seed,
  });
  createCueWatcher({ main: options.main, doc: document, session: options.session, track, subscribe: (l) => options.store.subscribe(l) });
  active = track;
  if (import.meta.env.DEV) window.__zombieAudio = { snapshot: () => track.snapshot() };
  return track;
}

/** A Lightning_Flash event happened: thunder rumbles 0.6 to 1.6 seconds later (Requirement 5.4). */
export function onLightning(): void {
  active?.lightning();
}
