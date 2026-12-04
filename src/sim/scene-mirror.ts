// The Scene_Mirror serializer and parser (Requirements 50.4 to 50.6, 50.9, 50.11, 50.12, 2.10).
// Pure: `serializeScene` turns a Scene_State into a plain element tree of `data-*` attributes,
// and `parseScene` rebuilds the Scene_State from it. The two are a round-trip pair.
// `house-view.ts` (task 3.7) writes the tree into the hidden `#scene-mirror` element.
// The mirror holds member ids only, never typed names (Requirement 50.9).
import { isStageRoomId } from "../data/loaders/room-map.loader.ts";
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import { isValidPetLook, isValidSurvivorLook } from "../model/look.ts";
import type { PetLook, SurvivorLook } from "../model/look.ts";
import { AVATAR_REACTIONS, WICK_EXPRESSIONS, isPetType, isSurvivorType } from "./scene.ts";
import type { AvatarReaction, QualityLevel, SceneAvatar, SceneItem, ScenePreview, SceneRoom, SceneState, WickExpression } from "./scene.ts";

export type MirrorAttrs = Readonly<Record<string, string>>;

/** One element of the mirror: its `data-*` attributes and its children. */
export interface MirrorElement {
  readonly attrs: MirrorAttrs;
  readonly children: readonly MirrorElement[];
}

/** Render counters, written after each rendered frame; 0 frames, draw calls and triangles under Simple (Requirement 50.7). */
export interface MirrorCounters {
  readonly frames: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly dpr: number;
}

export const ZERO_COUNTERS: MirrorCounters = { frames: 0, drawCalls: 0, triangles: 0, dpr: 1 };

const SURVIVOR_LOOK_ATTRS = {
  skinTone: "data-look-skin",
  hairStyle: "data-look-hair-style",
  hairColor: "data-look-hair-color",
  outfitColor: "data-look-outfit",
  accessory: "data-look-accessory",
  mobilityAid: "data-look-mobility",
} as const satisfies Record<keyof SurvivorLook, string>;

const PET_LOOK_ATTRS = {
  coatColor: "data-look-coat",
  coatPattern: "data-look-pattern",
  collarColor: "data-look-collar",
} as const satisfies Record<keyof PetLook, string>;

const leaf = (attrs: MirrorAttrs): MirrorElement => ({ attrs, children: [] });
const list = (ids: readonly string[]): string => ids.join(" ");

function lookAttrs(look: SurvivorLook | PetLook): Record<string, string> {
  const out: Record<string, string> = {};
  if ("skinTone" in look) for (const [k, a] of Object.entries(SURVIVOR_LOOK_ATTRS)) out[a] = look[k as keyof SurvivorLook];
  else for (const [k, a] of Object.entries(PET_LOOK_ATTRS)) out[a] = look[k as keyof PetLook];
  return out;
}

/** The root attributes and children of the mirror for one Scene_State and the last render counters. */
export function serializeScene(scene: SceneState, counters: MirrorCounters = ZERO_COUNTERS): MirrorElement {
  const simple = scene.renderer === "simple";
  const attrs: Record<string, string> = {
    "data-renderer": scene.renderer,
    "data-room": scene.room,
    "data-weather": list(scene.weather),
    "data-windows": scene.windows,
    "data-far-windows": scene.farWindows,
    "data-lights": scene.lights,
    "data-flashlight": scene.flashlight,
    "data-flashlight-beam": scene.flashlightBeam,
    "data-lifted-walls": list(scene.liftedWalls),
    "data-quality": scene.quality,
    "data-dawn-mix": scene.dawnMix.toFixed(2),
    "data-water-level": scene.waterLevel.toFixed(2),
    "data-camera": scene.camera,
    "data-motion": scene.motion,
    "data-particles": String(scene.particles),
    "data-shake-count": String(scene.shakeCount),
    "data-frames": String(simple ? 0 : counters.frames),
    "data-draw-calls": String(simple ? 0 : counters.drawCalls),
    "data-triangles": String(simple ? 0 : counters.triangles),
    "data-dpr": String(counters.dpr),
    "data-context-lost": String(scene.contextLost),
  };
  const children: MirrorElement[] = [
    ...scene.rooms.map((r) => ({ attrs: { "data-room": r.room }, children: r.props.map((p) => leaf({ "data-prop": p })) })),
    ...scene.items.map((i) => leaf({ "data-item": i.itemId, "data-spot": i.spot, "data-item-room": i.room, "data-held": String(i.held) })),
    ...scene.avatars.map((a) => leaf({ "data-member": a.memberId, "data-type": a.type, "data-reaction": a.reaction, ...lookAttrs(a.look) })),
    leaf({ "data-expression": scene.wick.expression }),
  ];
  if (scene.preview !== null) {
    const p = scene.preview;
    children.push(
      leaf({ "data-preview": p.memberId, "data-type": p.type, "data-preview-renderer": p.renderer, "data-turntable": p.turntable, ...lookAttrs(p.look) }),
    );
  }
  return { attrs, children };
}

// --- Parser ---

function fail(what: string, value: unknown): never {
  throw new Error(`Scene_Mirror: invalid ${what}: ${JSON.stringify(value)}`);
}

