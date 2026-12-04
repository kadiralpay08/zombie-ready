// The pause menu and the controls overlay: centered .hud-popup dialogs over a dim layer. The 3D keeps drawing
// behind the dim. While either is open <html> carries `data-pause-open`, which Walk_Mode reads to stop taking keys.
import { t } from "../../i18n/index.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";
import { trapFocus } from "./hunt.ts";

export interface PauseMenuOptions {
  /** Open the settings panel (the menu closes first). */
  readonly openSettings: () => void;
  /** Go back to the title screen (the menu closes first). */
  readonly backToTitle: () => void;
  /** False while a screen without game controls shows (the title). */
  readonly available: () => boolean;
}

export interface PauseMenu {
  /** The bar's pause button. */
  readonly button: HTMLButtonElement;
  open(): void;
  openControls(): void;
  close(): void;
  isOpen(): boolean;
}

/** One key-cap chip. */
const cap = (text: string): HTMLElement => h("kbd", { class: "keycap", text });

/** Keys with their meaning, as rows of a definition list. Key names are the keys' own labels, not copy. */
function controlRows(): HTMLElement {
  const row = (keys: HTMLElement[], label: string): HTMLElement[] => [
    h("dt", { class: "controls__keys" }, ...keys),
    h("dd", { class: "controls__what", text: label }),
  ];
  return h(
    "dl",
    { class: "controls__list" },
    ...row([cap("↑"), cap("←"), cap("↓"), cap("→"), cap("W"), cap("A"), cap("S"), cap("D")], t("controls.walk")),
    ...row([cap("Shift")], t("controls.fast")),
    ...row([cap("Space"), cap("E"), cap("F"), cap("Enter")], t("controls.search")),
    ...row([cap("Q"), cap("E")], t("controls.turn")),
    ...row([cap("Esc")], t("controls.pause")),
    ...row([cap("?"), cap("H")], t("controls.help")),
  );
}

/** Keys that must not open the controls overlay (the player is typing). */
function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.matches("input, textarea, select, [contenteditable='true']");
}

/** True when another dialog, popup or open settings panel owns Escape. */
function otherPopupOpen(self: Element | null): boolean {
  const found = document.querySelectorAll(".hud-popup, [role='dialog'], [aria-modal='true'], .settings__panel:not([hidden])");
  for (const el of Array.from(found)) {
    if (el === self || self?.contains(el)) continue;
    if (el instanceof HTMLElement && !el.hidden && el.closest("[hidden]") === null) return true;
  }
  return false;
}

export function createPauseMenu(options: PauseMenuOptions): PauseMenu {
  const button = h("button", {
    type: "button",
    id: "pause-button",
    class: "hud-bar__pause",
    "aria-haspopup": "dialog",
    "aria-label": t("pause.open"),
    title: t("pause.open"),
    text: t("pause.open"),
  });
  const root = document.documentElement;
  let layer: HTMLElement | null = null;
  let returnTo: HTMLElement | null = null;
  let mode: "menu" | "controls" | null = null;
  let fromMenu = false;

  const isOpen = (): boolean => layer !== null;

  function mount(kind: "menu" | "controls"): HTMLElement {
    if (layer === null) {
      returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : button;
      layer = h("div", { class: "pause-layer", "data-testid": "pause-layer" });
      layer.addEventListener("pointerdown", (event) => {
        if (event.target === layer) close();
      });
      document.body.appendChild(layer);
      root.setAttribute("data-pause-open", "");
    }
    mode = kind;
    layer.replaceChildren();
    return layer;
  }

  function dialog(id: string, heading: string, ...children: Node[]): HTMLElement {
    const title = h("h2", { class: "pause-menu__heading", id: `${id}-title`, text: heading, tabindex: "-1" });
    const card = h("div", { class: "hud-popup pause-menu", id, role: "dialog", "aria-modal": "true", "aria-labelledby": `${id}-title` }, title, ...children);
    trapFocus(card);
    card.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (mode === "controls" && fromMenu) openMenu();
      else close();
    });
    return card;
  }

  function openMenu(): void {
    if (!options.available()) return;
    const wasClosed = layer === null;
    const host = mount("menu");
    fromMenu = false;
    const resume = h("button", { type: "button", class: "pause-menu__resume", id: "pause-resume", text: t("pause.resume"), onclick: () => close() });
    const card = dialog(
      "pause-menu",
      t("pause.heading"),
      h(
        "div",
        { class: "pause-menu__actions" },
        resume,
        h("button", { type: "button", id: "pause-controls", text: t("pause.controls"), onclick: () => showControls(true) }),
        h("button", { type: "button", id: "pause-settings", text: t("pause.settings"), onclick: () => leave(options.openSettings) }),
        h("button", { type: "button", id: "pause-title", text: t("pause.title"), onclick: () => leave(options.backToTitle) }),
      ),
    );
    host.append(card);
    button.setAttribute("aria-expanded", "true");
    resume.focus();
    if (wasClosed) announce(t("pause.announce"));
  }

  function showControls(viaMenu: boolean): void {
    if (!options.available()) return;
    const host = mount("controls");
    fromMenu = viaMenu;
    const back = h("button", { type: "button", id: "controls-back", text: viaMenu ? t("controls.back") : t("controls.close"), onclick: () => (viaMenu ? openMenu() : close()) });
    const card = dialog(
      "controls-card",
      t("controls.heading"),
      controlRows(),
      h("p", { class: "controls__extra", text: t("controls.mouse") }),
      h("p", { class: "controls__extra", text: t("controls.gamepad") }),
      back,
    );
    host.append(card);
    back.focus();
  }

  function close(): void {
    if (layer === null) return;
    layer.remove();
    layer = null;
    mode = null;
    root.removeAttribute("data-pause-open");
    button.setAttribute("aria-expanded", "false");
    const target = returnTo;
    returnTo = null;
    if (target !== null && target.isConnected) target.focus();
    else button.focus();
  }

  /** Close without taking focus back, then run an action that moves focus itself. */
  function leave(action: () => void): void {
    returnTo = null;
    close();
    action();
  }

  button.addEventListener("click", () => (isOpen() ? close() : openMenu()));

  // Capture first: whether another popup was open before any handler (which may close it) runs.
  let blocked = false;
  document.addEventListener(
    "keydown",
    (event) => {
      blocked = event.key === "Escape" && !isOpen() && otherPopupOpen(null);
    },
    true,
  );
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !options.available()) return;
    if (event.key === "Escape") {
      if (isOpen() || blocked) return;
      event.preventDefault();
      openMenu();
    } else if ((event.key === "?" || event.key.toLowerCase() === "h") && !isOpen() && !typing(event.target) && !otherPopupOpen(null)) {
      event.preventDefault();
      showControls(false);
    }
  });

  return { button, open: openMenu, openControls: () => showControls(false), close, isOpen };
}
