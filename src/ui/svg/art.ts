// Hand-drawn cartoon art as inline SVG markup. Colors come from CSS classes that use the
// design tokens (styles/identity.css), so the markup has no color values. Every piece here
// is decorative: the text next to it carries the meaning, so each SVG is aria-hidden and
// hidden in print (data-decorative).

import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import { PET_TYPES, SURVIVOR_TYPES } from "../../model/household.ts";
import { BADGE_IDS } from "../../sim/badges.ts";
import type { BadgeId } from "../../sim/badges.ts";
import type { PetType, SurvivorType } from "../../model/household.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
const svg = (viewBox: string, cls: string, body: string): string =>
  `<svg class="${cls}" viewBox="${viewBox}" aria-hidden="true" focusable="false" data-decorative>${body}</svg>`;

/** A goofy shambling zombie, arms out, one eye bigger than the other. */
const LURKING = `
<path class="ink-line z-skin" d="M34 22c6-9 24-10 31-1 6 8 5 20 1 27-4 6-11 9-17 9-8 0-14-3-17-9-4-7-4-18 2-26z"/>
<path class="ink-line z-hair" d="M36 20c3-6 9-8 14-5 4-4 10-3 13 1"/>
<circle class="ink-line z-eye" cx="41" cy="34" r="6.5"/>
<circle class="z-pupil" cx="42.5" cy="35" r="2.4"/>
<circle class="ink-line z-eye" cx="58" cy="33" r="4"/>
<circle class="z-pupil" cx="57.5" cy="33.5" r="1.6"/>
<path class="ink-line" d="M40 47c4 3 12 3 17-1"/>
<path class="ink-thin" d="M43 45v4M48 46v4M53 45v4"/>
<path class="ink-line z-shirt" d="M33 56c5 4 26 4 32 0l4 32H30z"/>
<path class="ink-thin" d="M44 66l3 5 3-5M58 74h5"/>
<path class="ink-line z-skin" d="M34 60c-9 1-17 4-24 6-3 1-3 6 1 6 8-1 16-3 24-4M64 60c9 0 17 2 24 3 3 1 3 6-1 6-8 0-16-1-24-2"/>
<path class="ink-line" d="M38 88l-2 9M60 88l2 9"/>`;

/** The same zombie, eyes shut and yawning, with the sun coming up behind it. */
const DAWN = `
<circle class="ink-line z-sun" cx="74" cy="30" r="14"/>
<path class="ink-thin z-rays" d="M74 8v6M90 14l-4 4M96 30h-6M58 14l4 4"/>
<path class="ink-line z-skin" d="M24 30c6-9 24-10 31-1 6 8 5 20 1 27-4 6-11 9-17 9-8 0-14-3-17-9-4-7-4-18 2-26z"/>
<path class="ink-line" d="M28 40c3 2 7 2 9 0M45 40c3 2 7 2 9 0"/>
<ellipse class="ink-line z-mouth" cx="40" cy="54" rx="5" ry="6"/>
<path class="ink-thin" d="M58 22l4-3M63 26l5-2"/>
<path class="ink-line z-shirt" d="M23 64c5 4 26 4 32 0l4 30H20z"/>
<path class="ink-line z-skin" d="M24 70c-6-6-8-14-5-20M54 70c6-6 8-14 5-20"/>`;

/** A sleepy zombie head for the clock when the household sees dawn. */
export const zombieLurking = (cls = "zombie"): string => svg("0 0 100 100", cls, LURKING);
export const zombieDawn = (cls = "zombie"): string => svg("0 0 100 100", cls, DAWN);

/** A hand-drawn tick for PASS and a cross for FAIL, used next to the text. */
export const passIcon = (): string =>
  svg("0 0 24 24", "icon icon--pass", `<path class="ink-line" d="M4 13c3 2 5 5 6 6 3-6 6-10 10-14"/>`);
export const failIcon = (): string =>
  svg("0 0 24 24", "icon icon--fail", `<path class="ink-line" d="M5 5c5 4 9 9 14 14M19 5c-5 4-9 9-14 14"/>`);

/** A question mark, for a Decision_Card that is waiting or went unanswered. */
export const questionIcon = (): string =>
  svg("0 0 24 24", "icon icon--ask", `<path class="ink-line" d="M8 9c0-5 8-5 8 0 0 3-4 3-4 7M12 20v.5"/>`);