function get(attrs: MirrorAttrs, name: string): string {
  const v = attrs[name];
  if (typeof v !== "string") fail(`missing ${name}`, attrs);
  return v;
}

function oneOf<T extends string>(attrs: MirrorAttrs, name: string, options: readonly T[]): T {
  const v = get(attrs, name);
  if (!(options as readonly string[]).includes(v)) fail(name, v);
  return v as T;
}

function num(attrs: MirrorAttrs, name: string): number {
  const v = get(attrs, name);
  const n = Number(v);
  if (v.trim() === "" || !Number.isFinite(n)) fail(name, v);
  return n;
}

function ids(attrs: MirrorAttrs, name: string): string[] {
  const v = get(attrs, name);
  return v === "" ? [] : v.split(" ");
}

function room(attrs: MirrorAttrs, name: string): StageRoomId {
  const v = get(attrs, name);
  if (!isStageRoomId(v)) fail(name, v);
  return v;
}

function bool(attrs: MirrorAttrs, name: string): boolean {
  return oneOf(attrs, name, ["true", "false"]) === "true";
}

function readSurvivorLook(attrs: MirrorAttrs): SurvivorLook {
  const look = Object.fromEntries(Object.entries(SURVIVOR_LOOK_ATTRS).map(([k, a]) => [k, get(attrs, a)]));
  if (!isValidSurvivorLook(look)) fail("survivor look", look);
  return look;
}

function readPetLook(attrs: MirrorAttrs): PetLook {
  const look = Object.fromEntries(Object.entries(PET_LOOK_ATTRS).map(([k, a]) => [k, get(attrs, a)]));
  if (!isValidPetLook(look)) fail("pet look", look);
  return look;
}

function readAvatar(attrs: MirrorAttrs): SceneAvatar {
  const memberId = get(attrs, "data-member");
  const type = get(attrs, "data-type");
  const reaction: AvatarReaction = oneOf(attrs, "data-reaction", AVATAR_REACTIONS);
  if (isSurvivorType(type)) return { memberId, type, reaction, look: readSurvivorLook(attrs) };
  if (isPetType(type)) return { memberId, type, reaction, look: readPetLook(attrs) };
  return fail("data-type", type);
}

function readPreview(attrs: MirrorAttrs): ScenePreview {
  const memberId = get(attrs, "data-preview");
  const type = get(attrs, "data-type");
  const renderer = oneOf(attrs, "data-preview-renderer", ["3d", "simple"] as const);
  const turntable = oneOf(attrs, "data-turntable", ["turning", "paused", "still"] as const);
  if (isSurvivorType(type)) return { memberId, type, renderer, turntable, look: readSurvivorLook(attrs) };
  if (isPetType(type)) return { memberId, type, renderer, turntable, look: readPetLook(attrs) };
  return fail("data-type", type);
}

/** Rebuild the Scene_State from a mirror tree. Throws on any missing or invalid value. */
export function parseScene(mirror: MirrorElement): SceneState {
  const a = mirror.attrs;
  const rooms: SceneRoom[] = [];
  const items: SceneItem[] = [];
  const avatars: SceneAvatar[] = [];
  let expression: WickExpression | null = null;
  let preview: ScenePreview | null = null;
  for (const child of mirror.children) {
    const c = child.attrs;
    if ("data-room" in c) rooms.push({ room: room(c, "data-room"), props: child.children.map((p) => get(p.attrs, "data-prop")) });
    else if ("data-item" in c)
      items.push({ itemId: get(c, "data-item"), spot: get(c, "data-spot"), room: room(c, "data-item-room"), held: bool(c, "data-held") });
    else if ("data-member" in c) avatars.push(readAvatar(c));
    else if ("data-expression" in c) expression = oneOf(c, "data-expression", WICK_EXPRESSIONS);
    else if ("data-preview" in c) preview = readPreview(c);
    else fail("child", c);
  }
  if (expression === null) fail("Wick", "missing data-expression child");
  return {
    renderer: oneOf(a, "data-renderer", ["3d", "simple", "iso"] as const),
    room: room(a, "data-room"),
    rooms,
    items,
    avatars,
    wick: { expression },
    weather: ids(a, "data-weather"),
    windows: oneOf(a, "data-windows", ["lit", "dark"] as const),
    farWindows: oneOf(a, "data-far-windows", ["lit", "dark"] as const),
    lights: oneOf(a, "data-lights", ["on", "off"] as const),
    flashlight: oneOf(a, "data-flashlight", ["on", "off"] as const),
    flashlightBeam: oneOf(a, "data-flashlight-beam", ["on", "off"] as const),
    liftedWalls: ids(a, "data-lifted-walls"),
    quality: oneOf<QualityLevel>(a, "data-quality", ["high", "medium", "low", "simple"]),
    dawnMix: num(a, "data-dawn-mix"),
    waterLevel: num(a, "data-water-level"),
    camera: oneOf(a, "data-camera", ["moving", "still"] as const),
    motion: oneOf(a, "data-motion", ["full", "reduced"] as const),
    particles: num(a, "data-particles"),
    shakeCount: num(a, "data-shake-count"),
    preview,
    contextLost: bool(a, "data-context-lost"),
  };
}
