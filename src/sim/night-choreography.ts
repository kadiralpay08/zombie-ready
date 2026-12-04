// Night_Choreography (third-person Requirements 20 and 21): which room, gathering formation, action,
// mood and hand prop the family shows for each card of The Night. A pure, deterministic table lookup:
// no DOM, no three.js. Every Event id with each outcome (pass, fail, zombified) and every
// Decision_Question with each answer (correct, wrong, unanswered) maps to one Choreo. The rooms come
// from the Room_Map and from the question's own `room`, so the family stands where the camera looks
// (Showtime Requirement 1.15). Actions are friendly cartoon acting: no gore, nothing scary.
import type { StageRoomId } from "../data/loaders/room-map.loader.ts";
import type { ThreatId } from "../model/threat.ts";
import { REST_POSE, heldPose } from "./animation.ts";
import { BASE_YAW_DEG } from "./camera.ts";
import type { Limb, Pose, ReactionId } from "./animation.ts";
import { PORTALS, WALK_SPEED, findPath, isWalkable, levelOfRoom, portalArrival, roomAt, stageMarkOf } from "./navigation.ts";
import type { FloorPoint, Level, NavGrid, NavPoint, Portal } from "./navigation.ts";

/** The fixed list of things the family can act out. */
export const NIGHT_ACTIONS = [
  "checkRadio",
  "gatherClose",
  "lookAround",
  "shineFlashlights",
  "chargePhone",
  "rockBaby",
  "peekPantry",
  "carryWater",
  "firstAid",
  "searchGlasses",
  "checkMedicine",
  "shutValve",
  "packBags",
  "maskUp",
  "huddleBlankets",
  "washUp",
  "checkDetector",
  "waveWhistle",
  "crouchCover",
  "lookOutWindow",
  "holdPet",
  "cheer",
  "slump",
  "shrug",
  "zombieShuffle",
  "celebrate",
] as const;
export type NightAction = (typeof NIGHT_ACTIONS)[number];

/** How the family stands in the room: close together, in a row, in a half circle, or spread out. */
export const FORMATIONS = ["huddle", "line", "arc", "scatter"] as const;
export type Formation = (typeof FORMATIONS)[number];

export const MOODS = ["happy", "worried", "silly"] as const;
export type Mood = (typeof MOODS)[number];

/** Small things a member holds for some actions. */
export const PROP_IDS = ["radio", "flashlight", "phone", "waterJug", "can", "firstAid", "blanket"] as const;
export type PropId = (typeof PROP_IDS)[number];

export const EVENT_OUTCOMES = ["pass", "fail", "zombified"] as const;
export type EventOutcome = (typeof EVENT_OUTCOMES)[number];
export const DECISION_ANSWERS = ["correct", "wrong", "unanswered"] as const;
export type DecisionAnswer = (typeof DECISION_ANSWERS)[number];

export type NightCard =
  | { readonly kind: "event"; readonly id: string; readonly outcome: EventOutcome }
  | { readonly kind: "decision"; readonly id: string; readonly answer: DecisionAnswer };

export interface Choreo {
  readonly room: StageRoomId;
  readonly formation: Formation;
  readonly action: NightAction;
  readonly mood: Mood;
  /** The prop shown in the hands, if the action uses one. */
  readonly prop: PropId | null;
  /** The reaction Wick and the pets play. */
  readonly reaction: ReactionId;
}

/** What the choreography needs from the bundled catalogs (a structural subset of `Catalogs`). */
export interface ChoreoCatalog {
  readonly roomMap: Readonly<Record<string, StageRoomId>>;
  readonly decisions: readonly { readonly id: string; readonly threat: ThreatId | "general"; readonly room: StageRoomId }[];
}

interface Step {
  readonly action: NightAction;
  readonly formation: Formation;
}
const step = (action: NightAction, formation: Formation): Step => ({ action, formation });

