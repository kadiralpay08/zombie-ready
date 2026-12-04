import "./styles/index.css";
import { bundledCatalogs } from "../data/catalogs.ts";
import type { Catalogs } from "../data/catalogs.ts";
import { STRINGS, t } from "../i18n/index.ts";
import type { StorageLike } from "../services/persistence.ts";
import { buildAutopsy } from "../sim/autopsy.ts";
import { runSimulation } from "../sim/engine.ts";
import { BADGE_IDS } from "../sim/badges.ts";
import { applyFixes, formatChange, summarize } from "../sim/fixes.ts";
import { emptyMiniGames } from "../sim/minigames.ts";
import { changeTemplates } from "./components/clock.ts";
import { createSettingsPanel } from "./components/settings-panel.ts";
import { currentHouseView } from "./components/house-view.ts";
import { sound } from "./components/sound.ts";
import { storageControls } from "./components/storage-controls.ts";
import { toast } from "./components/hud-toast.ts";
import { createLoadingScreen } from "./components/loading-screen.ts";
import { showChapterCard } from "./components/chapter-card.ts";
import { createPauseMenu } from "./components/pause-menu.ts";
import { buildSceneState } from "../sim/scene.ts";
import type { SceneHousehold } from "../sim/scene.ts";
import { sharedHouseView } from "./components/house-view.ts";
import { titleScreen } from "./components/title-screen.ts";
import type { TitleScreen } from "./components/title-screen.ts";
import { SCREEN_IDS } from "./context.ts";
import type { Screen, ScreenContext, ScreenId, Session } from "./context.ts";
import { fromMarkup, h } from "./dom.ts";
import { hauntedSkyline } from "./svg/art.ts";
import { focusHeading } from "./focus.ts";
import { decorateCard, decorateClock, decorateFix, tape } from "./identity.ts";
import { announce as announceText, createLiveRegion } from "./live-region.ts";
import { householdScreen } from "./screens/household.ts";
import { huntScreen } from "./screens/hunt.ts";
import { manualScreen } from "./screens/manual.ts";
import { nightScreen } from "./screens/night.ts";
import { resultScreen } from "./screens/result.ts";
import { suppliesScreen } from "./screens/supplies.ts";
import { threatScreen } from "./screens/threat.ts";
import { mountSoundtrack } from "./audio/index.ts";
import { createStore } from "./store.ts";
import type { Store } from "./store.ts";

/** Browser storage, or an in-memory stand-in when the browser blocks it. */
function browserStorage(): StorageLike {
  try {
    const s = window.localStorage;
    const probe = "zombie-ready:probe";
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
    };
  }
}

/** The Title_Screen shows first until the user leaves it in this browser session (task 4.7). */
export const TITLE_SEEN_KEY = "zombie-ready:title-seen";

