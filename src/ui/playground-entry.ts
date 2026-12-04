// Dev-only playgrounds (third-person spec, Requirement 14.1): /?playground=walk shows Walk_Mode in
// the 3D house, /?playground=characters shows the character lineup, /?playground=night plays a scripted night. app.ts imports this module only
// inside an `import.meta.env.DEV` branch, so a production build contains neither this file nor the
// pages it loads. It holds no three.js code: the pages load by dynamic import() as their own chunks.
import { t } from "../i18n/index.ts";
import { h } from "./dom.ts";
import { tape } from "./identity.ts";
import { createLiveRegion } from "./live-region.ts";
import { probeWebGL2 } from "./proof-entry.ts";

export type PlaygroundKind = "walk" | "characters" | "night";

export function playgroundKind(search: string): PlaygroundKind | null {
  const v = new URLSearchParams(search).get("playground");
  return v === "walk" || v === "characters" || v === "night" ? v : null;
}

export interface PlaygroundShell {
  readonly root: HTMLElement;
  /** The Scene_Panel: parent of the 3D_Canvas and the Walk_Surface. */
  readonly scenePanel: HTMLElement;
  readonly controls: HTMLElement;
  /** The hidden Scene_Mirror (#scene-mirror). */
  readonly mirror: HTMLElement;
  readonly params: URLSearchParams;
}

function createShell(kind: PlaygroundKind): PlaygroundShell {
  const key = kind === "walk" ? "walk.playground" : kind === "night" ? "walk.night" : "character.lineup";
  const notice = h("p", { class: "notice", role: "note", "aria-label": t("notice.label"), text: t("notice.unofficial") });
  tape(notice);
  const head = h("header", { class: "playground__panel playground__head" }, h("h1", { id: "playground-heading", text: t(`${key}.heading`) }), notice);
  const scenePanel = h("div", { class: "playground__scene", id: "playground-scene" });
  const controls = h("section", { class: "playground__panel playground__controls", id: "playground-controls", "aria-label": t(`${key}.heading`), hidden: true });
  const about = h("section", { class: "playground__panel playground__about" }, h("p", { id: "playground-intro", text: t(`${key}.intro`) }));
  const mirror = h("div", { id: "scene-mirror", "data-testid": "scene-mirror", hidden: true, "aria-hidden": "true" });
  const root = h("main", { class: "playground", id: "main", "aria-labelledby": "playground-heading" }, head, scenePanel, controls, about, mirror);
  document.title = t(`${key}.docTitle`);
  return { root, scenePanel, controls, mirror, params: new URLSearchParams(window.location.search) };
}

function unavailable(shell: PlaygroundShell): void {
  shell.scenePanel.replaceChildren(h("p", { class: "playground__fallback", id: "playground-fallback", role: "status", text: t("proof.noWebgl") }));
  shell.mirror.dataset["renderer"] = "simple";
}

export async function mountPlaygroundEntry(root: HTMLElement): Promise<void> {
  const kind = playgroundKind(window.location.search) ?? "walk";
  const shell = createShell(kind);
  root.replaceChildren(shell.root, createLiveRegion());
  if (!probeWebGL2()) {
    unavailable(shell);
    return;
  }
  shell.scenePanel.append(h("p", { class: "playground__fallback", id: "playground-loading", text: t("proof.loading") }));
  try {
    if (kind === "walk") {
      const { mountWalkPlayground } = await import("./three/player/playground.ts");
      shell.scenePanel.replaceChildren();
      mountWalkPlayground(shell, () => unavailable(shell));
    } else if (kind === "night") {
      const { mountNightPlayground } = await import("./three/player/night-playground.ts");
      shell.scenePanel.replaceChildren();
      mountNightPlayground(shell, () => unavailable(shell));
    } else {
      const { mountLineup } = await import("./three/characters/lineup.ts");
      shell.scenePanel.replaceChildren();
      mountLineup(shell);
    }
  } catch (error) {
    console.error(error);
    unavailable(shell);
  }
}
