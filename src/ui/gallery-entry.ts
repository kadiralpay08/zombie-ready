// The dev-only Art_Gallery at /?gallery=art (art-pass Requirement 13). app.ts imports this module
// only inside an `import.meta.env.DEV` branch, so the production build contains none of it. It
// builds the page shell (heading, Unofficial_Notice, explanation and controls on solid panels, the
// Scene_Panel and the hidden Scene_Mirror), probes WebGL2 and loads src/ui/three/art/gallery.ts by
// dynamic import(), so three.js arrives only as the Three_Chunk.
import { t } from "../i18n/index.ts";
import { h } from "./dom.ts";
import { tape } from "./identity.ts";
import "./styles/gallery.css";

export interface GalleryShell {
  readonly root: HTMLElement;
  /** The Scene_Panel: parent of the one 3D_Canvas, or of the fallback text. */
  readonly scenePanel: HTMLElement;
  /** The controls panel, filled once House_3D runs. */
  readonly controls: HTMLElement;
  /** The hidden Scene_Mirror (#scene-mirror). */
  readonly mirror: HTMLElement;
}

/** True when the page query asks for the Art_Gallery (`?gallery=art`). */
export function isGalleryQuery(search: string): boolean {
  return new URLSearchParams(search).get("gallery") === "art";
}

/** WebGL_Support: a throwaway canvas that gets a webgl2 context. */
function probeWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl === null) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function createGalleryShell(): GalleryShell {
  const notice = h("p", { class: "notice", role: "note", "aria-label": t("notice.label"), text: t("notice.unofficial") });
  tape(notice);
  const head = h("header", { class: "gallery__panel gallery__head" }, h("h1", { id: "gallery-heading", text: t("gallery.heading") }), h("p", { id: "gallery-intro", text: t("gallery.intro") }), notice);
  const scenePanel = h("div", { class: "gallery__scene", id: "gallery-scene" });
  const controls = h("section", { class: "gallery__panel gallery__controls", id: "gallery-controls", "aria-label": t("gallery.views"), hidden: true });
  const mirror = h("div", { id: "scene-mirror", "data-testid": "scene-mirror", hidden: true, "aria-hidden": "true" });
  const root = h("main", { class: "gallery", id: "main", "aria-labelledby": "gallery-heading" }, head, scenePanel, controls, mirror);
  return { root, scenePanel, controls, mirror };
}

/** Show the no-WebGL text and a Simple Scene_Mirror (showtime Requirement 48.7). */
export function showGalleryUnavailable(shell: GalleryShell): void {
  shell.scenePanel.replaceChildren(h("p", { class: "gallery__fallback", id: "gallery-fallback", role: "status", text: t("gallery.noWebgl") }));
  shell.controls.hidden = true;
  shell.controls.replaceChildren();
  shell.mirror.replaceChildren();
  for (const [name, value] of Object.entries({ renderer: "simple", frames: "0", "draw-calls": "0", triangles: "0" })) shell.mirror.setAttribute(`data-${name}`, value);
}

/** Mount the Art_Gallery into `root`. The Three_Chunk is requested only when WebGL2 is present. */
export async function mountGalleryEntry(root: HTMLElement): Promise<void> {
  const shell = createGalleryShell();
  document.title = t("gallery.docTitle");
  root.replaceChildren(shell.root);
  if (!probeWebGL2()) {
    showGalleryUnavailable(shell);
    return;
  }
  shell.scenePanel.append(h("p", { class: "gallery__fallback", id: "gallery-loading", text: t("gallery.loading") }));
  try {
    const { mountGallery } = await import("./three/art/gallery.ts");
    shell.scenePanel.replaceChildren();
    mountGallery(shell, { onUnavailable: () => showGalleryUnavailable(shell) });
  } catch (error) {
    console.error(error);
    showGalleryUnavailable(shell);
  }
}