/** A torn strip of duct tape across the top edge of a component. */
export const tapeStrip = (): string =>
  svg("0 0 120 24", "tape", `<path class="tape-fill" d="M2 4l6 2 5-3 7 2 6-2 8 3 7-2 9 2 8-3 7 3 8-2 7 2 9-2 8 3 6-2 7 2 4-1v16l-5 2-7-3-6 2-8-2-7 3-9-2-6 2-8-3-7 2-9-1-6 2-8-3-6 2-7-1-6 2-5-2z"/><path class="tape-lines" d="M10 9h100M10 15h100"/>`);


/** The shared back wall, floor, moonlit window and low fog of every Stage_Room (Night_Stage). */
const ROOM_FRAME = `
<rect class="s-wall" x="0" y="0" width="400" height="300"/>
<rect class="s-floor" x="0" y="232" width="400" height="68"/>
<rect class="s-trim" x="0" y="226" width="400" height="10" rx="5"/>`;
const ROOM_WINDOW = `
<g>
<rect class="s-glass s-line" x="292" y="44" width="76" height="86" rx="20"/>
<circle class="s-moon" cx="320" cy="76" r="11"/>
<path class="s-line-thin" d="M330 44v86M292 87h76"/>
</g>`;
const ROOM_FOG = `
<ellipse class="s-fog" cx="90" cy="262" rx="150" ry="22"/>
<ellipse class="s-fog" cx="320" cy="280" rx="130" ry="18"/>`;
/** Rounded furniture for each room, drawn with thick soft outlines and no sharp points. */
const ROOM_PROPS: Readonly<Record<StageRoomId, string>> = {
  livingRoom: `
<rect class="s-prop s-line" x="26" y="160" width="190" height="72" rx="26"/>
<rect class="s-prop-alt s-line" x="26" y="140" width="48" height="92" rx="22"/>
<rect class="s-prop-alt s-line" x="168" y="140" width="48" height="92" rx="22"/>
<circle class="s-prop-alt s-line" cx="121" cy="178" r="14"/>
<rect class="s-prop s-line" x="246" y="170" width="14" height="62" rx="7"/>
<ellipse class="s-warm s-line" cx="253" cy="160" rx="28" ry="20"/>`,
  kitchen: `
<rect class="s-prop s-line" x="20" y="164" width="210" height="68" rx="14"/>
<circle class="s-prop-alt s-line" cx="64" cy="176" r="12"/>
<circle class="s-prop-alt s-line" cx="104" cy="176" r="12"/>
<circle class="s-warm s-line" cx="170" cy="122" r="24"/>
<path class="s-line-thin" d="M170 60v38"/>
<rect class="s-prop s-line" x="252" y="110" width="26" height="122" rx="13"/>`,
  garage: `
<rect class="s-prop s-line" x="40" y="168" width="230" height="52" rx="26"/>
<path class="s-prop-alt s-line" d="M84 168c10-34 40-44 70-44s56 10 68 44z"/>
<circle class="s-wheel s-line" cx="88" cy="222" r="20"/>
<circle class="s-wheel s-line" cx="222" cy="222" r="20"/>
<circle class="s-warm s-line" cx="266" cy="190" r="9"/>`,
  bedroom: `
<rect class="s-prop s-line" x="24" y="164" width="214" height="68" rx="20"/>
<rect class="s-prop-alt s-line" x="24" y="190" width="214" height="42" rx="18"/>
<ellipse class="s-pillow s-line" cx="68" cy="174" rx="30" ry="14"/>
<rect class="s-prop s-line" x="252" y="176" width="40" height="56" rx="12"/>
<ellipse class="s-warm s-line" cx="272" cy="162" rx="9" ry="14"/>`,
  bathroom: `
<rect class="s-pillow s-line" x="30" y="168" width="200" height="64" rx="28"/>
<rect class="s-prop s-line" x="30" y="150" width="200" height="30" rx="15"/>
<circle class="s-glass s-line" cx="104" cy="92" r="34"/>
<rect class="s-prop-alt s-line" x="252" y="176" width="44" height="56" rx="22"/>`,
  frontDoor: `
<path class="s-prop s-line" d="M126 232V120c0-34 24-52 54-52s54 18 54 52v112z"/>
<circle class="s-warm s-line" cx="212" cy="168" r="8"/>
<rect class="s-prop-alt s-line" x="96" y="222" width="168" height="16" rx="8"/>
<ellipse class="s-warm s-line" cx="60" cy="120" rx="14" ry="22"/>`,
  basement: `
<rect class="s-prop s-line" x="30" y="206" width="70" height="26" rx="10"/>
<rect class="s-prop s-line" x="30" y="180" width="54" height="26" rx="10"/>
<rect class="s-prop-alt s-line" x="150" y="192" width="60" height="40" rx="12"/>
<rect class="s-prop-alt s-line" x="210" y="164" width="60" height="68" rx="12"/>
<circle class="s-warm s-line" cx="70" cy="110" r="16"/>
<path class="s-line-thin" d="M70 60v34"/>`,
  yard: `
<circle class="s-moon-big s-line" cx="300" cy="80" r="34"/>
<rect class="s-prop s-line" x="86" y="150" width="26" height="82" rx="13"/>
<circle class="s-leaf s-line" cx="99" cy="120" r="46"/>
<circle class="s-leaf s-line" cx="64" cy="146" r="28"/>
<circle class="s-leaf s-line" cx="136" cy="146" r="28"/>
<rect class="s-prop-alt s-line" x="190" y="190" width="22" height="42" rx="11"/>
<rect class="s-prop-alt s-line" x="226" y="190" width="22" height="42" rx="11"/>
<rect class="s-prop-alt s-line" x="262" y="190" width="22" height="42" rx="11"/>
<rect class="s-prop-alt s-line" x="184" y="204" width="106" height="12" rx="6"/>`,
};
/** One Stage_Room tile of the home cross-section. Decorative: no text, no color values. */
export const stageRoomArt = (room: StageRoomId): string =>
  `<svg class="stage-room-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" data-decorative>${ROOM_FRAME}${room === "yard" ? "" : ROOM_WINDOW}${ROOM_PROPS[room]}${ROOM_FOG}</svg>`;
