// Share_Card: a 1200 by 630 PNG drawn in the browser with the canvas API (game-feel Requirement 13).
// Nothing is uploaded: the image lives in a blob URL and goes to disk only when the user downloads it.
import { t } from "../../i18n/index.ts";
import { h } from "../dom.ts";
import { announce } from "../live-region.ts";
import { avatarSvg } from "../svg/art.ts";
import avatarCss from "../styles/avatars.css?raw";
import { reactionForEnd } from "./avatars.ts";
import { SHARE_TOKENS, shareLayout, standaloneAvatarSvg, wrapLines } from "./share-layout.ts";
import type { ShareColors, ShareInput, ShareLayout, ShareToken } from "./share-layout.ts";

/** How long to wait for the fonts before drawing with whatever is loaded (Requirement 13.1: 2 s in all). */
const FONT_WAIT_MS = 1000;

function readColors(): ShareColors {
  const style = getComputedStyle(document.documentElement);
  const entries = SHARE_TOKENS.map((name) => [name, style.getPropertyValue(`--${name}`).trim()] as const);
  return Object.fromEntries(entries) as Record<ShareToken, string>;
}

const readFont = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Wait for the self-hosted fonts (Requirement 13.8). A font that never arrives does not block the card. */
async function fontsReady(display: string, body: string): Promise<void> {
  const loading = Promise.all([
    document.fonts.load(`48px ${display}`),
    document.fonts.load(`24px ${body}`),
    document.fonts.load(`700 24px ${body}`),
  ]).then(() => document.fonts.ready);
  await Promise.race([loading, new Promise<void>((done) => setTimeout(done, FONT_WAIT_MS))]);
}

async function rasterize(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = document.createElement("img");
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A chubby five-point star with round joins, centred on (cx, cy). */
function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.55;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawBackdrop(ctx: CanvasRenderingContext2D, layout: ShareLayout, c: ShareColors): void {
  const { width, height } = layout;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, c["night-950"]);
  sky.addColorStop(1, c["night-800"]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Warm light only for a dawn; a zombified night gets a soft ghost glow instead.
  const glow = ctx.createRadialGradient(width / 2, height * 0.72, 20, width / 2, height * 0.72, width * 0.55);
  const dawn = layout.outcome === "dawn";
  glow.addColorStop(0, dawn ? c["candle-amber"] : c["ghost-purple-deep"]);
  glow.addColorStop(1, c["night-950"]);
  ctx.globalAlpha = dawn ? 0.45 : 0.35;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  // Soft low fog in layered ellipses.
  ctx.fillStyle = c["ghost-purple"];
  for (const [x, y, rx, ry, alpha] of [
    [180, 600, 360, 46, 0.12],
    [620, 622, 420, 40, 0.1],
    [1040, 596, 320, 50, 0.12],
  ] as const) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draw the card onto a canvas. Needs the fonts to be loaded already. */
async function paint(canvas: HTMLCanvasElement, layout: ShareLayout): Promise<void> {
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("no 2d canvas");
  const c = readColors();
  const display = readFont("--font-display");
  const body = readFont("--font-body");
  const members = await Promise.all(
    layout.avatars.map((a) => rasterize(standaloneAvatarSvg(avatarSvg(a.kind, reactionForEnd(layout)), avatarCss, c))),
  );
  drawBackdrop(ctx, layout, c);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  const mid = layout.width / 2;

  ctx.fillStyle = c["ghost-green"];
  ctx.font = `44px ${display}`;
  ctx.fillText(layout.brand, mid, 66);

  ctx.fillStyle = c["night-text"];
  ctx.font = `64px ${display}`;
  const headlineLines = wrapLines(layout.headline, layout.width - 160, (s) => ctx.measureText(s).width);
  headlineLines.slice(0, 2).forEach((line, i) => ctx.fillText(line, mid, 142 + i * 66));

  // Three stars, then the same fact as text.
  const starY = 196;
  ctx.lineJoin = "round";
  ctx.lineWidth = 8;
  for (let i = 0; i < 3; i++) {
    starPath(ctx, mid + (i - 1) * 84, starY, 34);
    if (i < layout.stars) {
      ctx.fillStyle = c["candle-amber"];
      ctx.strokeStyle = c["night-950"];
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = c["night-text-muted"];
      ctx.stroke();
    }
  }
  ctx.fillStyle = c["night-text"];
  ctx.font = `700 30px ${body}`;
  ctx.fillText(layout.starsText, mid, 270);
  ctx.fillStyle = c["ghost-green"];
  ctx.font = `700 30px ${body}`;
  ctx.fillText(layout.threatText, mid, 308);

  layout.avatars.forEach((a, i) => {
    const image = members[i];
    if (image !== undefined) ctx.drawImage(image, a.x, a.y, a.width, a.height);
  });
  if (layout.moreText !== null) {
    ctx.fillStyle = c["night-text"];
    ctx.font = `700 30px ${body}`;
    ctx.textAlign = "left";
    ctx.fillText(layout.moreText, layout.moreX, 318 + 90);
    ctx.textAlign = "center";
  }

  // The short Unofficial_Notice sits on a solid panel.
  ctx.fillStyle = c["night-950"];
  ctx.fillRect(0, layout.height - 96, layout.width, 96);
  ctx.fillStyle = c["night-text"];
  ctx.font = `24px ${body}`;
  const notice = wrapLines(layout.notice, layout.width - 120, (s) => ctx.measureText(s).width);
  notice.slice(0, 2).forEach((line, i) => ctx.fillText(line, mid, layout.height - 54 + i * 32));
}

/** Draw the Share_Card and return it as a PNG. Rejects if the browser cannot make the image. */
export async function createShareImage(input: ShareInput): Promise<Blob> {
  const layout = shareLayout(input);
  await fontsReady(readFont("--font-display"), readFont("--font-body"));
  const canvas = document.createElement("canvas");
  canvas.width = layout.width;
  canvas.height = layout.height;
  await paint(canvas, layout);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob === null ? reject(new Error("no image")) : resolve(blob)), "image/png");
  });
}

