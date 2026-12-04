// The Supplies_Hunt (showtime tasks 5.14 to 5.17): the mode choice, Real_House_Mode, Wicks_House_Mode, the
// Family_Meeting and the Shopping_List. The house is the HouseView's Scene_Panel (3D or Simple); every room
// and Search_Spot also has a DOM button that does the same thing, so nothing depends on the picture.
// The rules are in src/sim/hunt.ts and src/sim/wicks-house.ts; this file holds only the screen.
import { bundledSpotIndex } from "../../data/catalogs.ts";
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { MEETING_ITEM_IDS } from "../../data/loaders/search-spots.loader.ts";
import { t } from "../../i18n/index.ts";
import { itemApplies } from "../../model/applicability.ts";
import { isBooleanItemId, setHas } from "../../model/inventory.ts";
import type { Inventory } from "../../model/inventory.ts";
import { PLAN_NOTE_MAX_LENGTH, isPlanItemId, setPlanItem, setPlanNote } from "../../model/plan.ts";
import { THREAT_IDS } from "../../model/threat.ts";
import { displayWater, displayWaterNeeded, unitToGallons } from "../../model/units.ts";
import { checkCount } from "../../model/validation.ts";
import {
  applicablePhysicalItems,
  finishHunt,
  heldAmount,
  huntProgress,
  isCountedItem,
  needQuantity,
  offeredSpots,
  shoppingGroups,
  shoppingList,
  spotCounts,
} from "../../sim/hunt.ts";
import { buildSceneState } from "../../sim/scene.ts";
import type { AvatarReaction, SceneAvatar, SceneHousehold, WickExpression } from "../../sim/scene.ts";
import { HUNT_CLOCK_SECONDS, allTaken, applyTake, emptyPractice, hiddenIn, wicksHouseLayout, wicksResult, wicksRoomsSearched } from "../../sim/wicks-house.ts";
import type { WicksLayout } from "../../sim/wicks-house.ts";
import { sound } from "../components/sound.ts";
import { closeOnEscape, countUp, createBag, createBanner, createMeter, createPrompt, createToaster, createWick, dropIntoCounter, floatMark, huntStamp, onList, reducedMotion, trapFocus, wickLine } from "../components/hunt.ts";
import { sharedHouseView } from "../components/house-view.ts";
import type { WalkHost } from "../three/player/walk-host.ts";
import type { WalkMode } from "../three/player/walk-mode.ts";

import { sourceLinks } from "../components/sources.ts";
import type { Screen, ScreenContext } from "../context.ts";
import { h } from "../dom.ts";
import { unitWord } from "../format.ts";
import { stamp } from "../identity.ts";
import { announce } from "../live-region.ts";
import { withHuntAnswer } from "../store.ts";

type Step = "mode" | "real" | "wick" | "result" | "complete" | "meeting" | "shopping";

/** Session memory of the hunt (Requirement 40.8): a reload starts at the mode choice, the saved answers stay. */
interface HuntSession {
  step: Step;
  room: StageRoomId;
  spot: string | null;
  round: number;
  layout: WicksLayout | null;
  taken: Map<string, number>;
  opened: Set<string>;
  practice: Inventory;
  leftMs: number;
  timed: boolean;
  meeting: number;
  line: number;
  /** How many unanswered items the last "Finish the hunt" marked Not sure. */
  markedUnsure: number;
}

const fresh = (): HuntSession => ({
  step: "mode",
  room: "kitchen",
  spot: null,
  round: 1,
  layout: null,
  taken: new Map(),
  opened: new Set(),
  practice: emptyPractice(),
  leftMs: HUNT_CLOCK_SECONDS * 1000,
  timed: false,
  meeting: 0,
  line: 0,
  markedUnsure: 0,
});
let hs: HuntSession = fresh();

/** Forget the session memory (a new page load does this by itself). */
export function resetHuntSession(): void {
  hs = fresh();
}

/** Open the Shopping_List or the mode choice from outside the screen (the Result invitation, the Quick_List). */
export function setHuntStep(step: Step): void {
  hs.step = step;
}

const SPOT_SOUND: Readonly<Record<string, "cupboard" | "drawer">> = {
  pantry: "cupboard",
  hallCloset: "cupboard",
  medicineCabinet: "cupboard",
  underSink: "cupboard",
  blanketBasket: "cupboard",
  basementShelves: "cupboard",
  gardenShed: "cupboard",
};

const fmtTime = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** The individual-needs part of the kit page; every other physical item is a kit basic (docs/official-guidance.md). */
const INDIVIDUAL_NEEDS = new Set(["soapOrSanitizer", "spareGlasses", "infantSupplies", "petFoodAndWater", "cash", "importantDocuments", "blankets", "changeOfClothes"]);

/** How often the hunt checks the 3D house for Walk_Mode (ms), and how many times at most. */
const WALK_RETRY_MS = 300;
const WALK_RETRY_MAX = 200;