/* ------------------------------------------------------------------------------------------
 * Family_Avatars: one original rounded cartoon per Survivor_Type and Pet type, in six
 * reactions. Each kind has its own silhouette (a size, a prop or a tail) so the kinds stay
 * apart in grayscale. Colors live in CSS classes (styles/avatars.css), never in the markup.
 * ---------------------------------------------------------------------------------------- */
export type AvatarKind = SurvivorType | PetType;
export const AVATAR_KINDS: readonly AvatarKind[] = [...SURVIVOR_TYPES, ...PET_TYPES];
export const AVATAR_REACTIONS = ["idle", "cheer", "wince", "shrug", "zombified", "celebrate"] as const;
export type AvatarReaction = (typeof AVATAR_REACTIONS)[number];

type ArmPose = "down" | "up" | "tuck" | "out" | "droop";
const ARM_POSE: Readonly<Record<AvatarReaction, ArmPose>> = {
  idle: "down",
  cheer: "up",
  wince: "tuck",
  shrug: "out",
  zombified: "droop",
  celebrate: "up",
};

/** Round to one decimal so the markup stays short. */
const n = (v: number): number => Math.round(v * 10) / 10;

/** Eyes and mouth for a head with centre (cx, cy) and radius r. */
function face(cx: number, cy: number, r: number, reaction: AvatarReaction): string {
  const dx = r * 0.38;
  const ey = cy - r * 0.08;
  const my = cy + r * 0.42;
  const eL = cx - dx;
  const eR = cx + dx;
  const d = r * 0.16;
  const dot = (x: number, y: number, rad: number): string => `<circle class="av-eye" cx="${n(x)}" cy="${n(y)}" r="${n(rad)}"/>`;
  const dotR = Math.max(1.6, r * 0.11);
  switch (reaction) {
    case "idle":
      return `${dot(eL, ey, dotR)}${dot(eR, ey, dotR)}<path class="av-mark" d="M${n(cx - r * 0.2)} ${n(my)}Q${n(cx)} ${n(my + r * 0.22)} ${n(cx + r * 0.2)} ${n(my)}"/>`;
    case "cheer":
    case "celebrate":
      return (
        `<path class="av-mark" d="M${n(eL - d)} ${n(ey + d * 0.5)}Q${n(eL)} ${n(ey - d * 1.3)} ${n(eL + d)} ${n(ey + d * 0.5)}M${n(eR - d)} ${n(ey + d * 0.5)}Q${n(eR)} ${n(ey - d * 1.3)} ${n(eR + d)} ${n(ey + d * 0.5)}"/>` +
        `<path class="av-mouth" d="M${n(cx - r * 0.3)} ${n(my - r * 0.05)}Q${n(cx)} ${n(my + r * 0.5)} ${n(cx + r * 0.3)} ${n(my - r * 0.05)}z"/>`
      );
    case "wince":
      return (
        `<path class="av-mark" d="M${n(eL - d)} ${n(ey - d)}L${n(eL + d)} ${n(ey)}L${n(eL - d)} ${n(ey + d)}M${n(eR + d)} ${n(ey - d)}L${n(eR - d)} ${n(ey)}L${n(eR + d)} ${n(ey + d)}"/>` +
        `<path class="av-mark" d="M${n(cx - r * 0.25)} ${n(my)}Q${n(cx - r * 0.1)} ${n(my - r * 0.14)} ${n(cx)} ${n(my)}Q${n(cx + r * 0.1)} ${n(my + r * 0.14)} ${n(cx + r * 0.25)} ${n(my)}"/>` +
        `<ellipse class="av-drop" cx="${n(cx + r * 0.95)}" cy="${n(cy - r * 0.45)}" rx="${n(r * 0.14)}" ry="${n(r * 0.2)}"/>`
      );
    case "shrug":
      return (
        `${dot(eL + r * 0.08, ey, dotR)}${dot(eR + r * 0.08, ey, dotR)}` +
        `<path class="av-mark" d="M${n(eL - d)} ${n(ey - r * 0.3)}L${n(eL + d)} ${n(ey - r * 0.36)}M${n(eR - d)} ${n(ey - r * 0.22)}L${n(eR + d)} ${n(ey - r * 0.22)}"/>` +
        `<path class="av-mark" d="M${n(cx - r * 0.2)} ${n(my + 1)}L${n(cx + r * 0.2)} ${n(my - 1)}"/>`
      );
    case "zombified":
      return (
        `<circle class="av-eye-white" cx="${n(eL)}" cy="${n(ey)}" r="${n(r * 0.22)}"/>${dot(eL + r * 0.06, ey + r * 0.04, r * 0.09)}` +
        `<circle class="av-eye-white" cx="${n(eR)}" cy="${n(ey + r * 0.04)}" r="${n(r * 0.13)}"/>${dot(eR - r * 0.02, ey + r * 0.06, r * 0.06)}` +
        `<path class="av-mouth" d="M${n(cx - r * 0.46)} ${n(my - r * 0.08)}Q${n(cx)} ${n(my + r * 0.6)} ${n(cx + r * 0.46)} ${n(my - r * 0.14)}z"/>` +
        `<rect class="av-tooth" x="${n(cx - r * 0.12)}" y="${n(my - r * 0.02)}" width="${n(r * 0.2)}" height="${n(r * 0.2)}" rx="${n(r * 0.06)}"/>`
      );
  }
}