/** The action and formation of each Event when it passes and when it fails. Zombified is always the shuffle. */
export const EVENT_CHOREO: Readonly<Record<string, { readonly pass: Step; readonly fail: Step }>> = {
  "the-warning": { pass: step("checkRadio", "arc"), fail: step("lookAround", "scatter") },
  scattered: { pass: step("gatherClose", "huddle"), fail: step("lookAround", "scatter") },
  "lights-out": { pass: step("shineFlashlights", "arc"), fail: step("lookAround", "scatter") },
  "phone-at-4": { pass: step("chargePhone", "line"), fail: step("shrug", "line") },
  "the-hungry-baby": { pass: step("rockBaby", "huddle"), fail: step("slump", "huddle") },
  "dinner-in-the-dark": { pass: step("peekPantry", "arc"), fail: step("slump", "arc") },
  "the-taps-run-dry": { pass: step("carryWater", "line"), fail: step("shrug", "scatter") },
  "a-cut-while-barricading": { pass: step("firstAid", "huddle"), fail: step("slump", "arc") },
  "lost-glasses": { pass: step("searchGlasses", "arc"), fail: step("shrug", "scatter") },
  "medicine-check": { pass: step("checkMedicine", "arc"), fail: step("shrug", "arc") },
  "device-down": { pass: step("checkMedicine", "huddle"), fail: step("slump", "huddle") },
  "hiss-in-the-kitchen": { pass: step("shutValve", "arc"), fail: step("crouchCover", "scatter") },
  "evacuation-order": { pass: step("packBags", "line"), fail: step("shrug", "scatter") },
  "bad-air": { pass: step("maskUp", "arc"), fail: step("crouchCover", "huddle") },
  "the-cold-night": { pass: step("huddleBlankets", "huddle"), fail: step("huddleBlankets", "huddle") },
  "staying-clean": { pass: step("washUp", "line"), fail: step("shrug", "line") },
  "the-generator-in-the-garage": { pass: step("checkDetector", "arc"), fail: step("slump", "scatter") },
  "signal-the-rescuers": { pass: step("waveWhistle", "arc"), fail: step("lookAround", "scatter") },
  dawn: { pass: step("celebrate", "arc"), fail: step("slump", "arc") },
};

/** The acting for an Event that has no entry: look around together. */
const FALLBACK_EVENT: { readonly pass: Step; readonly fail: Step } = { pass: step("lookAround", "arc"), fail: step("shrug", "scatter") };

/** The correct acting of each Decision_Question. */
export const DECISION_CHOREO: Readonly<Record<string, NightAction>> = {
  "hurricane-evacuate": "packBags",
  "hurricane-high-winds": "gatherClose",
  "hurricane-trapped-flood": "lookOutWindow",
  "tornado-safe-location": "crouchCover",
  "tornado-best-room": "crouchCover",
  "tornado-protect-body": "crouchCover",
  "flood-turn-around": "lookOutWindow",
  "flood-six-inches": "lookOutWindow",
  "flood-trapped-building": "lookOutWindow",
  "wildfire-evacuate": "packBags",
  "wildfire-smoke-mask": "maskUp",
  "wildfire-smoky-no-order": "gatherClose",
  "earthquake-drop-cover": "crouchCover",
  "earthquake-in-bed": "crouchCover",
  "earthquake-trapped": "waveWhistle",
  "winter-storm-warning": "huddleBlankets",
  "winter-storm-car": "huddleBlankets",
  "winter-storm-heating": "checkDetector",
  "heat-closed-car": "holdPet",
  "heat-no-ac": "carryWater",
  "heat-stroke": "chargePhone",
  "power-fridge-time": "peekPantry",
  "power-warm-food": "peekPantry",
  "power-fridge-medicine": "checkMedicine",
  "general-generator": "checkDetector",
  "general-flood-barricade": "lookOutWindow",
  "general-gas-smell": "shutValve",
  "general-gas-restart": "shutValve",
};

