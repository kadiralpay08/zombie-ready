// The Simple_Stage room art (showtime task 3.8, Requirements 2.1 to 2.16): one hand-drawn cartoon
// cross-section room per Stage_Room as inline SVG markup. Each Prop of Requirement 2 is one group
// marked `data-prop` with the ids of src/sim/room-props.ts, so the Simple renderer shows the same
// Props as House_3D. Colors come from CSS classes (styles/simple-stage.css) that read the Design_Tokens,
// so the markup has no color values. Shapes are rounded with thick soft outlines, never spiky.
// Decorative: aria-hidden, no text, and `data-decorative` hides it in print.
import { STAGE_ROOM_IDS } from "../../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../../data/loaders/room-map.loader.ts";
import { ROOM_PROPS } from "../../sim/room-props.ts";
import type { PropId } from "../../sim/room-props.ts";

/** One Prop: a group with its `data-prop` id. */
const prop = (id: PropId, body: string): string => `<g data-prop="${id}">${body}</g>`;

/** Back wall, floor, trim and a soft baseboard shared by the rooms; the room tokens come from the CSS. */
const FRAME = `<rect class="r-wall" x="0" y="0" width="400" height="300"/>
<rect class="r-floor" x="0" y="232" width="400" height="68"/>
<rect class="r-trim r-line" x="-6" y="224" width="412" height="14" rx="7"/>`;

/** A rounded window: warm amber when lit, night blue when dark (the root's `data-windows`). */
const windowAt = (x: number, y: number, w: number, h: number): string =>
  `<g class="r-window"><rect class="r-glass r-line" x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 3}"/><path class="r-line-thin" d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}"/></g>`;

/** Low fog is part of every room, behind and in front of nothing that carries text. */
const FOG = `<ellipse class="r-fog" cx="90" cy="266" rx="150" ry="20"/><ellipse class="r-fog" cx="320" cy="284" rx="130" ry="16"/>`;