/** One arm from the shoulder, ending in a round hand. Poses are chosen by reaction. */
function arm(sx: number, sy: number, side: 1 | -1, reach: number, pose: ArmPose): string {
  const p = (x: number, y: number): string => `${n(x)} ${n(y)}`;
  let d: string;
  let hx: number;
  let hy: number;
  switch (pose) {
    case "down":
      hx = sx + side * reach * 0.15;
      hy = sy + reach;
      d = `M${p(sx, sy)}Q${p(sx + side * reach * 0.35, sy + reach * 0.5)} ${p(hx, hy)}`;
      break;
    case "up":
      hx = sx + side * reach * 0.45;
      hy = sy - reach * 0.95;
      d = `M${p(sx, sy)}Q${p(sx + side * reach * 0.7, sy - reach * 0.3)} ${p(hx, hy)}`;
      break;
    case "tuck":
      hx = sx - side * reach * 0.05;
      hy = sy + reach * 0.8;
      d = `M${p(sx, sy)}Q${p(sx + side * reach * 0.55, sy + reach * 0.5)} ${p(hx, hy)}`;
      break;
    case "out":
      hx = sx + side * reach * 0.95;
      hy = sy - reach * 0.1;
      d = `M${p(sx, sy)}L${p(sx + side * reach * 0.75, sy + reach * 0.45)}L${p(hx, hy)}`;
      break;
    case "droop":
      hx = sx + side * reach * 0.1;
      hy = sy + reach * 1.15;
      d = `M${p(sx, sy)}C${p(sx + side * reach * 0.6, sy + reach * 0.2)} ${p(sx + side * reach * 0.5, sy + reach * 0.9)} ${p(hx, hy)}`;
      break;
  }
  return `<path class="av-limb-edge" d="${d}"/><path class="av-limb" d="${d}"/><circle class="av-hand av-ol" cx="${n(hx)}" cy="${n(hy)}" r="${n(reach * 0.18 + 1.2)}"/>`;
}