/** The correct acting of a question that has no entry, by its threat. */
export const THREAT_DECISION_FALLBACK: Readonly<Record<ThreatId | "general", NightAction>> = {
  hurricane: "packBags",
  tornado: "crouchCover",
  flood: "lookOutWindow",
  wildfire: "maskUp",
  earthquake: "crouchCover",
  winterStorm: "huddleBlankets",
  heatWave: "carryWater",
  powerOutage: "shineFlashlights",
  general: "lookAround",
};

/** How the family usually stands for an action (used for Decision_Questions). */
export const ACTION_FORMATION: Readonly<Record<NightAction, Formation>> = {
  checkRadio: "arc",
  gatherClose: "huddle",
  lookAround: "scatter",
  shineFlashlights: "arc",
  chargePhone: "line",
  rockBaby: "huddle",
  peekPantry: "arc",
  carryWater: "line",
  firstAid: "huddle",
  searchGlasses: "arc",
  checkMedicine: "arc",
  shutValve: "arc",
  packBags: "line",
  maskUp: "arc",
  huddleBlankets: "huddle",
  washUp: "line",
  checkDetector: "arc",
  waveWhistle: "arc",
  crouchCover: "huddle",
  lookOutWindow: "line",
  holdPet: "huddle",
  cheer: "arc",
  slump: "arc",
  shrug: "arc",
  zombieShuffle: "scatter",
  celebrate: "arc",
};

/** The prop an action puts in the hands. */
export const ACTION_PROP: Readonly<Record<NightAction, PropId | null>> = {
  checkRadio: "radio",
  gatherClose: null,
  lookAround: null,
  shineFlashlights: "flashlight",
  chargePhone: "phone",
  rockBaby: null,
  peekPantry: "can",
  carryWater: "waterJug",
  firstAid: "firstAid",
  searchGlasses: null,
  checkMedicine: null,
  shutValve: null,
  packBags: null,
  maskUp: null,
  huddleBlankets: "blanket",
  washUp: null,
  checkDetector: null,
  waveWhistle: null,
  crouchCover: null,
  lookOutWindow: null,
  holdPet: null,
  cheer: null,
  slump: null,
  shrug: null,
  zombieShuffle: null,
  celebrate: null,
};

/** The room used for a card the catalog does not know. */
export const FALLBACK_ROOM: StageRoomId = "livingRoom";

function make(room: StageRoomId, action: NightAction, formation: Formation, mood: Mood, reaction: ReactionId): Choreo {
  return { room, formation, action, mood, prop: ACTION_PROP[action], reaction };
}

/**
 * The Choreo of a card. `household.hasPet` false turns `holdPet` into `gatherClose`, so nobody hugs a
 * pet that is not there. Deterministic: the same card and catalog always give the same Choreo.
 */
export function choreographyFor(card: NightCard, catalog: ChoreoCatalog, household: { readonly hasPet?: boolean } = {}): Choreo {
  const hasPet = household.hasPet ?? true;
  const fixPet = (a: NightAction): NightAction => (a === "holdPet" && !hasPet ? "gatherClose" : a);
  if (card.kind === "event") {
    const room = catalog.roomMap[card.id] ?? FALLBACK_ROOM;
    if (card.outcome === "zombified") return make(room, "zombieShuffle", "scatter", "silly", "zombified");
    const entry = EVENT_CHOREO[card.id] ?? FALLBACK_EVENT;
    if (card.outcome === "pass") {
      const s = entry.pass;
      return make(room, fixPet(s.action), s.formation, "happy", s.action === "celebrate" ? "celebrate" : "cheer");
    }
    const s = entry.fail;
    return make(room, fixPet(s.action), s.formation, "worried", s.action === "shrug" ? "shrug" : "wince");
  }
  const question = catalog.decisions.find((q) => q.id === card.id);
  const room = question?.room ?? FALLBACK_ROOM;
  if (card.answer === "correct") {
    const action = fixPet(DECISION_CHOREO[card.id] ?? THREAT_DECISION_FALLBACK[question?.threat ?? "general"]);
    return make(room, action, ACTION_FORMATION[action], "happy", "cheer");
  }
  if (card.answer === "wrong") return make(room, "slump", "scatter", "worried", "wince");
  return make(room, "shrug", "arc", "worried", "shrug");
}