export interface ShareMaker {
  (input: ShareInput): Promise<Blob>;
}

export interface ShareControl {
  readonly element: HTMLElement;
  /** Forget the picture when the result changes, so it never shows an old night. */
  clear(): void;
}

/** The Result screen's "Make share image" control with its preview, download link and error text. */
export function createShareControl(getInput: () => ShareInput | null, make: ShareMaker = createShareImage): ShareControl {
  const button = h("button", { type: "button", id: "share-make", "data-testid": "share-make", text: t("share.make") });
  const status = h("p", { class: "hint", id: "share-status", "data-testid": "share-status" });
  const error = h("p", { class: "field-error", id: "share-error", "data-testid": "share-error", role: "alert" });
  error.hidden = true;
  const preview = h("img", { class: "share__preview", id: "share-preview", "data-testid": "share-preview", alt: "" });
  const download = h("a", { class: "button", id: "share-download", "data-testid": "share-download", download: t("share.filename"), text: t("share.download") });
  const picture = h("div", { class: "share__picture" }, preview, download);
  picture.hidden = true;
  const note = h("p", { class: "hint", text: t("share.privacy") });
  const element = h(
    "section",
    { class: "share", "aria-labelledby": "share-title", "data-testid": "share" },
    h("h3", { id: "share-title", text: t("share.heading") }),
    note,
    button,
    status,
    error,
    picture,
  );
  let url: string | null = null;
  let busy = false;

  function clear(): void {
    if (url !== null) URL.revokeObjectURL(url);
    url = null;
    preview.removeAttribute("src");
    preview.alt = "";
    download.removeAttribute("href");
    picture.hidden = true;
    status.textContent = "";
  }

  button.addEventListener("click", () => {
    const input = getInput();
    if (input === null) return;
    error.hidden = true;
    error.textContent = "";
    if (busy) return;
    busy = true;
    status.textContent = t("share.working");
    make(input).then(
      (blob) => {
        clear();
        url = URL.createObjectURL(blob);
        preview.src = url;
        preview.alt = shareLayout(input).alt;
        download.href = url;
        picture.hidden = false;
        status.textContent = t("share.ready");
        busy = false;
        announce(t("share.ready"));
      },
      () => {
        status.textContent = "";
        error.textContent = t("share.error");
        error.hidden = false;
        busy = false;
      },
    );
  });

  return { element, clear };
}