interface FigureSpec {
  /** Drawn first: tails, ears, packs, pigtails. */
  readonly back?: string;
  readonly legs?: string;
  readonly torso: string;
  readonly head: { readonly cx: number; readonly cy: number; readonly r: number; readonly faceCy: number };
  /** Between the head and the face: hair, a snout. */
  readonly hair?: string;
  /** After the face: glasses, a nose, whiskers. */
  readonly extras?: string;
  /** Shoulder points and arm length; pets have none. */
  readonly arms?: { readonly left: readonly [number, number]; readonly right: readonly [number, number]; readonly reach: number };
  /** Drawn last: a cane. */
  readonly front?: string;
  /** Tilt of the whole figure in degrees. */
  readonly lean?: number;
}

const pill = (cls: string, x: number, y: number, w: number, h: number): string =>
  `<rect class="${cls} av-ol" x="${x}" y="${y}" width="${w}" height="${h}" rx="${n(w / 2)}"/>`;

const FIGURES: Readonly<Record<AvatarKind, FigureSpec>> = {
  adult: {
    legs: pill("av-pants", 36, 86, 12, 25) + pill("av-pants", 52, 86, 12, 25),
    torso: `<rect class="av-cloth av-ol" x="31" y="46" width="38" height="46" rx="17"/>`,
    head: { cx: 50, cy: 30, r: 17, faceCy: 32 },
    hair: `<path class="av-hair av-ol" d="M33 29c-1-13 9-19 17-19s18 6 17 19c-6-7-27-7-34 0z"/>`,
    arms: { left: [34, 56], right: [66, 56], reach: 28 },
  },
  teen: {
    back: `<rect class="av-pack av-ol" x="60" y="52" width="17" height="30" rx="8.5"/>`,
    legs: pill("av-pants", 38, 85, 10, 26) + pill("av-pants", 52, 85, 10, 26),
    torso: `<rect class="av-cloth av-ol" x="35" y="48" width="30" height="42" rx="15"/>`,
    head: { cx: 50, cy: 35, r: 15, faceCy: 37 },
    hair: `<path class="av-hair av-ol" d="M35 34c-2-12 8-19 15-19 9 0 15 6 14 19-3-5-8-8-14-6-6 1-11 3-15 6z"/>`,
    arms: { left: [37, 57], right: [63, 57], reach: 26 },
  },
  child: {
    back: `<circle class="av-hair av-ol" cx="30" cy="50" r="7"/><circle class="av-hair av-ol" cx="70" cy="50" r="7"/>`,
    legs: pill("av-pants", 40, 92, 9, 19) + pill("av-pants", 51, 92, 9, 19),
    torso: `<rect class="av-cloth av-ol" x="37" y="70" width="26" height="28" rx="13"/>`,
    head: { cx: 50, cy: 52, r: 19, faceCy: 55 },
    hair: `<path class="av-hair av-ol" d="M32 50c0-14 8-20 18-20s18 6 18 20c-6-7-30-7-36 0z"/>`,
    arms: { left: [39, 78], right: [61, 78], reach: 20 },
  },
  infant: {
    back: `<ellipse class="av-pants av-ol" cx="40" cy="113" rx="6" ry="4"/><ellipse class="av-pants av-ol" cx="60" cy="113" rx="6" ry="4"/>`,
    torso: `<ellipse class="av-cloth av-ol" cx="50" cy="100" rx="17" ry="14"/>`,
    head: { cx: 50, cy: 64, r: 23, faceCy: 67 },
    hair: `<path class="av-curl" d="M50 41c-4-8 6-9 6-4s-5 4-4 1"/>`,
    arms: { left: [36, 98], right: [64, 98], reach: 14 },
  },
  olderAdult: {
    legs: pill("av-pants", 36, 86, 12, 25) + pill("av-pants", 52, 86, 12, 25),
    torso: `<rect class="av-cloth av-ol" x="30" y="48" width="38" height="44" rx="19"/>`,
    head: { cx: 46, cy: 33, r: 16, faceCy: 35 },
    hair: `<circle class="av-hair av-ol" cx="46" cy="14" r="8"/><path class="av-hair av-ol" d="M31 34c-1-10 4-14 8-15 0 6-3 9-8 15zM61 34c1-10-4-14-8-15 0 6 3 9 8 15z"/>`,
    extras: `<circle class="av-glass" cx="39.9" cy="33.7" r="5.4"/><circle class="av-glass" cx="52.1" cy="33.7" r="5.4"/><path class="av-glass" d="M45.3 33.7h1.4"/>`,
    arms: { left: [33, 58], right: [65, 58], reach: 26 },
    front: `<path class="av-cane" d="M82 112V76c0-9-13-9-13 0"/>`,
    lean: -4,
  },
  dog: {
    back: `<path class="av-tail" d="M24 90c-12-4-14-18-6-24"/><ellipse class="av-ear av-ol" cx="33" cy="54" rx="8" ry="15" transform="rotate(14 33 54)"/><ellipse class="av-ear av-ol" cx="67" cy="54" rx="8" ry="15" transform="rotate(-14 67 54)"/>`,
    legs: `<ellipse class="av-fur av-ol" cx="36" cy="109" rx="8" ry="5"/><ellipse class="av-fur av-ol" cx="64" cy="109" rx="8" ry="5"/>`,
    torso: `<ellipse class="av-fur av-ol" cx="50" cy="92" rx="28" ry="16"/>`,
    head: { cx: 50, cy: 52, r: 18, faceCy: 54 },
    hair: `<ellipse class="av-fur-light av-ol" cx="50" cy="63" rx="11" ry="9"/>`,
    extras: `<ellipse class="av-nose" cx="50" cy="58" rx="3.6" ry="2.4"/>`,
  },
  cat: {
    back: `<path class="av-tail" d="M68 104c20 4 24-14 14-28"/>`,
    legs: `<ellipse class="av-fur av-ol" cx="41" cy="111" rx="7" ry="4.5"/><ellipse class="av-fur av-ol" cx="59" cy="111" rx="7" ry="4.5"/>`,
    torso: `<ellipse class="av-fur av-ol" cx="50" cy="90" rx="21" ry="22"/>`,
    head: { cx: 50, cy: 50, r: 18, faceCy: 52 },
    hair: `<path class="av-fur av-ol" d="M34 40c-2-12 0-22 4-24 6 2 11 7 13 12z"/><path class="av-fur av-ol" d="M66 40c2-12 0-22-4-24-6 2-11 7-13 12z"/>`,
    extras: `<ellipse class="av-nose" cx="50" cy="56" rx="2.6" ry="1.8"/><path class="av-whisker" d="M31 54h-12M31 60l-11 4M69 54h12M69 60l11 4"/>`,
  },
  other: {
    back: `<circle class="av-ear av-ol" cx="27" cy="46" r="9"/><circle class="av-ear av-ol" cx="73" cy="46" r="9"/>`,
    legs: `<ellipse class="av-fur av-ol" cx="36" cy="108" rx="9" ry="5"/><ellipse class="av-fur av-ol" cx="64" cy="108" rx="9" ry="5"/>`,
    torso: `<circle class="av-fur av-ol" cx="50" cy="72" r="32"/><ellipse class="av-fur-light" cx="50" cy="97" rx="15" ry="8"/>`,
    head: { cx: 50, cy: 72, r: 0, faceCy: 70 },
    hair: `<path class="av-curl" d="M50 40c-5-7 5-9 5-4"/>`,
  },
};