// ---- Action poses (Requirement 20.3, 21.2) ----
const arm = (swing: number, raise = 0): Limb => ({ swing, raise });

/** The body of each action, before the mood puts a face on it. Arms: swing forward (+), raise outward (+). */
function actionBody(action: NightAction, seated: boolean): Partial<Pose> {
  switch (action) {
    case "checkRadio":
      return { armLeft: arm(0.35), armRight: arm(1.05, 0.1), headPitch: 0.12 };
    case "gatherClose":
      return { lean: 0.04, armLeft: arm(0.55, -0.15), armRight: arm(0.55, -0.15), headRoll: 0.08 };
    case "lookAround":
      return { headYaw: 0.55, armRight: arm(1.25, 0.35), headPitch: -0.05 };
    case "shineFlashlights":
      return { armLeft: arm(0.1), armRight: arm(1.3, 0.15), headYaw: -0.15 };
    case "chargePhone":
      return { armLeft: arm(1.0, -0.1), armRight: arm(1.0, -0.1), headPitch: 0.3 };
    case "rockBaby":
      return { armLeft: arm(0.95, -0.35), armRight: arm(0.95, -0.35), headRoll: 0.14, sway: 0.06 };
    case "peekPantry":
      return { lean: seated ? 0.1 : 0.22, headPitch: 0.22, armLeft: arm(0.3), armRight: arm(0.95) };
    case "carryWater":
      return { lean: -0.04, armLeft: arm(0.8, -0.15), armRight: arm(0.8, -0.15) };
    case "firstAid":
      return { lean: 0.08, headPitch: 0.2, armLeft: arm(0.6), armRight: arm(1.1) };
    case "searchGlasses":
      return { lean: seated ? 0.08 : 0.16, headPitch: 0.3, armLeft: arm(1.0, 0.4), armRight: arm(1.0, 0.4) };
    case "checkMedicine":
      return { headPitch: 0.25, armLeft: arm(1.0, 0.05), armRight: arm(0.25) };
    case "shutValve":
      return { lean: 0.12, armRight: arm(1.25, 0.2), armLeft: arm(0.5) };
    case "packBags":
      return { lean: 0.1, armLeft: arm(0.5, -0.1), armRight: arm(0.5, -0.1) };
    case "maskUp":
      return { headPitch: 0.05, armLeft: arm(1.7, -0.1), armRight: arm(1.7, -0.1) };
    case "huddleBlankets":
      return { squash: 0.98, headRoll: 0.1, armLeft: arm(0.95, -0.5), armRight: arm(0.95, -0.5) };
    case "washUp":
      return { headPitch: 0.15, armLeft: arm(1.0, -0.2), armRight: arm(1.0, -0.2) };
    case "checkDetector":
      return { headPitch: -0.3, armRight: arm(0.3, 2.5), armLeft: arm(0.1) };
    case "waveWhistle":
      return { armRight: arm(0.2, 2.4), armLeft: arm(0.2), headRoll: 0.06 };
    case "crouchCover":
      return { squash: seated ? 0.92 : 0.8, lean: seated ? 0.3 : 0.38, headPitch: 0.35, armLeft: arm(2.2, -0.3), armRight: arm(2.2, -0.3) };
    case "lookOutWindow":
      return { headYaw: 0.4, headPitch: -0.04, armLeft: arm(0.95, 0.3), armRight: arm(0.2) };
    case "holdPet":
      return { lean: 0.05, headPitch: 0.2, armLeft: arm(0.9, -0.3), armRight: arm(0.9, -0.3) };
    case "slump":
      return { lean: 0.25, headPitch: 0.4, squash: 0.97, armLeft: arm(-0.1, 0.1), armRight: arm(-0.1, 0.1) };
    case "cheer":
    case "shrug":
    case "zombieShuffle":
    case "celebrate":
      return {};
  }
}

