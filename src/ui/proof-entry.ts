// The /?proof=3d entry (showtime task 1.13; removed in Group 2 with the 3D_Proof). It sits in the
// main chunk and holds no three.js code: it builds the page shell (heading, Unofficial_Notice and
// explanation on solid panels), probes WebGL2 and loads src/ui/three/proof.ts by dynamic import(),
// so three.js arrives only as the Three_Chunk (Requirements 51.3, 51.4, 54.2). Without WebGL2, or
// when the chunk or the renderer fails, it shows the text of Requirement 48.7 instead.
import { t } from "../i18n/index.ts";
import { h } from "./dom.ts";
import { tape } from "./identity.ts";

/** True when the page query asks for the 3D_Proof (`?proof=3d`). */
export function isProofQuery(search: string): boolean {
  return new URLSearchParams(search).get("proof") === "3d";
}

/** WebGL_Support: a throwaway canvas that gets a webgl2 context. */
export function probeWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl === null) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export interface ProofShell {
  readonly root: HTMLElement;
  /** The Scene_Panel: parent of the one 3D_Canvas, or of the fallback text. */
  readonly scenePanel: HTMLElement;
  /** The controls panel, filled by the proof once House_3D runs. */
  readonly controls: HTMLElement;
  /** The hidden Scene_Mirror (#scene-mirror). */
  readonly mirror: HTMLElement;
  readonly reducedMotion: () => boolean;
}

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

export function createProofShell(): ProofShell {
  const notice = h("p", { class: "notice", role: "note", "aria-label": t("notice.label"), text: t("notice.unofficial") });
  tape(notice);
  const head = h("header", { class: "proof__panel proof__head" }, h("h1", { id: "proof-heading", text: t("proof.heading") }), notice);
  const scenePanel = h("div", { class: "proof__scene", id: "proof-scene" });
  const controls = h("section", { class: "proof__panel proof__controls", id: "proof-controls", "aria-labelledby": "proof-controls-heading", hidden: true });
  const about = h("section", { class: "proof__panel proof__about" }, h("p", { id: "proof-intro", text: t("proof.intro") }));
  const mirror = h("div", { id: "scene-mirror", "data-testid": "scene-mirror", hidden: true, "aria-hidden": "true" });
  const root = h("main", { class: "proof", id: "main", "aria-labelledby": "proof-heading" }, head, scenePanel, controls, about, mirror);
  return { root, scenePanel, controls, mirror, reducedMotion: () => window.matchMedia(REDUCED_QUERY).matches };
}

/** Show the no-WebGL text in the Scene_Panel and write a Simple Scene_Mirror (Requirements 48.7, 49.6, 50.7). */
export function showUnavailable(shell: ProofShell, contextLost: boolean): void {
  shell.scenePanel.replaceChildren(h("p", { class: "proof__fallback", id: "proof-fallback", role: "status", text: t("proof.noWebgl") }));
  shell.controls.hidden = true;
  shell.controls.replaceChildren();
  shell.mirror.replaceChildren();
  const attrs: Record<string, string> = {
    renderer: "simple",
    quality: "simple",
    motion: shell.reducedMotion() ? "reduced" : "full",
    frames: "0",
    "draw-calls": "0",
    triangles: "0",
    particles: "0",
    "lightning-count": "0",
    "lifted-walls": "",
    "flashlight-beam": "off",
    "context-lost": String(contextLost),
    // Simple for any reason means the Quality_Level `simple` (Requirements 56.10, 56.14).
    quality: "simple",
    "quality-measuring": "false",
  };
  for (const [name, value] of Object.entries(attrs)) shell.mirror.setAttribute(`data-${name}`, value);
}

/** Mount the 3D_Proof into `root`. The Three_Chunk is requested only when WebGL2 is present. */
export async function mountProofEntry(root: HTMLElement): Promise<void> {
  const shell = createProofShell();
  document.title = t("proof.docTitle");
  root.replaceChildren(shell.root);
  if (!probeWebGL2()) {
    showUnavailable(shell, false);
    return;
  }
  shell.scenePanel.append(h("p", { class: "proof__fallback", id: "proof-loading", text: t("proof.loading") }));
  try {
    const { mountProof } = await import("./three/proof.ts");
    shell.scenePanel.replaceChildren();
    mountProof(shell, { onUnavailable: (lost) => showUnavailable(shell, lost) });
  } catch (error) {
    console.error(error);
    showUnavailable(shell, false);
  }
}