const SUN = `<path class="av-sun av-ol" d="M6 112a44 44 0 0 1 88 0z"/><path class="av-ray" d="M12 52l7 4M88 52l-7 4M26 30l5 5M74 30l-5 5"/>`;

/**
 * One Family_Avatar. `kind` picks the silhouette, `reaction` the face, arms and extras.
 * The "other" pet is a round critter whose body is its head, so its face sits on the body.
 */
export function avatarSvg(kind: AvatarKind, reaction: AvatarReaction): string {
  const spec = FIGURES[kind];
  const { cx, cy, r, faceCy } = spec.head;
  const faceR = kind === "other" ? 24 : r;
  const tilt = reaction === "zombified" ? ` transform="rotate(9 ${cx} ${cy})"` : "";
  const headClass = kind === "dog" || kind === "cat" ? "av-fur" : "av-skin";
  const headCircle = r > 0 ? `<circle class="${headClass} av-ol" cx="${cx}" cy="${cy}" r="${r}"/>` : "";
  const head = `<g${tilt}>${headCircle}${spec.hair ?? ""}${face(cx, faceCy, faceR, reaction)}${spec.extras ?? ""}</g>`;
  const pose = ARM_POSE[reaction];
  const arms = spec.arms === undefined ? "" : arm(...spec.arms.left, -1, spec.arms.reach, pose) + arm(...spec.arms.right, 1, spec.arms.reach, pose);
  const lean = spec.lean === undefined ? "" : ` transform="rotate(${spec.lean} 50 112)"`;
  const body = `${reaction === "celebrate" ? SUN : ""}<g${lean}>${spec.back ?? ""}${spec.legs ?? ""}${spec.torso}${head}${arms}${spec.front ?? ""}</g>`;
  return svg("0 0 100 120", `avatar-svg avatar-svg--${kind} avatar-svg--${reaction}`, body);
}