/** The face of a mood: a smile, a worried frown with the inner brows up, or the goofy zombie grin. */
function moodFace(mood: Mood): Partial<Pose> {
  switch (mood) {
    case "happy":
      return { mouth: "smile", mouthOpen: 0.35, browLift: 0.25, browTilt: 0 };
    case "worried":
      return { mouth: "worried", mouthOpen: 0.2, browLift: 0, browTilt: 0.9 };
    case "silly":
      return { mouth: "silly", mouthOpen: 0.6, browLift: 0.1, browTilt: 0 };
  }
}

/**
 * The still Pose of an action in a mood, and the reaction whose transient (anticipation, hop or
 * flinch) plays when the action starts. Pass the pose as `held` of `poseAt` with that reaction. The
 * reaction transients last REACTION_MS or less, so the timing rules of Requirement 6 hold.
 */
export function actionPose(action: NightAction, mood: Mood, seated: boolean): { readonly pose: Pose; readonly reaction: ReactionId } {
  switch (action) {
    case "cheer":
      return { pose: heldPose("cheer", seated), reaction: "cheer" };
    case "celebrate":
      return { pose: heldPose("celebrate", seated), reaction: "celebrate" };
    case "shrug":
      return { pose: heldPose("shrug", seated), reaction: "shrug" };
    case "zombieShuffle":
      return { pose: heldPose("zombified", seated), reaction: "zombified" };
    default: {
      const reaction: ReactionId = mood === "worried" ? "wince" : mood === "silly" ? "zombified" : "cheer";
      return { pose: { ...REST_POSE, ...actionBody(action, seated), ...moodFace(mood) }, reaction };
    }
  }
}
// ---- Formations and moves (Requirements 20.4, 20.5) ----

/** The closest two members of the family may stand (world units). */
export const MIN_SLOT_GAP = 0.4;
/** A move, from the first step to the last, lasts at most this long. */
export const MAX_MOVE_MS = 2000;

/** A floor place in a room for one member, and the heading that shows the face to the camera. */
export interface Slot extends NavPoint {
  /** Radians around y; 0 faces the viewer. */
  readonly heading: number;
}

/** The ideal (x, z, heading) of the i-th of n members around the stage mark, before the walkable fix. */
function idealSlot(formation: Formation, i: number, n: number, cx: number, cz: number): { x: number; z: number; heading: number } {
  const mid = (n - 1) / 2;
  switch (formation) {
    case "line":
      return { x: cx + (i - mid) * 0.7, z: cz, heading: 0 };
    case "huddle": {
      if (i === 0) return { x: cx, z: cz, heading: 0 };
      // Rings around the middle, each member well over MIN_SLOT_GAP from the next on its ring.
      let ring = 1;
      let index = i - 1;
      for (;;) {
        const capacity = 4 * ring;
        if (index < capacity) {
          const a = ((index + (ring % 2) * 0.5) / capacity) * Math.PI * 2;
          return { x: cx + Math.sin(a) * 0.66 * ring, z: cz + Math.cos(a) * 0.5 * ring, heading: 0 };
        }
        index -= capacity;
        ring++;
      }
    }
    case "arc": {
      const span = Math.min(1.9, 0.38 * Math.max(1, n - 1) + 0.3);
      const a = n === 1 ? 0 : -span / 2 + (span * i) / (n - 1);
      const r = Math.max(0.9, (0.55 * (n - 1)) / Math.max(0.5, span));
      return { x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r - r, heading: -a * 0.5 };
    }
    case "scatter": {
      // A loose, wide spiral: the golden angle keeps neighbors apart.
      const golden = 2.399963;
      const r = 0.55 * Math.sqrt(i + 0.5) * 1.15;
      return { x: cx + Math.cos(i * golden + 0.6) * r * 1.35, z: cz + Math.sin(i * golden + 0.6) * r * 0.75, heading: Math.sin(i * golden) * 0.35 };
    }
  }
}