const PROP_ART: Readonly<Record<PropId, string>> = {
  // livingRoom
  sofa: prop(
    "sofa",
    `<rect class="r-fabric r-line" x="22" y="170" width="200" height="62" rx="26"/>
<rect class="r-fabric-alt r-line" x="22" y="146" width="48" height="86" rx="22"/>
<rect class="r-fabric-alt r-line" x="174" y="146" width="48" height="86" rx="22"/>
<rect class="r-cushion r-line" x="78" y="178" width="38" height="30" rx="14"/>
<rect class="r-cushion r-line" x="126" y="178" width="38" height="30" rx="14"/>`,
  ),
  tv: prop(
    "tv",
    `<rect class="r-wood r-line" x="244" y="190" width="100" height="42" rx="12"/>
<rect class="r-metal r-line" x="248" y="120" width="92" height="64" rx="14"/>
<rect class="r-screen" x="256" y="128" width="76" height="48" rx="8"/>`,
  ),
  window: prop("window", windowAt(250, 40, 96, 64)),
  // kitchen
  stove: prop(
    "stove",
    `<rect class="r-appliance r-line" x="24" y="150" width="96" height="82" rx="14"/>
<circle class="r-dial r-line-thin" cx="50" cy="168" r="10"/>
<circle class="r-dial r-line-thin" cx="94" cy="168" r="10"/>
<rect class="r-glass r-line-thin" x="40" y="188" width="64" height="32" rx="12"/>`,
  ),
  fridge: prop(
    "fridge",
    `<rect class="r-appliance r-line" x="296" y="72" width="76" height="160" rx="22"/>
<path class="r-line-thin" d="M296 130h76"/>
<rect class="r-metal r-line-thin" x="352" y="90" width="7" height="28" rx="3.5"/>
<rect class="r-metal r-line-thin" x="352" y="142" width="7" height="40" rx="3.5"/>`,
  ),
  table: prop(
    "table",
    `<ellipse class="r-wood r-line" cx="190" cy="178" rx="62" ry="16"/>
<rect class="r-wood-dark r-line" x="170" y="190" width="40" height="42" rx="10"/>
<circle class="r-glass r-line-thin" cx="190" cy="160" r="9"/>`,
  ),
  // garage
  car: prop(
    "car",
    `<path class="r-car r-line" d="M40 206c0-18 6-26 22-30l30-34c8-8 20-12 40-12h24c24 0 36 10 48 34l22 8c14 4 18 14 18 34v12H40z"/>
<path class="r-glass r-line-thin" d="M104 170l22-24c6-6 14-8 30-8h14c14 0 22 8 30 32z"/>
<circle class="r-tire r-line" cx="98" cy="222" r="22"/>
<circle class="r-tire r-line" cx="224" cy="222" r="22"/>
<circle class="r-lamp-on r-line-thin" cx="276" cy="192" r="8"/>`,
  ),
  generator: prop(
    "generator",
    `<rect class="r-generator r-line" x="300" y="176" width="82" height="56" rx="16"/>
<circle class="r-dial r-line-thin" cx="326" cy="196" r="9"/>
<rect class="r-metal r-line-thin" x="344" y="188" width="26" height="10" rx="5"/>
<path class="r-line-thin" d="M312 232v8M370 232v8"/>`,
  ),
  "tool-wall": prop(
    "tool-wall",
    `<rect class="r-wood r-line" x="40" y="30" width="150" height="76" rx="14"/>
<rect class="r-metal r-line-thin" x="56" y="46" width="14" height="44" rx="7"/>
<circle class="r-metal r-line-thin" cx="96" cy="58" r="12"/>
<rect class="r-metal r-line-thin" x="118" y="44" width="12" height="50" rx="6"/>
<rect class="r-cushion r-line-thin" x="146" y="48" width="28" height="38" rx="10"/>`,
  ),
  // bedroom
  bed: prop(
    "bed",
    `<rect class="r-wood r-line" x="22" y="148" width="224" height="84" rx="22"/>
<rect class="r-fabric-alt r-line" x="30" y="186" width="208" height="46" rx="18"/>
<ellipse class="r-cushion r-line" cx="76" cy="176" rx="34" ry="16"/>`,
  ),
  lamp: prop(
    "lamp",
    `<rect class="r-wood r-line" x="270" y="176" width="52" height="56" rx="14"/>
<rect class="r-metal r-line-thin" x="292" y="150" width="8" height="28" rx="4"/>
<ellipse class="r-lamp-on r-line" cx="296" cy="140" rx="24" ry="20"/>`,
  ),
  // bathroom
  tub: prop(
    "tub",
    `<rect class="r-appliance r-line" x="28" y="168" width="224" height="64" rx="30"/>
<rect class="r-appliance r-line" x="28" y="148" width="224" height="34" rx="17"/>
<ellipse class="r-water" cx="140" cy="178" rx="84" ry="9"/>
<circle class="r-metal r-line-thin" cx="236" cy="132" r="9"/>
<path class="r-line-thin" d="M236 141v8"/>`,
  ),
  // frontDoor
  door: prop(
    "door",
    `<path class="r-wood r-line" d="M120 232V116c0-36 26-56 60-56s60 20 60 56v116z"/>
<path class="r-glass r-line-thin" d="M150 120c0-16 12-26 30-26s30 10 30 26z"/>
<circle class="r-lamp-on r-line-thin" cx="222" cy="170" r="8"/>`,
  ),
  "coat-hooks": prop(
    "coat-hooks",
    `<rect class="r-wood r-line" x="290" y="96" width="92" height="16" rx="8"/>
<circle class="r-metal r-line-thin" cx="312" cy="112" r="6"/>
<circle class="r-metal r-line-thin" cx="360" cy="112" r="6"/>
<path class="r-fabric r-line" d="M298 118c0 30 4 56 14 62 12-6 14-30 14-62z"/>`,
  ),
  // basement
  stairs: prop(
    "stairs",
    `<rect class="r-wood r-line" x="26" y="204" width="100" height="28" rx="10"/>
<rect class="r-wood r-line" x="26" y="176" width="76" height="28" rx="10"/>
<rect class="r-wood r-line" x="26" y="148" width="52" height="28" rx="10"/>`,
  ),
  shelves: prop(
    "shelves",
    `<rect class="r-wood r-line" x="160" y="86" width="112" height="146" rx="14"/>
<path class="r-line" d="M160 134h112M160 182h112"/>
<rect class="r-fabric r-line-thin" x="174" y="104" width="30" height="28" rx="9"/>
<rect class="r-fabric-alt r-line-thin" x="220" y="152" width="34" height="28" rx="9"/>
<rect class="r-cushion r-line-thin" x="178" y="198" width="38" height="32" rx="9"/>`,
  ),
  "water-heater": prop(
    "water-heater",
    `<rect class="r-appliance r-line" x="308" y="104" width="66" height="128" rx="30"/>
<circle class="r-dial r-line-thin" cx="341" cy="140" r="9"/>
<path class="r-line-thin" d="M341 104v-18"/>`,
  ),
  // yard
  fence: prop(
    "fence",
    `<rect class="r-wood r-line" x="170" y="164" width="24" height="68" rx="12"/>
<rect class="r-wood r-line" x="206" y="164" width="24" height="68" rx="12"/>
<rect class="r-wood r-line" x="242" y="164" width="24" height="68" rx="12"/>
<rect class="r-wood-dark r-line" x="162" y="186" width="112" height="14" rx="7"/>`,
  ),
  trees: prop(
    "trees",
    `<rect class="r-wood-dark r-line" x="78" y="150" width="26" height="82" rx="13"/>
<circle class="r-leaf r-line" cx="91" cy="116" r="44"/>
<circle class="r-leaf r-line" cx="56" cy="142" r="26"/>
<circle class="r-leaf r-line" cx="126" cy="142" r="26"/>`,
  ),
  moon: prop("moon", `<circle class="r-moon r-line" cx="318" cy="76" r="32"/><circle class="r-moon-shade" cx="330" cy="68" r="8"/>`),
};

/** The windows of a room that has one beside its Props (the living room's window is a Prop). */
const EXTRA: Readonly<Partial<Record<StageRoomId, string>>> = {
  kitchen: windowAt(150, 50, 76, 56),
  bedroom: windowAt(288, 40, 84, 72),
  frontDoor: windowAt(296, 22, 72, 52),
  bathroom: windowAt(290, 44, 70, 60),
};

/** The Prop ids this art draws for a room, in display order (the same as `propsOf`). */
export function roomPropIds(room: StageRoomId): readonly PropId[] {
  return ROOM_PROPS[room];
}

/** One Stage_Room of the cross-section. Windows follow the root's `data-windows`, lit or dark. */
export function roomArt(room: StageRoomId): string {
  const props = ROOM_PROPS[room].map((id) => PROP_ART[id]).join("");
  // Back-wall props first, so the furniture stands in front of the window.
  return `<svg class="room-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false" data-decorative>${FRAME}${EXTRA[room] ?? ""}${props}${FOG}</svg>`;
}

/** Every room's markup, in room-map order. */
export const ALL_ROOM_ART: Readonly<Record<StageRoomId, string>> = Object.fromEntries(STAGE_ROOM_IDS.map((r) => [r, roomArt(r)])) as Record<StageRoomId, string>;
