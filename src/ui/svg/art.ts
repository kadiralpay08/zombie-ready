// Hand-drawn cartoon art as inline SVG markup. Colors come from CSS classes that use the
// design tokens (styles/identity.css), so the markup has no color values. Every piece here
// is decorative: the text next to it carries the meaning, so each SVG is aria-hidden and
// hidden in print (data-decorative).

import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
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
/** Every markup string exported here, for the accessibility tests. */
export const ALL_ART: Readonly<Record<string, string>> = {
  zombieLurking: zombieLurking(),
  zombieDawn: zombieDawn(),
  passIcon: passIcon(),
  failIcon: failIcon(),
  tapeStrip: tapeStrip(),
  ...Object.fromEntries(STAGE_ROOM_IDS.map((room) => [`stageRoom.${room}`, stageRoomArt(room)])),
};