/* ------------------------------------------------------------------------------------------
 * Wick, the Ghost_Guide: a small lantern ghost. Round pale-green body, wobbly hem, big kind eyes,
 * a tiny smile and a lantern in one stubby arm. Original; colors live in CSS (styles/ghost.css).
 * ---------------------------------------------------------------------------------------- */
export const WICK_EXPRESSIONS = ["neutral", "cheer", "wince"] as const;
export type WickExpression = (typeof WICK_EXPRESSIONS)[number];

const WICK_EYES: Readonly<Record<WickExpression, string>> = {
  neutral: `<circle class="w-eye" cx="40" cy="50" r="6"/><circle class="w-eye" cx="62" cy="50" r="6"/><circle class="w-shine" cx="42" cy="48" r="2"/><circle class="w-shine" cx="64" cy="48" r="2"/>`,
  cheer: `<path class="w-stroke" d="M33 53q7-11 14 0M55 53q7-11 14 0"/>`,
  wince: `<path class="w-stroke" d="M34 47l11 5-11 5M68 47l-11 5 11 5"/>`,
};
const WICK_MOUTH: Readonly<Record<WickExpression, string>> = {
  neutral: `<path class="w-stroke" d="M45 67q6 5 12 0"/>`,
  cheer: `<path class="w-mouth" d="M42 64q9 14 18 0z"/>`,
  wince: `<path class="w-stroke" d="M43 70q4-5 8 0t8 0"/>`,
};
/** The lantern arm: down and to the side, or raised when Wick cheers. */
const WICK_ARM: Readonly<Record<WickExpression, string>> = {
  neutral: `<path class="w-arm" d="M78 76q10 2 14 10"/><g transform="translate(91 86) scale(1.4)">${wickLantern()}</g>`,
  cheer: `<path class="w-arm" d="M78 72q12-4 15-18"/><g transform="translate(93 50) scale(1.4)">${wickLantern()}</g>`,
  wince: `<path class="w-arm" d="M78 78q8 4 11 11"/><g transform="translate(89 88) scale(1.4)">${wickLantern()}</g>`,
};

function wickLantern(): string {
  return `<circle class="w-glow" cx="0" cy="6" r="14"/><path class="w-handle" d="M-5 -2q5-9 10 0"/><rect class="w-lantern" x="-7" y="-2" width="14" height="16" rx="6"/>`;
}

export function wickSvg(expression: WickExpression): string {
  const body = `<path class="w-body" d="M20 62C20 30 34 14 50 14s30 16 30 48v38q-7 12-13 2-8 10-17 0-9 10-17 0-6 10-13-2z"/><path class="w-arm" d="M22 76q-9 3-11 12"/>${WICK_EYES[expression]}${WICK_MOUTH[expression]}<ellipse class="w-blush" cx="32" cy="62" rx="5" ry="3"/><ellipse class="w-blush" cx="70" cy="62" rx="5" ry="3"/>${WICK_ARM[expression]}`;
  return svg("0 0 110 120", `wick-svg wick-svg--${expression}`, body);
}

/** The haunted house on its hill under the moon, with soft fog: the banner behind the masthead. */
export const hauntedSkyline = (): string =>
  `<svg class="skyline" viewBox="0 0 800 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" data-decorative>
<circle class="s-moon-big" cx="110" cy="44" r="26"/>
<ellipse class="s-fog" cx="140" cy="118" rx="180" ry="16"/>
<path class="k-hill" d="M0 140V112q120-28 260-8t260 10 280-6v32z"/>
<g class="k-house">
<rect x="520" y="62" width="150" height="56" rx="8"/>
<path class="k-roof" d="M508 66 595 26l87 40z"/>
<rect x="640" y="36" width="22" height="34" rx="6"/>
<rect x="676" y="78" width="60" height="40" rx="8"/>
<path class="k-roof" d="M670 82l36-26 36 26z"/>
</g>
<rect class="s-warm" x="545" y="78" width="16" height="22" rx="8"/>
<rect class="s-warm" x="585" y="78" width="16" height="22" rx="8"/>
<rect class="s-warm" x="690" y="92" width="14" height="18" rx="7"/>
<path class="k-door" d="M625 118v-22q10-14 20 0v22z"/>
<ellipse class="s-fog" cx="560" cy="124" rx="220" ry="14"/>
<ellipse class="s-fog" cx="330" cy="132" rx="200" ry="12"/>
</svg>`;