const YAW = (BASE_YAW_DEG * Math.PI) / 180;

/** Offsets around a point, nearest first, for the walkable search. */
const SEARCH_OFFSETS: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  const step = 0.1;
  for (let ix = -40; ix <= 40; ix++) for (let iz = -40; iz <= 40; iz++) out.push([ix * step, iz * step]);
  return out.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]) || a[0] - b[0] || a[1] - b[1]);
})();

/**
 * The slots of `count` members in `room`: every slot is walkable, inside the room and at least
 * MIN_SLOT_GAP from every other, placed around the room's stage mark in the camera's frame (heading 0
 * faces the viewer; the arc turns its ends half toward its middle). Deterministic. The slots run
 * from left to right in the order of the members.
 */
export function formationSlots(grid: NavGrid, room: StageRoomId, formation: Formation, count: number): readonly Slot[] {
  void grid;
  const n = Math.max(0, Math.floor(count));
  const mark = stageMarkOf(room);
  const level = levelOfRoom(room);
  const placed: Slot[] = [];
  for (let i = 0; i < n; i++) {
    // The formation is laid out facing the viewer, then turned into the stage camera's frame (the base yaw): its
    // width runs across the screen and the faces turn toward the camera.
    const local = idealSlot(formation, i, n, 0, 0);
    const ideal = { x: mark.x + local.x * Math.cos(YAW) + local.z * Math.sin(YAW), z: mark.z - local.x * Math.sin(YAW) + local.z * Math.cos(YAW), heading: local.heading + YAW };
    let chosen: Slot | null = null;
    for (const [dx, dz] of SEARCH_OFFSETS) {
      const x = ideal.x + dx;
      const z = ideal.z + dz;
      if (!isWalkable({ level, x, z }) || roomAt(level, x, z) !== room) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < MIN_SLOT_GAP + 0.01)) continue;
      chosen = { level, x, z, heading: ideal.heading };
      break;
    }
    // A room always has space for eight; if the search found none, fall back to the mark itself.
    placed.push(chosen ?? { level, x: mark.x, z: mark.z, heading: ideal.heading });
  }
  return placed;
}

/** Pair members with slots left to right by x (so paths seldom cross): `result[m]` is the slot index of member m. */
export function assignSlots(members: readonly FloorPoint[], slots: readonly FloorPoint[]): readonly number[] {
  const byX = (list: readonly FloorPoint[]): number[] => list.map((_, i) => i).sort((a, b) => (list[a]?.x ?? 0) - (list[b]?.x ?? 0) || a - b);
  const m = byX(members);
  const s = byX(slots);
  const out: number[] = members.map(() => 0);
  m.forEach((member, k) => {
    out[member] = s[Math.min(k, s.length - 1)] ?? 0;
  });
  return out;
}

export interface MovePlan {
  readonly from: NavPoint;
  readonly to: Slot;
  /** Where the member appears at `delayMs` when the room is on another Level or behind the yard door. */
  readonly pop: NavPoint | null;
  /** The walking route on the destination Level; its last point is the slot. */
  readonly points: readonly NavPoint[];
  readonly delayMs: number;
  readonly travelMs: number;
  /** delayMs + travelMs, at most MAX_MOVE_MS and 0 under reduced motion. */
  readonly durationMs: number;
}

type Region = "basement" | "main" | "upper" | "yard";
const regionOf = (level: Level, x: number, z: number): Region => (level === "main" && roomAt(level, x, z) === "yard" ? "yard" : level);