export function huntScreen(ctx: ScreenContext): Screen {
  const { store, catalogs } = ctx;
  const index = bundledSpotIndex();
  const view = sharedHouseView(store.getState().settings.graphics);
  const root = h("section", { class: "screen hunt", "aria-labelledby": "hunt-title" });
  // The app masthead holds the steps and the notice, so it can be far taller than the hunt's default offset.
  // The rooms panel and Wick's bubble read its real height from --hunt-masthead-h, so nothing starts under it.
  const masthead = document.querySelector<HTMLElement>(".masthead");
  const gate = document.getElementById("nav-gate");
  // The app bar's visible bottom: the bar itself, or the gate line under it when a step is locked (the gate is absolute, so it adds no height).
  const syncMastheadH = (): void => {
    if (masthead === null) return;
    const gateBottom = gate !== null && !gate.hidden ? gate.offsetTop + gate.offsetHeight : 0;
    root.style.setProperty("--hunt-masthead-h", `${Math.max(masthead.offsetHeight, gateBottom)}px`);
  };
  const mastheadWatch: ResizeObserver | null = typeof ResizeObserver === "function" && masthead !== null ? new ResizeObserver(syncMastheadH) : null;
  if (masthead !== null) mastheadWatch?.observe(masthead);
  if (gate !== null) mastheadWatch?.observe(gate);
  syncMastheadH();
  // The hunt's own top row: its height stacks under the app bar, so the panels start below both (hunt.css).
  const topWatch: ResizeObserver | null =
    typeof ResizeObserver === "function"
      ? new ResizeObserver((entries) => {
          for (const entry of entries) root.style.setProperty("--hunt-top-h", `${(entry.target as HTMLElement).offsetHeight}px`);
        })
      : null;

  const labelOf = (id: string): string => {
    const item = catalogs.items.find((i) => i.id === id);
    return item === undefined ? id : t(item.labelKey);
  };
  const sourceOf = (id: string): string => catalogs.items.find((i) => i.id === id)?.sourceUrl ?? "";
  const roomName = (room: StageRoomId): string => t(`room.${room}`);
  const spotName = (spot: string): string => t(`spot.${spot}.name`);

  let refresh: () => void = () => {};
  /** Walk_Mode for the hunt: only under the 3D renderer, and only while this screen is open. */
  let walkMode: WalkMode | null = null;
  let walkHostUsed: WalkHost | null = null;
  let walkLoading = false;
  let walkRetry: ReturnType<typeof setTimeout> | null = null;
  let walkTries = 0;
  let leftScreen = false;
  /** The current mode's room change (set by buildNav). `fromWalk` stops the echo back into Walk_Mode. */
  let goRoomOf: ((room: StageRoomId, fromWalk: boolean) => void) | null = null;
  let wick = createWick();
  let reactionTimer: ReturnType<typeof setTimeout> | null = null;
  let clockTimer: ReturnType<typeof setInterval> | null = null;
  let pendingOrigins: Record<string, HTMLElement | null> = {};
  const unit = (): "us" | "metric" => store.getState().unitSystem;

  // ----- the scene -----------------------------------------------------------------------------------------
  function pushScene(reaction: AvatarReaction = "idle", expression: WickExpression = "neutral"): void {
    const s = store.getState();
    const level = view.quality.level;
    const base = buildSceneState({
      renderer: view.activeRenderer(),
      household: s.household as SceneHousehold,
      inventory: s.inventory,
      threat: s.threat ?? THREAT_IDS[0],
      roomMap: catalogs.roomMap,
      card: null,
      dawnCelebration: false,
      hour: 0,
      presentedEventIds: [],
      fallHour: null,
      reduced: reducedMotion(),
      aspect: typeof window === "undefined" ? 1.6 : window.innerWidth / Math.max(1, window.innerHeight),
      quality: level === "simple" ? "high" : level,
      cameraMoving: false,
      contextLost: false,
    });
    view.setScene({
      ...base,
      room: hs.room,
      weather: [],
      wick: { expression },
      avatars: base.avatars.map((a) => ({ ...a, reaction }) as SceneAvatar),
    });
  }

  /** A short reaction of the family and Wick, then back to calm. Never loops. */
  function react(reaction: AvatarReaction, expression: WickExpression): void {
    pushScene(reaction, expression);
    if (reactionTimer !== null) clearTimeout(reactionTimer);
    reactionTimer = setTimeout(() => {
      if (root.isConnected) pushScene();
    }, 900);
  }

  function say(prefix: string, count: number, expression: WickExpression = "neutral"): void {
    hs.line += 1;
    wick.say(wickLine(prefix, count, hs.line + store.getState().household.survivors.length), expression);
  }

  // ----- the frame every step shares -----------------------------------------------------------------------
  function stopClock(): void {
    if (clockTimer !== null) clearInterval(clockTimer);
    clockTimer = null;
  }

  // ----- the prompt, the toast and the popup's focus --------------------------------------------------------------
  const toaster = createToaster(root);
  const banner = createBanner(root);
  const prompt = createPrompt();
  let nearWatch: MutationObserver | null = null;
  /** The element that had focus when the popup opened; Close gives focus back to it. */
  let popupOrigin: HTMLElement | null = null;

  /** "Space: search Pantry shelf" while the player stands near a spot and no card is open. */
  function updatePrompt(): void {
    const near = view.mirror.dataset["nearSpot"] ?? "";
    prompt.set(near !== "" && hs.spot === null && (hs.step === "real" || hs.step === "wick") ? t("hunt.prompt.search", { spot: spotName(near) }) : null);
  }
  function startNearWatch(): void {
    root.append(prompt.element);
    nearWatch = new MutationObserver(updatePrompt);
    nearWatch.observe(view.mirror, { attributes: true, attributeFilter: ["data-near-spot"] });
    updatePrompt();
  }
  function stopNearWatch(): void {
    nearWatch?.disconnect();
    nearWatch = null;
    prompt.set(null);
  }
  /** Remember where focus was before a popup opens (not inside the popup itself, not the page body). */
  function rememberFocus(box: HTMLElement, fallback: HTMLElement | null): void {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !box.contains(active)) popupOrigin = active;
    else if (popupOrigin === null || !popupOrigin.isConnected) popupOrigin = fallback;
  }
  function returnFocus(fallback: HTMLElement | null): void {
    const target = popupOrigin !== null && popupOrigin.isConnected ? popupOrigin : fallback;
    popupOrigin = null;
    target?.focus();
  }

  /** "Rooms & spots": the DOM equivalent of walking. Open on desktop, closed on phones; every button keeps its id. */
  function roomsPanel(nav: HTMLElement, lead: readonly Node[] = []): HTMLElement {
    const panel = h("details", { class: "hud-panel hud-panel--left hunt-rooms-panel", id: "hunt-rooms-panel" }, h("summary", { class: "hunt-rooms-panel__title", text: t("hunt.rooms.panel") }), ...lead, nav);
    panel.open = typeof matchMedia === "function" && matchMedia("(min-width: 900px)").matches;
    return panel;
  }

  function shell(title: string, hud: readonly Node[], panel: readonly Node[], withScene = true): HTMLElement {
    stopClock();
    wick = createWick();
    const heading = h("h2", { id: "hunt-title", tabindex: "-1", text: title });
    const quick = h("button", { type: "button", id: "hunt-quick-list", class: "hunt__quick", text: t("hunt.quickList"), onclick: () => ctx.go("supplies") });
    const head = h("div", { class: "hunt__head" }, heading, quick);
    root.className = `screen hunt hunt--${hs.step}`;
    stopNearWatch();
    popupOrigin = null;
    const playing = hs.step === "real" || hs.step === "wick";
    if (withScene) {
      pushScene();
      // The 3D world fills the screen (.game-scene). The top HUD is a slim row under the app bar; the step's panel sits over the world.
      const top = h("div", { class: "hunt__top", "data-testid": "hunt-top" }, head, ...hud);
      topWatch?.disconnect();
      topWatch?.observe(top);
      root.replaceChildren(
        h("div", { class: "game-scene hunt__scene" }, view.scenePanel, wick.element),
        top,
        h("div", { class: playing ? "hunt__play" : "hunt__panel hud-panel" }, ...panel),
        view.mirror,
      );
      if (playing) startNearWatch();
    } else root.replaceChildren(head, ...hud, ...panel);
    return heading;
  }

  function open(step: Step, focus = true): void {
    disposeWalk();
    hs.step = step;
    hs.spot = null;
    refresh = () => {};
    pendingOrigins = {};
    if (step === "mode") renderMode();
    else if (step === "real") renderReal();
    else if (step === "wick") renderWick();
    else if (step === "result") renderResult();
    else if (step === "complete") renderComplete();
    else if (step === "meeting") renderMeeting();
    else renderShopping();
    if (focus) {
      const heading = root.querySelector<HTMLElement>("#hunt-title");
      heading?.focus();
      if (heading) announce(heading.textContent ?? "");
    }
  }

  // ----- Walk_Mode (3D only): the optional walk on top of the DOM game --------------------------------------
  function offeredSpotList(): { id: string; room: StageRoomId }[] {
    const offered = new Set(offeredSpots(store.getState().household, index));
    return STAGE_ROOM_IDS.flatMap((room) =>
      index
        .spotsIn(room)
        .filter((s) => offered.has(s.id))
        .map((s) => ({ id: s.id, room })),
    );
  }

  function disposeWalk(): void {
    walkMode?.dispose();
    walkMode = null;
    walkHostUsed = null;
  }

  /** Start Walk_Mode once the 3D house is ready; stop it when the renderer swaps the house or goes away. */
  function syncWalk(): void {
    const host = view.walkHost();
    if (walkMode !== null && host !== walkHostUsed) disposeWalk();
    const live = !leftScreen && (hs.step === "real" || hs.step === "wick");
    // The 3D house may still load (or be swapped): check again for a while, up to WALK_RETRY_MAX times.
    if (live && walkRetry === null && walkTries < WALK_RETRY_MAX) {
      walkTries += 1;
      walkRetry = setTimeout(() => {
        walkRetry = null;
        syncWalk();
      }, WALK_RETRY_MS);
    }
    if (!live || walkMode !== null || host === null || host.cameraClaimed || walkLoading) return;
    walkLoading = true;
    // Dynamic import: three.js stays in the Three_Chunk, out of the main bundle.
    void import("../three/player/walk-mode.ts").then(({ createWalkMode }) => {
      walkLoading = false;
      const current = view.walkHost();
      if (leftScreen || walkMode !== null || current === null || current !== host || host.cameraClaimed) return;
      walkMode = createWalkMode(current, {
        spots: offeredSpotList(),
        startRoom: hs.room,
        spotName,
        // The same action as the spot's DOM button.
        onSearch: (id) => document.getElementById(`hunt-spot-${id}`)?.click(),
        onRoomChange: (room) => goRoomOf?.(room, true),
      });
      walkHostUsed = current;
    });
  }

  function leave(): void {
    leftScreen = true;
    leaveWatch.disconnect();
    mastheadWatch?.disconnect();
    topWatch?.disconnect();
    if (walkRetry !== null) clearTimeout(walkRetry);
    walkRetry = null;
    disposeWalk();
  }

  // ----- rooms and spots, shared by both modes -------------------------------------------------------------
  interface NavOptions {
    roomCounts(room: StageRoomId): { done: number; total: number };
    spotInfo(spot: string): { aria: string; meta: string; done: boolean };
    onSpot(spot: string, button: HTMLButtonElement): void;
  }

  function buildNav(opts: NavOptions): { element: HTMLElement; refresh(): void; focusFirstRoom(): void } {
    const household = store.getState().household;
    const roomButtons = new Map<StageRoomId, HTMLButtonElement>();
    const spotButtons = new Map<string, HTMLButtonElement>();
    const spotsBox = h("div", { class: "hunt-spots", id: "hunt-spots", role: "group" });
    const rooms = h("div", { class: "hunt-rooms", role: "group", "aria-label": t("hunt.rooms.label") });

    const roomLabel = (room: StageRoomId): string => {
      const c = opts.roomCounts(room);
      return t("hunt.room.button", { room: roomName(room), done: c.done, total: c.total });
    };
    function buildSpots(): void {
      spotButtons.clear();
      const offered = new Set(offeredSpots(household, index));
      const list = index.spotsIn(hs.room).filter((s) => offered.has(s.id));
      spotsBox.setAttribute("aria-label", t("hunt.spots.label", { room: roomName(hs.room) }));
      spotsBox.replaceChildren(
        ...list.map((spot) => {
          const meta = h("span", { class: "hunt-spot__meta" });
          const button = h(
            "button",
            { type: "button", class: "hunt-spot", id: `hunt-spot-${spot.id}`, "data-spot": spot.id, onclick: () => opts.onSpot(spot.id, button) },
            h("span", { class: "hunt-spot__name", text: spotName(spot.id) }),
            meta,
          );
          spotButtons.set(spot.id, button);
          return button;
        }),
      );
    }
    for (const room of STAGE_ROOM_IDS) {
      const count = h("span", { class: "hunt-room__count" });
      const button = h(
        "button",
        {
          type: "button",
          class: "hunt-room",
          id: `hunt-room-${room}`,
          "data-room": room,
          onclick: () => goRoom(room, false),
        },
        h("span", { class: "hunt-room__name", text: roomName(room) }),
        h("span", { class: "hunt-room__check", "aria-hidden": "true", text: "✓" }),
        count,
      );
      roomButtons.set(room, button);
      rooms.append(button);
    }
    function goRoom(room: StageRoomId, fromWalk: boolean): void {
      if (fromWalk && room === hs.room) return;
      const changed = room !== hs.room;
      hs.room = room;
      hs.spot = null;
      buildSpots();
      api.refresh();
      pushScene();
      if (changed && (hs.step === "real" || hs.step === "wick")) {
        const c = opts.roomCounts(room);
        banner.show(t("hunt.banner.room", { room: roomName(room), done: c.done, total: c.total }));
      }
      if (fromWalk) return;
      // The DOM room button moves the Walk_Mode player too; the walk's own room change does not echo back.
      if (walkMode !== null && walkMode.room !== room) walkMode.goToRoom(room);
      announce(t("hunt.room.now", { room: roomName(room) }));
    }
    goRoomOf = goRoom;
    const api = {
      element: h("div", { class: "hunt-nav" }, rooms, spotsBox),
      refresh(): void {
        for (const [room, button] of roomButtons) {
          const c = opts.roomCounts(room);
          button.setAttribute("aria-label", roomLabel(room));
          button.setAttribute("aria-pressed", String(room === hs.room));
          button.classList.toggle("hunt-room--done", c.total > 0 && c.done >= c.total);
          const count = button.querySelector(".hunt-room__count");
          if (count) count.textContent = t("hunt.fraction", { done: c.done, total: c.total });
        }
        for (const [spot, button] of spotButtons) {
          const info = opts.spotInfo(spot);
          button.setAttribute("aria-label", info.aria);
          button.classList.toggle("hunt-spot--done", info.done);
          const meta = button.querySelector(".hunt-spot__meta");
          if (meta) meta.textContent = info.meta;
        }
      },
      focusFirstRoom(): void {
        roomButtons.get(STAGE_ROOM_IDS[0]!)?.focus();
      },
    };
    buildSpots();
    return api;
  }

  // ----- step: the mode choice -----------------------------------------------------------------------------
  function renderMode(): void {
    const survivors = store.getState().household.survivors.length;
    const choose = (step: Step): (() => void) => () => {
      if (step === "wick") startWick();
      else open("real");
    };
    const mode = (id: string, titleKey: string, textKey: string, step: Step): HTMLButtonElement =>
      h(
        "button",
        { type: "button", class: "hunt-mode", id, onclick: choose(step) },
        h("span", { class: "hunt-mode__title", text: t(titleKey) }),
        h("span", { class: "hunt-mode__text", text: t(textKey) }),
      );
    shell(
      t("hunt.heading"),
      [],
      survivors === 0
        ? [h("p", { class: "gate", id: "hunt-gate", text: t("gate.survivorRequiredHunt") })]
        : [
            h("p", { class: "hunt__intro", text: t("hunt.intro") }),
            h(
              "div",
              { class: "hunt-modes", role: "group", "aria-label": t("hunt.modes.legend") },
              mode("hunt-mode-real", "hunt.mode.real", "hunt.mode.real.text", "real"),
              mode("hunt-mode-wick", "hunt.mode.wick", "hunt.mode.wick.text", "wick"),
            ),
          ],
    );
    say("hunt.intro", 3);
  }

  // ----- step: Real_House_Mode -----------------------------------------------------------------------------
  function hud(): { nodes: HTMLElement[]; set(rooms: string, items: string, done: number, total: number): void; bag: ReturnType<typeof createBag>; buy: HTMLElement } {
    const meter = createMeter();
    const rooms = h("p", { class: "hunt-hud__rooms", id: "hunt-progress-rooms", "data-testid": "hunt-progress-rooms" });
    const items = h("p", { class: "hunt-hud__items", id: "hunt-progress-items", "data-testid": "hunt-progress-items" });
    const buy = h("p", { class: "hunt-hud__buy", id: "hunt-buy-counter", "data-testid": "hunt-buy-counter" });
    const bag = createBag();
    const panel = h("div", { class: "hunt-hud", "aria-label": t("hunt.progress.label"), role: "group" }, h("div", { class: "hunt-hud__text" }, rooms, items, buy), meter.element, bag.element);
    return {
      nodes: [panel],
      bag,
      buy,
      set(r, i, done, total) {
        rooms.textContent = r;
        items.textContent = i;
        meter.update(done, total);
      },
    };
  }

  function renderReal(): void {
    const household = store.getState().household;
    const bar = hud();
    const cardBox = h("div", { class: "hunt__card-box", id: "hunt-card-box" });
    const roomCountsReal = (room: StageRoomId): { done: number; total: number } => {
      const offered = new Set(offeredSpots(household, index));
      const spots = index.spotsIn(room).filter((s) => offered.has(s.id));
      const answers = store.getState().hunt;
      const done = spots.filter((s) => {
        const c = spotCounts(s.id, household, answers, index);
        return c.applicable > 0 && c.answered >= c.applicable;
      }).length;
      return { done, total: spots.length };
    };
    const doneRooms = new Set<StageRoomId>();
    for (const room of STAGE_ROOM_IDS) {
      const c = roomCountsReal(room);
      if (c.total > 0 && c.done >= c.total) doneRooms.add(room);
    }
    const nav = buildNav({
      roomCounts: roomCountsReal,
      spotInfo(spot) {
        const c = spotCounts(spot, household, store.getState().hunt, index);
        return {
          aria: t("hunt.spot.button", { spot: spotName(spot), room: roomName(index.roomOfSpot(spot)), applicable: c.applicable, answered: c.answered }),
          meta: t("hunt.fraction", { done: c.answered, total: c.applicable }),
          done: c.applicable > 0 && c.answered >= c.applicable,
        };
      },
      onSpot: (spot, button) => openRealSpot(spot, button),
    });
    const finishNote = h("p", { class: "hint", text: t("hunt.finish.note") });
    const finish = h("button", {
      type: "button",
      class: "primary hunt__finish",
      id: "hunt-finish",
      text: t("hunt.finish"),
      onclick: () => {
        const s = store.getState();
        const done = finishHunt(s.household, s.hunt, index);
        if (done.markedUnsure.length > 0) store.update((st) => ({ ...st, hunt: done.answers }));
        announce(t("hunt.finish.marked", { n: done.markedUnsure.length }));
        sound.play("chime");
        hs.markedUnsure = done.markedUnsure.length;
        open("complete");
      },
    });
    const objTitle = h("p", { class: "hunt-objective__title", text: t("hunt.objective.title") });
    const objLine = h("p", { class: "hunt-objective__line", id: "hunt-objective-line", "data-testid": "hunt-objective" });
    const objective = h("section", { class: "hunt-objective", id: "hunt-objective" }, objTitle, objLine);
    shell(t("hunt.mode.real"), bar.nodes, [objective, roomsPanel(nav.element), cardBox, h("div", { class: "hunt__finish-row" }, finishNote, finish)]);
    say("hunt.intro", 3);
    syncWalk();

    function closeCard(spot: string | null): void {
      cardBox.replaceChildren();
      hs.spot = null;
      updatePrompt();
      returnFocus(spot === null ? null : document.getElementById(`hunt-spot-${spot}`));
    }

    function openRealSpot(spot: string, button: HTMLButtonElement): void {
      void button;
      hs.spot = spot;
      const room = index.roomOfSpot(spot);
      if (room !== hs.room) document.getElementById(`hunt-room-${room}`)?.click();
      sound.play(SPOT_SOUND[spot] ?? "drawer");
      pushScene();
      const spotButton = document.getElementById(`hunt-spot-${spot}`);
      rememberFocus(cardBox, spotButton);
      const card = realCard(spot, () => closeCard(spot));
      cardBox.replaceChildren(card.element);
      card.heading.focus();
      updatePrompt();
      const applicable = index.applicableItemsOf(spot, store.getState().household).length;
      announce(t("hunt.spot.opened", { spot: spotName(spot), applicable }));
    }

    refresh = () => {
      const s = store.getState();
      const p = huntProgress(s.household, s.hunt, index);
      bar.set(t("hunt.progress.rooms", { n: p.roomsSearched }), t("hunt.progress.items", { m: p.itemsFound, k: p.applicable }), p.itemsFound, p.applicable);
      const found = applicablePhysicalItems(s.household, index).filter((id) => s.hunt[id] === "found");
      bar.bag.sync(found.map((id) => ({ id, label: labelOf(id) })), pendingOrigins);
      bar.buy.textContent = t("hunt.buy.counter", { n: shoppingList(s.household, s.hunt, index).length });
      pendingOrigins = {};
      nav.refresh();
      objLine.textContent = p.roomsSearched >= 8 ? t("hunt.objective.done") : t("hunt.objective.line", { n: p.roomsSearched, m: p.itemsFound });
      for (const room of STAGE_ROOM_IDS) {
        const c = roomCountsReal(room);
        const complete = c.total > 0 && c.done >= c.total;
        if (complete && !doneRooms.has(room)) {
          doneRooms.add(room);
          // After the item's own toast has been seen.
          setTimeout(() => {
            if (!root.isConnected || hs.step !== "real") return;
            toaster.show(t("hunt.toast.cleared", { room: roomName(room) }));
            announce(t("hunt.toast.cleared", { room: roomName(room) }));
            sound.play("chime");
          }, 900);
        } else if (!complete) doneRooms.delete(room);
      }
    };
    refresh();
  }

  /** The count and the "You have N of M" line of one counted item. */
  function shortfallText(itemId: string): string {
    const s = store.getState();
    if (!isCountedItem(itemId)) return "";
    const need = needQuantity(itemId, s.household);
    const have = heldAmount(s.inventory, itemId);
    if (need === null || have >= need) return "";
    if (itemId === "water") {
      return t("hunt.shortfall.unit", { have: displayWater(have, unit()), need: displayWaterNeeded(need, unit()), unit: unitWord(unit()) });
    }
    if (itemId === "daysOfFood") return t("hunt.shortfall.unit", { have, need, unit: t("item.daysOfFood.unit") });
    return t("hunt.shortfall", { have, need });
  }

  function realCard(spot: string, close: () => void): { element: HTMLElement; heading: HTMLElement } {
    const household = store.getState().household;
    const heading = h("h3", { id: "hunt-card-title", tabindex: "-1", text: spotName(spot) });
    const closeButton = h("button", { type: "button", id: "hunt-card-close", class: "hunt-card__close", text: t("hunt.spot.close"), onclick: close });
    const rows = index.applicableItemsOf(spot, household).map((id) => itemRow(id));
    const element = h(
      "section",
      { class: "hunt-card hud-popup", id: "hunt-card", role: "dialog", "aria-labelledby": "hunt-card-title", "data-spot": spot },
      h("div", { class: "hunt-card__head" }, heading, closeButton),
      h("p", { class: "hunt-card__check", text: t(`spot.${spot}.check`) }),
      ...rows,
    );
    closeOnEscape(element, close);
    trapFocus(element);
    return { element, heading };
  }

  function itemRow(itemId: string): HTMLElement {
    const counted = isCountedItem(itemId);
    const label = labelOf(itemId);
    const saved = store.getState().hunt[itemId];
    const stampLine = h("p", { class: "hunt-item__stamp", hidden: true });
    stampLine.append(stamp(t("hunt.stamp"), "fail"));
    const shortLine = h("p", { class: "hunt-item__short", id: `hunt-${itemId}-short`, "data-testid": `hunt-short-${itemId}` });
    const errorLine = h("p", { class: "field-error", id: `hunt-count-${itemId}-error`, hidden: true });
    const inv = store.getState().inventory;
    const startValue = (): string => {
      if (saved !== "found" || !isCountedItem(itemId)) return "";
      return itemId === "water" ? String(displayWater(inv.waterGallons, unit())) : String(inv[itemId]);
    };
    const countUnit = itemId === "water" ? unitWord(unit()) : itemId === "daysOfFood" ? t("item.daysOfFood.unit") : "";
    const countLabel = h("label", { for: `hunt-count-${itemId}`, text: countUnit === "" ? label : t("hunt.count.label", { label, unit: countUnit }) });
    const countInput = h("input", {
      id: `hunt-count-${itemId}`,
      type: "text",
      class: "count",
      inputmode: "numeric",
      autocomplete: "off",
      value: startValue(),
      "aria-describedby": `hunt-count-${itemId}-error hunt-${itemId}-short`,
    });
    const countBox = h("div", { class: "field hunt-item__count", hidden: saved !== "found" || !counted }, countLabel, countInput, errorLine);

    const choice = (answer: "found" | "missing" | "unsure"): HTMLElement => {
      const input = h("input", {
        type: "radio",
        name: `hunt-answer-${itemId}`,
        id: `hunt-${itemId}-${answer}`,
        value: answer,
        checked: saved === answer,
      });
      const text = h("label", { class: "hunt-choice", for: input.id }, input, h("span", { text: t(`hunt.answer.${answer}`) }));
      input.addEventListener("change", () => onAnswer(answer, text));
      return text;
    };

    function syncExtras(): void {
      const answer = store.getState().hunt[itemId];
      shortLine.textContent = answer === "found" ? shortfallText(itemId) : "";
      shortLine.hidden = shortLine.textContent === "";
      stampLine.hidden = !onList(store.getState().hunt, itemId);
    }

    function onAnswer(answer: "found" | "missing" | "unsure", origin: HTMLElement): void {
      errorLine.hidden = true;
      countInput.removeAttribute("aria-invalid");
      countBox.hidden = !(counted && answer === "found");
      if (answer === "found" && counted) {
        const checked = checkCount(countInput.value, 0);
        if (checked.error !== null || checked.value < 1) {
          announce(t("hunt.announce.enterCount"));
          wick.say(t("hunt.count.prompt"), "neutral");
          countInput.focus();
          return;
        }
        return commit("found", checked.value, origin);
      }
      commit(answer, undefined, origin);
    }

    function commit(answer: "found" | "missing" | "unsure", count: number | undefined, origin: HTMLElement | null): void {
      const prev = store.getState().hunt[itemId];
      const amount = count === undefined ? undefined : itemId === "water" ? unitToGallons(count, unit()) : count;
      if (answer === "found" && prev !== "found") pendingOrigins[itemId] = origin;
      store.update((s) => withHuntAnswer(s, itemId, answer, amount));
      syncExtras();
      const s = store.getState();
      const p = huntProgress(s.household, s.hunt, index);
      const from = origin ?? document.getElementById("hunt-card-box");
      const changed = prev !== answer;
      if (answer === "found") {
        if (changed && from) floatMark(from, t("hunt.float.found"), document.getElementById("hunt-bag"));
        sound.play("itemFound");
        say("hunt.found", 4, "cheer");
        react("cheer", "cheer");
        announce(t("hunt.announce.found", { item: label, m: p.itemsFound, k: p.applicable }));
        toaster.show(t("hunt.toast.found", { item: label }));
      } else {
        const counter = document.getElementById("hunt-buy-counter");
        if (changed && from) {
          if (answer === "missing" && counter) dropIntoCounter(from, label, counter);
          else if (answer === "unsure") floatMark(from, t("hunt.float.unsure"));
        }
        sound.play("stamp");
        say("hunt.missing", 3, "wince");
        react("wince", "wince");
        announce(t(answer === "missing" ? "hunt.announce.missing" : "hunt.announce.unsure", { item: label }));
        toaster.show(t(answer === "missing" ? "hunt.toast.missing" : "hunt.toast.unsure", { item: label }));
      }
    }

    countInput.addEventListener("input", () => {
      const text = countInput.value.trim();
      if (text === "") {
        errorLine.hidden = true;
        countInput.removeAttribute("aria-invalid");
        return;
      }
      const checked = checkCount(text, 0);
      if (checked.error !== null || checked.value < 1) {
        errorLine.textContent = t("error.count.invalid", { field: label });
        errorLine.hidden = false;
        countInput.setAttribute("aria-invalid", "true");
        announce(errorLine.textContent);
        return;
      }
      errorLine.hidden = true;
      countInput.removeAttribute("aria-invalid");
      commit("found", checked.value, document.getElementById(`hunt-${itemId}-found`)?.parentElement ?? null);
    });

    const element = h(
      "fieldset",
      { class: "hunt-item", id: `hunt-item-${itemId}`, "data-item": itemId },
      h("legend", { text: label }),
      h("p", { class: "hunt-item__why", text: t("hunt.item.why", { text: t(`hunt.why.${itemId}`) }) }),
      h("p", { class: "hunt-item__source" }, sourceLinks([sourceOf(itemId)])),
      h("div", { class: "hunt-item__answers", role: "group", "aria-label": t("hunt.answer.legend", { label }) }, choice("found"), choice("missing"), choice("unsure")),
      countBox,
      shortLine,
      stampLine,
    );
    syncExtras();
    return element;
  }

  // ----- step: Wicks_House_Mode ----------------------------------------------------------------------------
  function startWick(): void {
    const s = store.getState();
    hs.layout = wicksHouseLayout(ctx.seed ?? 1, hs.round, s.household, index);
    hs.taken = new Map();
    hs.opened = new Set();
    hs.practice = emptyPractice();
    hs.leftMs = HUNT_CLOCK_SECONDS * 1000;
    // No other length is offered; the clock is off for "no timer" and under reduced motion (Requirement 38.17).
    hs.timed = !s.settings.noTimer && !reducedMotion();
    open("wick");
    if (hs.timed) announce(t("wicksHouse.clockStart"));
  }

  function renderWick(): void {
    const household = store.getState().household;
    const layout = hs.layout ?? wicksHouseLayout(ctx.seed ?? 1, hs.round, household, index);
    hs.layout = layout;
    const bar = hud();
    const cardBox = h("div", { class: "hunt__card-box", id: "hunt-card-box" });
    const clockText = h("span", { class: "hunt-clock__time", id: "hunt-clock-time", "data-testid": "hunt-clock-time" });
    const clock = h("p", { class: "hunt-clock", id: "hunt-clock", hidden: !hs.timed }, h("span", { class: "hunt-clock__label", text: `${t("wicksHouse.clock.label")}: ` }), clockText);
    const nav = buildNav({
      roomCounts(room) {
        const offered = new Set(offeredSpots(household, index));
        const spots = index.spotsIn(room).filter((s) => offered.has(s.id));
        return { done: spots.filter((s) => hs.opened.has(s.id)).length, total: spots.length };
      },
      spotInfo(spot) {
        const opened = hs.opened.has(spot);
        return {
          aria: t("hunt.spot.buttonWick", { spot: spotName(spot), room: roomName(index.roomOfSpot(spot)), state: t(opened ? "hunt.spot.stateOpened" : "hunt.spot.stateNew") }),
          meta: opened ? "✓" : "?",
          done: opened,
        };
      },
      onSpot: (spot) => openWickSpot(spot),
    });
    const finish = h("button", { type: "button", class: "primary hunt__finish", id: "hunt-finish", text: t("wicksHouse.finish"), onclick: () => open("result") });
    shell(t("wicksHouse.heading"), [...bar.nodes, clock], [roomsPanel(nav.element, [h("p", { class: "hunt__intro", text: `${t("wicksHouse.practice", { round: hs.round })} ${t("wicksHouse.intro")}` })]), cardBox, h("div", { class: "hunt__finish-row" }, finish)]);
    say("hunt.intro", 3);
    syncWalk();

    function openWickSpot(spot: string): void {
      hs.spot = spot;
      hs.opened.add(spot);
      const room = index.roomOfSpot(spot);
      if (room !== hs.room) document.getElementById(`hunt-room-${room}`)?.click();
      sound.play(SPOT_SOUND[spot] ?? "drawer");
      pushScene();
      const found = hiddenIn(layout, spot);
      const heading = h("h3", { id: "hunt-card-title", tabindex: "-1", text: spotName(spot) });
      const spotButton = document.getElementById(`hunt-spot-${spot}`);
      rememberFocus(cardBox, spotButton);
      const close = (): void => {
        cardBox.replaceChildren();
        hs.spot = null;
        updatePrompt();
        returnFocus(document.getElementById(`hunt-spot-${spot}`));
      };
      const list = h("ul", { class: "hunt-take-list" });
      for (const item of found) {
        const name = labelOf(item.itemId);
        const text =
          item.amount === null
            ? name
            : item.itemId === "water"
              ? t("wicksHouse.amount", { item: name, amount: item.amount, unit: t("item.water.unit.us") })
              : item.itemId === "daysOfFood"
                ? t("wicksHouse.amount", { item: name, amount: item.amount, unit: t("item.daysOfFood.unit") })
                : t("wicksHouse.amountPlain", { item: name, amount: item.amount });
        const button = h("button", { type: "button", class: "hunt-take", id: `hunt-take-${item.itemId}`, "aria-label": t("wicksHouse.take.label", { item: name }), text: t("wicksHouse.take") });
        const row = h("li", { class: "hunt-take-list__row", "data-item": item.itemId }, h("span", { class: "hunt-take-list__name", text }), button);
        if (hs.taken.has(item.itemId)) {
          button.disabled = true;
          button.textContent = t("wicksHouse.takenButton");
        }
        button.addEventListener("click", () => {
          hs.taken.set(item.itemId, item.amount ?? 1);
          hs.practice = applyTake(hs.practice, item.itemId, item.amount ?? undefined);
          button.disabled = true;
          button.textContent = t("wicksHouse.takenButton");
          pendingOrigins[item.itemId] = button;
          sound.play("itemFound");
          say("hunt.wickTake", 3, "cheer");
          react("cheer", "cheer");
          announce(t("wicksHouse.taken", { item: name }));
          toaster.show(t("hunt.toast.taken", { item: name }));
          refresh();
          if (allTaken(layout, new Set(hs.taken.keys()))) open("result");
        });
        list.append(row);
      }
      cardBox.replaceChildren(
        h(
          "section",
          { class: "hunt-card hud-popup", id: "hunt-card", role: "dialog", "aria-labelledby": "hunt-card-title", "data-spot": spot },
          h("div", { class: "hunt-card__head" }, heading, h("button", { type: "button", id: "hunt-card-close", class: "hunt-card__close", text: t("hunt.spot.close"), onclick: close })),
          found.length === 0 ? h("p", { class: "hunt-card__empty", text: t("wicksHouse.nothing") }) : list,
        ),
      );
      const card = cardBox.firstElementChild as HTMLElement;
      closeOnEscape(card, close);
      trapFocus(card);
      updatePrompt();
      if (found.length === 0) say("hunt.wickEmpty", 3, "wince");
      heading.focus();
      announce(found.length === 0 ? `${spotName(spot)}. ${t("wicksHouse.nothing")}` : t("hunt.spot.opened", { spot: spotName(spot), applicable: found.length }));
      refresh();
    }

    refresh = () => {
      const total = applicablePhysicalItems(household, index).length;
      const taken = new Set(hs.taken.keys());
      bar.set(
        t("hunt.progress.rooms", { n: wicksRoomsSearched(household, hs.opened, index) }),
        t("hunt.progress.items", { m: taken.size, k: total }),
        taken.size,
        total,
      );
      bar.bag.sync([...taken].map((id) => ({ id, label: labelOf(id) })), pendingOrigins);
      pendingOrigins = {};
      nav.refresh();
      if (hs.timed) clockText.textContent = fmtTime(hs.leftMs);
    };
    refresh();

    if (hs.timed) {
      let last = performance.now();
      let attached = false;
      clockTimer = setInterval(() => {
        if (root.isConnected) attached = true;
        else if (attached) return stopClock();
        const now = performance.now();
        // Paused while the page is hidden.
        if (!document.hidden) hs.leftMs -= now - last;
        last = now;
        if (hs.leftMs <= 0) {
          hs.leftMs = 0;
          stopClock();
          announce(t("wicksHouse.clockEnd"));
          open("result", false);
          root.querySelector<HTMLElement>("#hunt-title")?.focus();
          return;
        }
        clockText.textContent = fmtTime(hs.leftMs);
      }, 250);
    }
  }

  function renderResult(): void {
    const household = store.getState().household;
    const taken = new Set(hs.taken.keys());
    const result = wicksResult(household, taken, index);
    const score = result.found * 10 + (hs.timed ? Math.floor(hs.leftMs / 1000) : 0);
    const groups = STAGE_ROOM_IDS.map((room) => ({ room, ids: result.missing.filter((id) => index.roomOf(id) === room) })).filter((g) => g.ids.length > 0);
    const missing =
      groups.length === 0
        ? [h("p", { class: "hunt-result__all", text: t("wicksHouse.result.allFound") })]
        : [
            h("h3", { text: t("wicksHouse.result.missing") }),
            ...groups.map((g) =>
              h(
                "section",
                { class: "hunt-result__group" },
                h("h4", { text: roomName(g.room) }),
                h("ul", {}, ...g.ids.map((id) => h("li", {}, `${labelOf(id)} `, sourceLinks([sourceOf(id)])))),
              ),
            ),
          ];
    shell(
      t("wicksHouse.result.heading", { round: hs.round }),
      [],
      [
        h("p", { class: "hunt-result__found", id: "hunt-result-found", "data-testid": "hunt-result-found", text: t("wicksHouse.result.found", { n: result.found, m: result.total }) }),
        h("p", { class: "hunt-result__score", id: "hunt-result-score", text: t("wicksHouse.result.score", { score }) }),
        h("p", { class: "hint", text: t("wicksHouse.result.practice") }),
        ...missing,
        h(
          "div",
          { class: "hunt__actions" },
          h("button", { type: "button", class: "primary", id: "hunt-again", text: t("wicksHouse.again"), onclick: () => {
            hs.round += 1;
            startWick();
          } }),
          h("button", { type: "button", id: "hunt-try-real", text: t("wicksHouse.real"), onclick: () => {
            hs.practice = emptyPractice();
            hs.taken = new Map();
            hs.opened = new Set();
            hs.layout = null;
            open("real");
            document.getElementById(`hunt-room-${STAGE_ROOM_IDS[0]!}`)?.focus();
          } }),
        ),
      ],
    );
    sound.play("sparkle");
    say("wicksHouse.done", 3, "cheer");
    react("celebrate", "cheer");
  }

  // ----- step: Hunt complete (the level's results card) ----------------------------------------------------
  function renderComplete(): void {
    const s = store.getState();
    const p = huntProgress(s.household, s.hunt, index);
    const list = shoppingList(s.household, s.hunt, index);
    const unsure = list.filter((e) => e.unsure).length;
    const buy = list.length - unsure;
    const stampKey = huntStamp(p.itemsFound, p.applicable);
    const stampText = t(`hunt.complete.stamp.${stampKey}`);
    const stat = (key: string, value: number, id: string): HTMLElement => {
      const num = h("span", { class: "hunt-complete__num", "aria-hidden": "true" });
      countUp(num, value);
      return h(
        "li",
        { class: "hunt-complete__stat", id, "data-value": String(value) },
        num,
        h("span", { class: "visually-hidden", text: String(value) }),
        h("span", { class: "hunt-complete__label", text: ` ${t(key)}` }),
      );
    };
    const card = h(
      "section",
      { class: "hunt-card hunt-complete", id: "hunt-complete-card", "aria-labelledby": "hunt-title" },
      h("p", { class: "hunt__intro", text: t("hunt.complete.intro") }),
      h(
        "ul",
        { class: "hunt-complete__stats" },
        stat("hunt.complete.rooms", p.roomsSearched, "hunt-complete-rooms"),
        stat("hunt.complete.found", p.itemsFound, "hunt-complete-found"),
        stat("hunt.complete.buy", buy, "hunt-complete-buy"),
        stat("hunt.complete.unsure", unsure, "hunt-complete-unsure"),
      ),
      h("p", { class: `hunt-complete__stamp hunt-complete__stamp--${stampKey}`, id: "hunt-complete-stamp", "data-stamp": stampKey, text: t("hunt.complete.stampLabel", { stamp: stampText }) }),
      h("button", { type: "button", class: "primary", id: "hunt-complete-continue", text: t("hunt.complete.continue"), onclick: () => {
        open("meeting");
        if (hs.markedUnsure > 0) root.querySelector(".hunt-meeting__note")?.replaceChildren(t("hunt.finish.marked", { n: hs.markedUnsure }));
      } }),
    );
    shell(t("hunt.complete.heading"), [], [card]);
    announce(t("hunt.complete.announce", { rooms: p.roomsSearched, found: p.itemsFound, buy, unsure, stamp: stampText }));
    react("celebrate", "cheer");
    wick.say(t("hunt.complete.intro"), "cheer");
  }

  // ----- step: the Family_Meeting --------------------------------------------------------------------------
  function meetingItems(): string[] {
    const household = store.getState().household;
    return catalogs.items.filter((i) => MEETING_ITEM_IDS.includes(i.id) && itemApplies(i.id, household)).map((i) => i.id);
  }

  function renderMeeting(): void {
    const items = meetingItems();
    hs.room = "kitchen";
    if (hs.meeting >= items.length) hs.meeting = Math.max(0, items.length - 1);
    const id = items[hs.meeting];
    const note = h("p", { class: "hunt-meeting__note", role: "status" });
    const body: Node[] = [h("p", { class: "hunt__intro", text: t("meeting.intro") }), note];
    let ask = "";
    if (id !== undefined) {
      ask = t(`meeting.ask.${id}`);
      const s = store.getState();
      const checked = catalogs.items.find((i) => i.id === id)?.group === "plan" ? isPlanItemId(id) && s.plan.items[id] : isBooleanItemId(id) && s.inventory.has[id];
      const box = h("input", {
        type: "checkbox",
        id: `item-${id}`,
        checked,
        "aria-describedby": `item-${id}-src`,
        onchange: (event) => {
          const value = (event.currentTarget as HTMLInputElement).checked;
          store.update((st) => {
            if (isPlanItemId(id)) return { ...st, plan: setPlanItem(st.plan, id, value) };
            if (isBooleanItemId(id)) return { ...st, inventory: setHas(st.inventory, id, value) };
            return st;
          });
          if (value) sound.play("chime");
        },
      });
      const noteField = (key: "meetingPlace" | "outOfAreaContact"): HTMLElement => {
        const nid = `note-${key}`;
        const hintId = `${nid}-hint`;
        return h(
          "div",
          { class: "field" },
          h("label", { for: nid, text: t(`supplies.${key}`) }),
          key === "outOfAreaContact" ? h("p", { class: "hint", id: hintId, text: t("supplies.outOfAreaContactHint") }) : null,
          h("input", {
            id: nid,
            type: "text",
            maxlength: PLAN_NOTE_MAX_LENGTH,
            "aria-describedby": key === "outOfAreaContact" ? hintId : null,
            value: s.plan.notes[key],
            oninput: (event) => {
              const value = (event.currentTarget as HTMLInputElement).value;
              store.update((st) => ({ ...st, plan: setPlanNote(st.plan, key, value) }));
            },
          }),
        );
      };
      const medical = id === "medicationPlanConfirmed" || id === "refrigeratedMedicinePlanConfirmed" || id === "devicePowerPlanConfirmed";
      const last = hs.meeting >= items.length - 1;
      body.push(
        h(
          "section",
          { class: "hunt-card hunt-meeting", id: "hunt-meeting-card", "aria-labelledby": "hunt-meeting-q", "data-item": id },
          h("p", { class: "hunt-meeting__count", id: "hunt-meeting-q", text: t("meeting.question", { n: hs.meeting + 1, m: items.length }) }),
          h("p", { class: "hunt-meeting__ask", text: t("meeting.wickAsks", { question: ask }) }),
          h("div", { class: "check" }, box, h("div", {}, h("label", { for: `item-${id}`, text: labelOf(id) }), h("br"), h("a", { class: "source", id: `item-${id}-src`, href: sourceOf(id), target: "_blank", rel: "noopener", text: `${t("supplies.source")}: ${sourceOf(id).replace(/^https?:\/\/(www\.)?/, "")}` }))),
          id === "familyMeetingPlace" ? noteField("meetingPlace") : null,
          id === "outOfAreaContact" ? noteField("outOfAreaContact") : null,
          medical ? h("p", { class: "hint", text: t("supplies.medicalNote") }) : null,
          h(
            "div",
            { class: "hunt__actions" },
            h("button", { type: "button", id: "meeting-back", text: t("meeting.back"), disabled: hs.meeting === 0, onclick: () => { hs.meeting -= 1; open("meeting"); } }),
            h("button", { type: "button", class: "primary", id: "meeting-next", text: last ? t("meeting.finish") : t("meeting.next"), onclick: () => {
              if (last) open("shopping");
              else {
                hs.meeting += 1;
                open("meeting");
              }
            } }),
          ),
        ),
      );
    } else {
      body.push(h("button", { type: "button", class: "primary", id: "meeting-next", text: t("meeting.finish"), onclick: () => open("shopping") }));
    }
    shell(t("meeting.heading"), [], body);
    if (ask !== "") wick.say(t("meeting.wickAsks", { question: ask }), "neutral");
    else say("hunt.intro", 3);
  }

  // ----- step: the Shopping_List ---------------------------------------------------------------------------
  function needText(itemId: string, need: number | null): string | null {
    if (need === null) return null;
    if (itemId === "water") return t("shopping.need.water", { amount: displayWaterNeeded(need, unit()), unit: unitWord(unit()) });
    if (itemId === "daysOfFood") return t("shopping.need.days", { n: need });
    return t("shopping.need.count", { n: need });
  }

  function renderShopping(): void {
    const s = store.getState();
    const entries = shoppingList(s.household, s.hunt, index);
    const groups = shoppingGroups(entries);
    const list =
      groups.length === 0
        ? [h("h3", { text: t("shopping.empty") }), h("p", { text: t("shopping.empty.text") })]
        : groups.map((g, gi) =>
            h(
              "section",
              { class: "shopping__group", "data-room": g.room },
              h("h3", { text: roomName(g.room) }),
              h(
                "ul",
                { class: "shopping__items" },
                ...g.entries.map((e, ei) => {
                  const need = needText(e.itemId, e.needQuantity);
                  const li = h(
                    "li",
                    { class: "shopping__item", "data-item": e.itemId },
                    h("span", { class: "shopping__box", "aria-hidden": "true" }),
                    h(
                      "span",
                      { class: "shopping__body" },
                      h("span", { class: "shopping__label", text: labelOf(e.itemId) }),
                      e.unsure ? h("span", { class: "shopping__unsure", text: ` ${t("shopping.unsure")}` }) : null,
                      h("span", { class: "shopping__tag", text: t(INDIVIDUAL_NEEDS.has(e.itemId) ? "shopping.tag.individual" : "shopping.tag.basic") }),
                      need === null ? null : h("span", { class: "shopping__need", text: need }),
                      h("span", { class: "shopping__source" }, sourceLinks([sourceOf(e.itemId)])),
                    ),
                  );
                  li.style.setProperty("--stamp-delay", `${(gi * 3 + ei) * 70}ms`);
                  return li;
                }),
              ),
            ),
          );
    shell(
      t("shopping.heading"),
      [],
      [
        h("p", { class: "hunt__intro", text: t("shopping.intro") }),
        h("div", { class: "shopping", id: "shopping-list", "data-testid": "shopping-list" }, ...list),
        h(
          "div",
          { class: "hunt__actions no-print" },
          h("button", { type: "button", id: "shopping-print", text: t("shopping.print"), onclick: () => window.print() }),
          h("button", { type: "button", id: "shopping-back", text: t("shopping.backToHunt"), onclick: () => open("mode") }),
          h("button", { type: "button", class: "primary", id: "shopping-next", text: t("shopping.next"), onclick: () => ctx.go("threat") }),
        ),
      ],
    );
    if (entries.length > 0) sound.play("stamp");
  }

  // The hunt leaves the page when its root is removed: stop Walk_Mode.
  let seenConnected = false;
  const leaveWatch = new MutationObserver(() => {
    if (root.isConnected) seenConnected = true;
    else if (seenConnected) leave();
  });
  leaveWatch.observe(document.body, { childList: true, subtree: true });
  open(hs.step, false);
  return {
    element: root,
    update: () => refresh(),
  };
}