/* ------------------------------------------------------------------------------------------
 * Stars and Badges for the Result screen (game-feel Requirements 11 and 12). Round, soft shapes;
 * the text beside each one says "N of 3 stars" or "Earned" / "Locked". Colors live in rewards.css.
 * ---------------------------------------------------------------------------------------- */
/** A chubby five-point star with rounded tips: filled for an earned star, outlined for an empty one. */
export const starIcon = (filled: boolean): string =>
  svg(
    "0 0 48 48",
    `star-icon star-icon--${filled ? "filled" : "empty"}`,
    `<path class="star-body" d="M24 5c2 0 3 1 4 4l3 7 8 1c3 .5 4 2 2 5l-6 6 2 8c.5 3-1 4-4 3l-9-5-9 5c-3 1-4.500 0-4-3l2-8-6-6c-2-3-1-4.500 2-5l8-1 3-7c1-3 2-4 4-4z"/>${filled ? `<circle class="star-eye" cx="19" cy="25" r="1.800"/><circle class="star-eye" cx="29" cy="25" r="1.800"/><path class="star-smile" d="M20 30c2 2 6 2 8 0"/>` : ""}`,
  );

const BADGE_GLYPHS: Readonly<Record<BadgeId, string>> = {
  // A rising sun over the horizon.
  firstDawn: `<path class="badge-glyph" d="M13 31h22M17 31a7 7 0 0 1 14 0M24 17v3M14 21l2 2M34 21l-2 2"/>`,
  // Three little stars in a row.
  threeStars: `<circle class="badge-glyph-fill" cx="14" cy="26" r="3.500"/><circle class="badge-glyph-fill" cx="24" cy="21" r="4.500"/><circle class="badge-glyph-fill" cx="34" cy="26" r="3.500"/>`,
  // A lightning-free thought bubble with a spark.
  quickThinker: `<path class="badge-glyph" d="M15 27c-3-5 1-10 6-9 2-4 9-4 11 1 5 0 6 7 1 8-3 3-9 3-11 0-3 1-6 1-7 0zM20 36l-2 3M26 36l-1 4"/>`,
  // A rounded backpack with a pocket.
  fullGoBag: `<path class="badge-glyph" d="M16 21c0-6 16-6 16 0v14c0 2-2 3-4 3H20c-2 0-4-1-4-3zM20 28h8M21 17c0-4 6-4 6 0"/>`,
  // A flashlight with a soft beam.
  beamFinder: `<path class="badge-glyph" d="M13 20h8v8h-8zM21 21l6-3v12l-6-3zM30 20l6-3M30 24h7M30 28l6 3"/>`,
};

/** A round medal with a glyph for one Badge; `earned` fills it, locked is an outline. */
export const badgeIcon = (id: BadgeId, earned: boolean): string =>
  svg(
    "0 0 48 48",
    `badge-icon badge-icon--${earned ? "earned" : "locked"}`,
    `<circle class="badge-disc" cx="24" cy="24" r="21"/>${BADGE_GLYPHS[id]}`,
  );

/** Every markup string exported here, for the accessibility tests. */
export const ALL_ART: Readonly<Record<string, string>> = {
  ...Object.fromEntries(AVATAR_KINDS.flatMap((kind) => AVATAR_REACTIONS.map((reaction) => [`avatar.${kind}.${reaction}`, avatarSvg(kind, reaction)]))),
  ...Object.fromEntries(WICK_EXPRESSIONS.map((expression) => [`wick.${expression}`, wickSvg(expression)])),
  zombieLurking: zombieLurking(),
  zombieDawn: zombieDawn(),
  passIcon: passIcon(),
  failIcon: failIcon(),
  questionIcon: questionIcon(),
  tapeStrip: tapeStrip(),
  starFilled: starIcon(true),
  starEmpty: starIcon(false),
  ...Object.fromEntries(BADGE_IDS.flatMap((id) => [[`badge.${id}.earned`, badgeIcon(id, true)], [`badge.${id}.locked`, badgeIcon(id, false)]])),
  hauntedSkyline: hauntedSkyline(),
  ...Object.fromEntries(STAGE_ROOM_IDS.map((room) => [`stageRoom.${room}`, stageRoomArt(room)])),
};