function titleSeen(): boolean {
  try {
    return window.sessionStorage.getItem(TITLE_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markTitleSeen(): void {
  try {
    window.sessionStorage.setItem(TITLE_SEEN_KEY, "1");
  } catch {
    // No session storage: the title shows again after a reload, which is harmless.
  }
}

/** Why a screen is locked, as an en.json key, or null when it is open. */
export function lockReason(id: ScreenId, store: Store): string | null {
  const state = store.getState();
  if ((id === "hunt" || id === "supplies") && state.household.survivors.length === 0) return "gate.survivorRequired";
  if ((id === "night" || id === "result") && state.threat === null) return "gate.threatRequired";
  if ((id === "night" || id === "result") && state.household.survivors.length === 0) return "gate.survivorRequired";
  return null;
}

export function mountApp(root: HTMLElement, storage: StorageLike = browserStorage()): void {
  let catalogs: Catalogs;
  try {
    catalogs = bundledCatalogs(STRINGS);
  } catch (error) {
    const noticeEl = h("p", { class: "notice", role: "note", "aria-label": t("notice.label"), text: t("notice.unofficial") });
  tape(noticeEl);
  root.replaceChildren(h("p", { role: "alert", text: t("app.loadError") }));
    console.error(error);
    return;
  }
  const seed = Math.floor(Math.random() * 2 ** 31);
  const store = createStore({ storage, catalogs, seed });
  const session: Session = { run: null };
  let current: ScreenId = "household";
  let screen: Screen | null = null;
  // True while the app itself changes the state for a fix or replay, so the run is kept.
  let keepRun = false;

  const main = h("main", { id: "main", class: "game-main" });
  const navButtons = new Map<ScreenId, HTMLButtonElement>();
  const gate = h("p", { class: "gate hud-gate", id: "nav-gate", role: "status" });
  const nav = h(
    "nav",
    { class: "steps", "aria-label": t("nav.label") },
    h(
      "ol",
      {},
      ...SCREEN_IDS.map((id) => {
        const button = h("button", { type: "button", id: `nav-${id}`, text: t(`nav.${id}`), onclick: () => ctx.go(id) });
        navButtons.set(id, button);
        return h("li", {}, button);
      }),
    ),
    gate,
  );

  const withRun = (change: () => void): void => {
    keepRun = true;
    try {
      change();
    } finally {
      keepRun = false;
    }
  };

  const ctx: ScreenContext = {
    store,
    catalogs,
    session,
    seed,
    go(id) {
      const blocked = lockReason(id, store);
      if (blocked !== null) {
        toast(t(blocked));
        return;
      }
      // Any trip other than Supplies ends the "come back to the night" window.
      if (id !== "supplies") session.returnToNight = false;
      const changed = current !== id;
      current = id;
      renderScreen();
      focusHeading(main);
      if (changed) showChapterCard(id);
    },
    openSupplies(itemId) {
      if (lockReason("supplies", store) !== null) return;
      session.returnToNight = session.run !== null;
      current = "supplies";
      renderScreen();
      const control = document.getElementById(`item-${itemId}`);
      if (control instanceof HTMLElement) control.focus();
      else focusHeading(main);
    },
    refresh() {
      renderScreen();
    },
    startNight() {
      const state = store.getState();
      const result = store.getDerived().result;
      if (result === null || state.threat === null) return false;
      const baseline = { household: state.household, inventory: state.inventory, plan: state.plan, threat: state.threat };
      session.run = {
        result,
        decisionAnswers: {},
        minigames: emptyMiniGames(),
        baselineRun: result,
        currentRun: result,
        baseline,
        autopsy: buildAutopsy(result, baseline, catalogs.events),
        applied: [],
        revealed: 0,
        delta: null,
        replayFailed: false,
      };
      session.returnToNight = false;
      withRun(() => store.update((s) => ({ ...s, lastResult: { hoursSurvived: result.hoursSurvived } })));
      if (current !== "night" && current !== "result") ctx.go("night");
      else if (current === "night") renderScreen();
      return true;
    },
    applyFixIds(ids) {
      const run = session.run;
      if (run === null) return;
      // Both sides include tonight's Decision_Answers (Requirement 8.13): the Final_Run before and after.
      const before = summarize(run.currentRun);
      run.applied = ids;
      try {
        const fixed = applyFixes(run.baseline, ids, catalogs.events);
        // Replay: run the night again on the fixed inputs with the answers recorded for this night.
        const replay = runSimulation(fixed, catalogs, seed, run.decisionAnswers);
        withRun(() =>
          store.update((s) => ({ ...s, inventory: fixed.inventory, plan: fixed.plan, lastResult: { hoursSurvived: replay.hoursSurvived } })),
        );
        run.currentRun = replay;
        run.result = replay;
        // Hours, plus the meter at dawn or the night's total damage when the hours do not move.
        run.delta = formatChange(before, summarize(replay), changeTemplates());
        run.replayFailed = false;
      } catch (error) {
        console.error(error);
        run.replayFailed = true;
      }
      screen?.update();
      if (run.delta !== null && !run.replayFailed) {
        const text = t("result.delta", { delta: run.delta });
        setTimeout(() => announceDelta(text), 0);
      }
    },
    updateKeepingRun(change) {
      withRun(() => store.update((s) => ({ ...s, ...change(s.inventory, s.plan) })));
    },
    updateSettings(patch) {
      withRun(() => store.update((s) => ({ ...s, settings: { ...s.settings, ...patch } })));
    },
    earnBadges(ids) {
      withRun(() =>
        store.update((s) => {
          const all = new Set([...s.badges, ...ids]);
          return { ...s, badges: BADGE_IDS.filter((id) => all.has(id)) };
        }),
      );
      store.flush();
    },
  };

  const FACTORIES: Record<ScreenId, (c: ScreenContext) => Screen> = {
    household: householdScreen,
    hunt: huntScreen,
    threat: threatScreen,
    supplies: (c) => suppliesScreen(c, decorateClock),
    night: (c) => nightScreen(c, decorateCard),
    result: (c) => resultScreen(c, decorateFix),
    manual: manualScreen,
  };

  /** Screens whose content is a HUD panel over the app's own 3D backdrop (the screen has no scene of its own). */
  const PANEL_SCREENS: ReadonlySet<ScreenId> = new Set<ScreenId>(["threat", "supplies", "manual"]);
  const backdrop = h("div", { class: "game-scene", "data-testid": "game-backdrop" });

  /** The house at night seen from outside, with the weather of the chosen threat when the scene can draw it. */
  function pushBackdrop(): void {
    const view = sharedHouseView(store.getState().settings.graphics);
    const state = store.getState();
    const renderer = view.activeRenderer();
    const base = buildSceneState({
      renderer,
      household: state.household as SceneHousehold,
      inventory: state.inventory,
      threat: state.threat ?? "hurricane",
      roomMap: catalogs.roomMap,
      card: null,
      dawnCelebration: false,
      hour: 0,
      presentedEventIds: [],
      fallHour: null,
      reduced: typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
      aspect: window.innerWidth / Math.max(1, window.innerHeight),
      quality: view.quality.level === "simple" ? "high" : view.quality.level,
      cameraMoving: false,
      contextLost: false,
    });
    // Only the hurricane has a weather picture so far (the rain); other threats show the calm night.
    view.setScene({ ...base, weather: current === "threat" && state.threat === "hurricane" ? ["rain"] : [] });
  }

  let backdropOff: (() => void) | null = null;
  function mountBackdrop(): void {
    const view = sharedHouseView(store.getState().settings.graphics);
    if (backdrop.parentElement !== appEl) appEl.prepend(backdrop);
    if (view.scenePanel.parentElement !== backdrop) backdrop.append(view.scenePanel);
    view.setView("hero");
    pushBackdrop();
    backdropOff?.();
    backdropOff = view.onChange(pushBackdrop);
    void view.requestThree();
  }

  function unmountBackdrop(): void {
    backdropOff?.();
    backdropOff = null;
    backdrop.remove();
  }

  /** The docked HUD panel that the house keeps clear of (a right-docked panel on desktop, a bottom sheet on phones). */
  let insetPanel: HTMLElement | null = null;
  const insetObserver = typeof ResizeObserver === "function" ? new ResizeObserver(() => syncFrameInset()) : null;
  /** Centers the house in the free area: the Scene_Panel stops at a right-docked panel's left edge, or above a bottom sheet. */
  function syncFrameInset(): void {
    const view = sharedHouseView(store.getState().settings.graphics);
    const panel = insetPanel;
    if (panel === null || !panel.isConnected) {
      view.setFrameInset({ right: 0, bottom: 0 });
      return;
    }
    const rect = panel.getBoundingClientRect();
    const desktop = typeof matchMedia === "function" && matchMedia("(min-width: 900px)").matches;
    if (desktop) {
      // A panel docked on the left would need a left inset, which the scene does not offer: it stays uncovered.
      const docksRight = rect.left > window.innerWidth / 2;
      view.setFrameInset({ right: docksRight ? window.innerWidth - rect.left : 0, bottom: 0 });
    } else {
      view.setFrameInset({ right: 0, bottom: Math.max(0, window.innerHeight - rect.top) });
    }
  }
  function watchInsetPanel(): void {
    insetPanel = main.classList.contains("hud-panel") ? main : main.querySelector<HTMLElement>(".hud-panel");
    insetObserver?.disconnect();
    if (insetPanel !== null) insetObserver?.observe(insetPanel);
    syncFrameInset();
  }

  function renderScreen(): void {
    screen = FACTORIES[current](ctx);
    main.replaceChildren(screen.element);
    const panel = PANEL_SCREENS.has(current);
    const ownScene = screen.element.querySelector(".game-scene") !== null;
    main.className = panel ? `hud-panel game-main game-main--panel game-main--${current}` : ownScene ? "game-main" : "game-main game-main--paper";
    appEl.classList.toggle("app--game", panel);
    if (panel) mountBackdrop();
    else unmountBackdrop();
    watchInsetPanel();
    updateNav();
  }

  function updateNav(): void {
    for (const [id, button] of navButtons) {
      const reason = lockReason(id, store);
      button.disabled = reason !== null;
      if (id === current) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      if (reason === null) button.removeAttribute("aria-describedby");
      else button.setAttribute("aria-describedby", "nav-gate");
    }
    const state = store.getState();
    const messages: string[] = [];
    if (state.threat === null) messages.push(t("gate.threatRequired"));
    if (state.household.survivors.length === 0) messages.push(t("gate.survivorRequired"));
    gate.textContent = messages.join(" ");
    gate.hidden = messages.length === 0;
  }

  let revealSettings: () => void = () => undefined;
  const controls = storageControls(
    ctx,
    storage,
    () => {
      current = "household";
      renderScreen();
    },
    () => revealSettings(),
  );
  const live = createLiveRegion();
  live.id = "app-live";
  const announceDelta = (text: string): void => {
    live.textContent = "";
    setTimeout(() => {
      live.textContent = text;
    }, 30);
  };

  // The saved choice drives the sound engine; the context itself waits for a user action (Requirement 14.3).
  sound.setEnabled(store.getState().settings.soundOn);
  sound.armOnGesture(document);
  // Lane F: music, Ambience and the extra sound effects follow the screen (soundtrack spec).
  mountSoundtrack({ store, session, main, seed: 20261203 });
  store.subscribe(() => sound.setEnabled(store.getState().settings.soundOn));

  store.subscribe(() => {
    if (!keepRun && session.returnToNight !== true) session.run = null;
    screen?.update();
    updateNav();
  });

  // The Unofficial_Notice is a one-line footer under the game (no tape strip: it would cover the text).
  const noticeEl = h("p", { class: "notice hud-notice", role: "note", "aria-label": t("notice.label"), text: t("notice.unofficial") });
  let title: TitleScreen | null = null;
  let loadingShown = false;
  // Back to the title: nothing is lost, because every change is already saved (Requirement 7.10).
  const backToTitle = h("button", { type: "button", class: "title-link", id: "back-to-title", text: t("title.back"), title: t("title.back"), onclick: () => showTitle() });
  const settings = createSettingsPanel({ store, update: (patch) => ctx.updateSettings(patch), idPrefix: "settings", variant: "page", houseView: currentHouseView });
  // The bar shows icons for these three; the tooltip names them for sighted mouse users.
  settings.opener.title = t("settings.open");
  revealSettings = () => settings.open();
  // Export, import and delete-all live in the settings panel, above its Close button.
  settings.panel.insertBefore(controls.element, settings.panel.lastElementChild);
  const pause = createPauseMenu({ openSettings: () => settings.open(), backToTitle: () => showTitle(), available: () => title === null });
  const bar = h(
    "header",
    { class: "hud-bar masthead no-print" },
    h("h1", { class: "hud-bar__logo", text: t("app.title") }),
    h("p", { class: "tagline visually-hidden", text: t("app.tagline") }),
    settings.element,
    pause.button,
    backToTitle,
    nav,
  );
  const appEl = h("div", { class: "app" }, bar, main, noticeEl);
  // The bar's height is the HUD's top inset: panels, toasts and other lanes' HUD read --hud-bar-space and --hud-bar-h.
  // The footer's height is the HUD's bottom inset (--hud-footer-h). A height of 0 means the element is detached
  // (the title screen), so the last measured value stays in place until the app is shown again.
  const setHudMetric = (name: string, px: number): void => {
    if (px > 0) document.documentElement.style.setProperty(name, `${px}px`);
  };
  const syncBarSpace = (): void => {
    setHudMetric("--hud-bar-space", bar.offsetHeight);
    setHudMetric("--hud-bar-h", bar.offsetHeight);
  };
  const syncFooterSpace = (): void => setHudMetric("--hud-footer-h", noticeEl.offsetHeight);
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(syncBarSpace).observe(bar);
    new ResizeObserver(syncFooterSpace).observe(noticeEl);
  }
  window.addEventListener("resize", syncBarSpace);
  window.addEventListener("resize", syncFooterSpace);
  window.addEventListener("resize", () => syncFrameInset());
  function showApp(): void {
    title?.close();
    title = null;
    markTitleSeen();
    root.replaceChildren(appEl, live);
    syncBarSpace();
    renderScreen();
    focusHeading(main);
  }

  function showTitle(): void {
    store.flush();
    // The title has no HUD panel, so the house takes the whole screen again.
    insetPanel = null;
    syncFrameInset();
    title = titleScreen({ catalogs, onStart: showApp, announce: announceText });
    root.replaceChildren(title.element, live);
    title.opened();
    document.getElementById("title-start")?.focus();
    // The first load only: a full-screen loading screen that fades out once House_3D has drawn (or at once on Simple).
    if (!loadingShown) {
      loadingShown = true;
      const loading = createLoadingScreen(sharedHouseView(store.getState().settings.graphics));
      root.append(loading.element);
      loading.start();
    }
  }

  if (titleSeen()) {
    root.replaceChildren(appEl, live);
    syncBarSpace();
    renderScreen();
  } else showTitle();
  controls.showStatus();
  store.subscribe(() => {
    if (store.getStatus().saveFailed) controls.showStatus();
  });
  window.addEventListener("pagehide", () => store.flush());
}

const root = document.getElementById("app");
// /?gallery=art shows the dev-only Art_Gallery (art-pass Requirement 13); Vite drops this branch from production builds.
if (root && import.meta.env.DEV && new URLSearchParams(window.location.search).get("gallery") === "art") void import("./gallery-entry.ts").then((m) => m.mountGalleryEntry(root));
// Dev-only playgrounds at /?playground=walk and /?playground=characters (third-person spec). Vite
// replaces import.meta.env.DEV with false in production, so this branch and its chunks drop out.
else if (root && import.meta.env.DEV && new URLSearchParams(window.location.search).has("playground")) void import("./playground-entry.ts").then((m) => m.mountPlaygroundEntry(root));
// Lane F: /?board=sound is the dev-only Sound_Board; the guard lets the production build drop it.
else if (root && import.meta.env.DEV && new URLSearchParams(window.location.search).get("board") === "sound") {
  void import("./audio/board.ts").then((m) => m.mountSoundBoard(root));
} else if (root) mountApp(root);
