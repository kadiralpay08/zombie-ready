// The Cue_Watcher (soundtrack spec, Requirements 4.1, 5 and 6.3 to 6.5). It reads which screen is on
// display and what the Night_Stage shows, from the DOM of #main and from the night's run, and tells the
// Soundtrack what to play. Other screens opt in without new wiring: a visible `data-music-theme`
// element picks the theme, and a control with `data-sound` plays that effect when activated.
import type { ThreatId } from "../../model/threat.ts";
import { ambienceCueFor, fridgeRunning } from "../../sim/music-ambience.ts";
import { isThemeId, nightMood, themeForScreen } from "../../sim/music.ts";
import type { NightOutcome, ThemeId } from "../../sim/music.ts";
import { cardsOf } from "../../sim/night.ts";
import type { NightCard } from "../../sim/night.ts";
import type { Session } from "../context.ts";
import { GAME_EFFECT_IDS, SOUND_EFFECT_IDS } from "../components/sound-plan.ts";
import type { AnyEffectId } from "../components/sound-plan.ts";
import type { Soundtrack } from "./soundtrack.ts";

/** The stamp lands a moment after the card (the `stamp--thunk` animation). */
export const STAMP_DELAY_MS = 250;

export interface CueWatcherOptions {
  /** The app's #main element. */
  readonly main: HTMLElement;
  readonly doc: Document;
  readonly session: Session;
  readonly track: Soundtrack;
  /** A store subscription, so state changes without DOM changes are seen too. */
  readonly subscribe: (listener: () => void) => () => void;
}

export interface CueWatcher {
  /** Read the page now (the observers call it once per microtask). */
  observe(): void;
  dispose(): void;
}

/** The screen id of the screen in #main: `aria-labelledby="night-title"` gives "night". */
export function screenIdOf(main: ParentNode): string | null {
  const screen = main.querySelector(":scope > .screen, :scope > section, :scope > div");
  const label = screen?.getAttribute("aria-labelledby") ?? null;
  return label === null ? null : label.replace(/-title$/, "");
}

/** A visible element that names its own theme, for screens of other lanes (the Title_Screen, the Finale). */
function themeOverride(doc: Document): ThemeId | null {
  for (const el of doc.querySelectorAll<HTMLElement>("[data-music-theme]")) {
    const value = el.dataset.musicTheme;
    if (isThemeId(value) && el.isConnected && el.closest("[hidden]") === null) return value;
  }
  return null;
}

const EFFECT_IDS: readonly string[] = [...SOUND_EFFECT_IDS, ...GAME_EFFECT_IDS];
const isEffect = (value: string | undefined): value is AnyEffectId => value !== undefined && EFFECT_IDS.includes(value);

interface NightView {
  readonly key: string;
  readonly card: NightCard | null;
  readonly meter: number;
  readonly hour: number;
  readonly threat: ThreatId;
  readonly shownEventIds: readonly string[];
}

function nightView(session: Session): NightView | null {
  const run = session.run;
  if (run === null) return null;
  const cards = cardsOf(run.currentRun);
  const shown = cards.slice(0, run.revealed);
  const card = shown[shown.length - 1] ?? null;
  const meter = card === null ? 100 : card.kind === "event" ? card.event.meterAfter : card.decision.meterAfter;
  const hour = card === null ? 0 : card.kind === "event" ? card.event.hour : card.decision.hour;
  const key = card === null ? "start" : `${run.revealed}:${card.kind}:${hour}`;
  const shownEventIds = shown.flatMap((c) => (c.kind === "event" ? [c.event.eventId] : []));
  return { key, card, meter, hour, threat: run.baseline.threat, shownEventIds };
}

export function createCueWatcher(options: CueWatcherOptions): CueWatcher {
  const { main, doc, session, track } = options;
  let queued = false;
  let lastCardElement: Element | null = null;
  let lastKey: string | null = null;
  let lastMeter: number | null = null;
  let lastRun: unknown = null;

  function observe(): void {
    queued = false;
    const screen = screenIdOf(main);
    const night = screen === "night" ? nightView(session) : null;
    const ending = main.querySelector("#night-outcome") !== null;
    const outcome: NightOutcome = session.run?.result.outcome ?? null;
    // The Night_Stage ends on the finale theme as soon as the night's last line shows.
    const theme = themeOverride(doc) ?? (screen === "night" && ending ? themeForScreen("result", outcome) : screen === null ? null : themeForScreen(screen, outcome));
    track.setTheme(theme);

    if (night === null) {
      track.setAmbience(null);
      lastCardElement = null;
      lastKey = null;
      lastMeter = null;
      return;
    }
    if (session.run !== lastRun) {
      lastRun = session.run;
      lastMeter = null;
      lastKey = null;
    }
    track.setMood(nightMood(night.meter, night.hour));
    track.setAmbience(night.threat, night.threat !== "powerOutage" || fridgeRunning(night.threat, night.shownEventIds));

    const cardElement = main.querySelector("#cards > li.card, [data-testid='card-mount'] > li");
    if (cardElement !== null && cardElement !== lastCardElement) {
      lastCardElement = cardElement;
      track.effect("cardFlip");
    }
    if (night.key !== lastKey) {
      const isNew = lastKey !== null || night.card !== null;
      lastKey = night.key;
      if (isNew && night.card?.kind === "event") {
        const eventId = night.card.event.eventId;
        globalThis.setTimeout(() => track.effect("stamp"), STAMP_DELAY_MS);
        const cue = ambienceCueFor(night.threat, eventId);
        if (cue !== null) track.cue(cue);
      }
      if (lastMeter !== null && night.meter < lastMeter) track.effect("drip");
    }
    lastMeter = night.meter;
  }

  const schedule = (): void => {
    if (queued) return;
    queued = true;
    queueMicrotask(observe);
  };

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      // A Decision_Card turns `data-state="correct"` when the answer is right (Requirement 6.4).
      if (r.type === "attributes" && r.target instanceof HTMLElement && r.target.dataset.state === "correct" && r.target.matches("li.card")) track.effect("sparkle");
    }
    schedule();
  });
  observer.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state", "data-room"] });
  const offStore = options.subscribe(schedule);

  const onClick = (event: Event): void => {
    const target = event.target instanceof Element ? event.target : null;
    if (target === null) return;
    const named = target.closest<HTMLElement>("[data-sound]");
    if (named !== null && isEffect(named.dataset.sound)) {
      track.effect(named.dataset.sound);
      return;
    }
    // Grabbing an item in the Go_Bag_Game (Requirement 6.4).
    if (target.closest(".gobag__item") !== null) track.effect("bagPop");
  };
  doc.addEventListener("click", onClick, true);
  observe();

  return {
    observe,
    dispose() {
      observer.disconnect();
      offStore();
      doc.removeEventListener("click", onClick, true);
    },
  };
}