/** The Portal ends as regions, and the shortest chain of Portals between two regions. */
function portalRoute(from: Region, to: Region): readonly { readonly portal: Portal; readonly end: 0 | 1 }[] {
  if (from === to) return [];
  const regionOfEnd = (portal: Portal, end: 0 | 1): Region => {
    const e = portal.ends[end];
    return e.level === "main" && e.room === "yard" ? "yard" : e.level;
  };
  const queue: { region: Region; route: { portal: Portal; end: 0 | 1 }[] }[] = [{ region: from, route: [] }];
  const seen = new Set<Region>([from]);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur) break;
    for (const portal of PORTALS) {
      for (const end of [0, 1] as const) {
        if (regionOfEnd(portal, end) !== cur.region) continue;
        const next = regionOfEnd(portal, end === 0 ? 1 : 0);
        if (seen.has(next)) continue;
        seen.add(next);
        const route = [...cur.route, { portal, end }];
        if (next === to) return route;
        queue.push({ region: next, route });
      }
    }
  }
  return [];
}

const pathLength = (points: readonly NavPoint[]): number => points.reduce((sum, p, i) => (i === 0 ? 0 : sum + Math.hypot(p.x - (points[i - 1]?.x ?? p.x), p.z - (points[i - 1]?.z ?? p.z))), 0);

/**
 * Plan the move of one member to its slot. On the same floor it follows `findPath`. When the room is
 * on another Level or behind the yard door, the member pops at the start to the arrival point of the
 * last Portal on the route and walks on from there. The speed is
 * `max(WALK_SPEED, length / (MAX_MOVE_MS - stagger))`, so the move ends within MAX_MOVE_MS. Under
 * reduced motion the plan has zero duration.
 */
export function planMove(grid: NavGrid, from: NavPoint, to: Slot, reduced: boolean, staggerMs = 0): MovePlan {
  const delay = reduced ? 0 : Math.min(Math.max(0, staggerMs), MAX_MOVE_MS / 2);
  const instant: MovePlan = { from, to, pop: to, points: [to], delayMs: 0, travelMs: 0, durationMs: 0 };
  if (reduced) return instant;
  const route = portalRoute(regionOf(from.level, from.x, from.z), regionOf(to.level, to.x, to.z));
  const last = route[route.length - 1];
  const start: NavPoint = last ? portalArrival(last.portal, last.end) : from;
  const path = isWalkable(start) ? findPath(grid, start, to) : null;
  if (path === null) return { ...instant, delayMs: delay, durationMs: delay, pop: to };
  const length = pathLength(path);
  const speed = Math.max(WALK_SPEED, length / ((MAX_MOVE_MS - delay) / 1000));
  const travelMs = Math.min(MAX_MOVE_MS - delay, (length / speed) * 1000);
  return { from, to, pop: last ? start : null, points: path, delayMs: delay, travelMs, durationMs: delay + travelMs };
}

/** Where the member is `ms` after the move began, and whether it is walking. */
export function sampleMove(plan: MovePlan, ms: number): { readonly level: Level; readonly x: number; readonly z: number; readonly heading: number; readonly walking: boolean } {
  const slot = plan.to;
  if (plan.durationMs === 0 && plan.travelMs === 0 && plan.points.length <= 1) return { level: slot.level, x: slot.x, z: slot.z, heading: slot.heading, walking: false };
  if (!(ms >= plan.delayMs)) return { level: plan.from.level, x: plan.from.x, z: plan.from.z, heading: slot.heading, walking: false };
  const t = ms - plan.delayMs;
  if (plan.travelMs <= 0 || t >= plan.travelMs - 1e-6) return { level: slot.level, x: slot.x, z: slot.z, heading: slot.heading, walking: false };
  const length = pathLength(plan.points);
  let remaining = (t / plan.travelMs) * length;
  for (let i = 1; i < plan.points.length; i++) {
    const a = plan.points[i - 1];
    const b = plan.points[i];
    if (!a || !b) continue;
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    if (remaining <= seg || i === plan.points.length - 1) {
      const u = seg > 0 ? Math.min(1, remaining / seg) : 1;
      return { level: b.level, x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, heading: Math.atan2(b.x - a.x, b.z - a.z), walking: true };
    }
    remaining -= seg;
  }
  return { level: slot.level, x: slot.x, z: slot.z, heading: slot.heading, walking: false };
}