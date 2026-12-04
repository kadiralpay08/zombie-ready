// The Choreo_Player (third-person Requirement 21): during The Night the family and Wick act out each
// card in the 3D house. `play(card)` walks every member to its slot of the card's Formation in the
// card's Stage_Room within 2 seconds (the walk cycle, the wheelchair push or the zombie shuffle), then
// plays the Night_Action pose with its anticipation and follow-through. `play` returns at once: the
// card text and the Next control are never delayed or blocked. It announces nothing and draws no text.
// Under reduced motion the family appears in the room at once, in the still action pose, and one
// frame is drawn per card. It runs inside the Walk_Host's single frame loop and does not claim the
// camera: the Night_Stage keeps its Camera_Pan to the card's room.
//
//   const night = createNightChoreography(house.walkHost(), members, { hasPet: true });
//   night.play({ kind: "event", id: "lights-out", outcome: "pass" });
//   night.dispose();
import { Group } from "three";
import { bundledCatalogs } from "../../../data/catalogs.ts";
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import { STRINGS } from "../../../i18n/index.ts";
import { IDLE_PAUSE_MS, damp } from "../../../sim/animation.ts";
import type { ReactionId } from "../../../sim/animation.ts";
import { MAX_MOVE_MS, actionPose, assignSlots, choreographyFor, formationSlots, planMove, sampleMove } from "../../../sim/night-choreography.ts";
import type { Choreo, ChoreoCatalog, MovePlan, NightCard } from "../../../sim/night-choreography.ts";
import { NAV_GRID, floorY, nearestWalkable } from "../../../sim/navigation.ts";
import type { Level, NavPoint } from "../../../sim/navigation.ts";
import type { SurvivorFigure } from "../avatar3d.ts";
import { FigureAnimator } from "../characters/animator.ts";
import type { AnimatedFigure } from "../characters/animator.ts";
import type { GhostFigure } from "../characters/ghost.ts";
import type { CharacterFigure } from "../characters/survivor.ts";
import type { WickFigure } from "../wick3d.ts";
import { setFigureDetail } from "../characters/lod.ts";
import type { FigureDetail } from "../characters/lod.ts";
import { NightProps } from "./night-props.ts";
import type { WalkHost } from "./walk-host.ts";

/** A member of the family: a Survivor or a Pet (Wick is added by the Choreo_Player). */
export type NightMember = AnimatedFigure;

export interface NightChoreographyOptions {
  /** The Scene_Mirror (default: #scene-mirror). */
  readonly mirror?: HTMLElement | null;
  /** Whether the household has a pet (a `holdPet` action becomes a group hug without one). */
  readonly hasPet?: boolean;
  /** Extra seed so that two families do not blink in step. */
  readonly seed?: number;
}

export interface NightChoreography {
  /** Start acting out a card; returns the Choreo at once. */
  play(card: NightCard, catalog?: ChoreoCatalog): Choreo;
  /** The room every member stands in once the last move ended, or null before the first card and while moving. */
  readonly familyRoom: StageRoomId | null;
  dispose(): void;
}

/** Members start one after another, so they do not move like a block. */
const STAGGER_MS = 110;
/** Where Wick floats beside the family: to the right and above (world units). */
const WICK_SIDE = 0.95;
const WICK_UP = 0.85;
const WICK_BACK = 0.3;
const WICK_DAMP = 7;
const TURN_DAMP = 12;
/** The draw call budget of House_3D (Showtime Requirement 47.1) and the margin the guard keeps. */
const DRAW_BUDGET = 150;
const DRAW_MARGIN = 3;
const MIRROR_KEYS = ["choreoCard", "choreoRoom", "choreoAction", "familyRoom"] as const;

interface State {
  readonly member: NightMember;
  readonly animator: FigureAnimator;
  readonly holder: Group;
  readonly parent: Group | null;
  readonly index: number;
  level: Level;
  x: number;
  z: number;
  heading: number;
  /** The heading the member turns toward (the walking direction, then the slot's heading). */
  targetHeading: number;
  distance: number;
  plan: MovePlan | null;
  /** Time the plan started (ms, the host clock). */
  planStart: number;
  /** True once the action of the current card started for this member. */
  acted: boolean;
}

/** The House3D avatar is a Character_Rig figure once lane E's builders made it (a Showtime figure has no rig). */
const isCharacter = (f: SurvivorFigure): f is CharacterFigure => "rig" in f && "seated" in f && "wheelRadius" in f;
const isGhost = (f: WickFigure): f is GhostFigure => "rig" in f && "hem" in f;

const wrap = (a: number): number => {
  let x = (a + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
};

export function createNightChoreography(host: WalkHost, family?: readonly NightMember[], options: NightChoreographyOptions = {}): NightChoreography {
  const view = host.view;
  // Resolved on each use: the Night_Stage plays its first card before the Scene_Mirror is in the page.
  const mirrorOf = (): HTMLElement | null => (options.mirror === undefined ? document.getElementById("scene-mirror") : options.mirror);
  const hasPet = options.hasPet ?? true;
  const seed = options.seed ?? 0x3e7;
  let members: readonly NightMember[] = family ?? [];
  if (members.length === 0) {
    const a = view.avatar;
    if (isCharacter(a)) members = [{ kind: "survivor", figure: a }];
  }

  const cast = new Group();
  cast.name = "night-choreo:cast";
  view.scene.add(cast);

  // Take the members and Wick out of the family group, so the host's family placement and Camera_Pan
  // never move them; dispose puts them back where they were.
  const took = (group: Group): { parent: Group | null; position: Group["position"]; rotationY: number } => ({ parent: group.parent as Group | null, position: group.position.clone(), rotationY: group.rotation.y });
  const states: State[] = members.map((member, index) => {
    const group = member.figure.group;
    const saved = took(group);
    group.updateWorldMatrix(true, false);
    const world = group.getWorldPosition(group.position.clone());
    const level: Level = (["basement", "main", "upper"] as const).reduce((best, l) => (Math.abs(floorY(l) - world.y) < Math.abs(floorY(best) - world.y) ? l : best), "main" as Level);
    cast.add(group);
    group.position.set(world.x, floorY(level), world.z);
    group.rotation.y = 0;
    return { member, animator: new FigureAnimator(member, seed + index * 977), holder: group, parent: saved.parent, index, level, x: world.x, z: world.z, heading: 0, targetHeading: 0, distance: 0, plan: null, planStart: 0, acted: true };
  });
  const savedPositions = members.map((m) => took(m.figure.group));
  const wickGroup = view.wick.group;
  const wickSaved = took(wickGroup);
  wickGroup.updateWorldMatrix(true, false);
  const wickWorld = wickGroup.getWorldPosition(wickGroup.position.clone());
  cast.add(wickGroup);
  wickGroup.position.copy(wickWorld);
  /** Wick's own position before its bob: the animator rewrites y as its first y plus the bob, so the follow works on this base. */
  const wickBase = { x: wickGroup.position.x, y: wickGroup.position.y, z: wickGroup.position.z };
  const wickBaseY = wickGroup.position.y;
  const wick = view.wick;
  const wickAnim = isGhost(wick) ? new FigureAnimator({ kind: "ghost", figure: wick }, seed ^ 0x77) : null;

  const props = new NightProps(view.kit, Math.max(1, states.length));
  cast.add(props.group);

  let choreo: Choreo | null = null;
  let cardLabel = "";
  let disposed = false;
  let moving = false;
  let announcedRoom: StageRoomId | null = null;
  let lastInput = performance.now();
  let ambientTime = 0;
  let catalogCache: ChoreoCatalog | null = null;
  /** Figure detail: a larger family starts without member shadows; the guard steps down further if a frame is over budget. */
  let detail: FigureDetail = states.length >= 3 ? 1 : 0;
  const applyDetail = (): void => {
    for (const s of states) setFigureDetail(s.holder, detail);
    mirrorOf()?.setAttribute("data-figure-detail", String(detail));
  };
  applyDetail();

  const reduced = (): boolean => host.reducedMotion();
  const centroid = (): { x: number; y: number; z: number } => {
    if (states.length === 0) return { x: wickBase.x, y: wickBase.y, z: wickBase.z };
    let x = 0;
    let z = 0;
    let y = 0;
    for (const s of states) {
      x += s.x;
      z += s.z;
      y += floorY(s.level);
    }
    return { x: x / states.length, y: y / states.length, z: z / states.length };
  };
  const wickGoal = (): { x: number; y: number; z: number } => {
    const c = centroid();
    return { x: c.x + WICK_SIDE, y: c.y + WICK_UP, z: c.z - WICK_BACK };
  };

  function writeMirror(): void {
    const mirror = mirrorOf();
    if (!mirror || disposed) return;
    mirror.dataset["choreoCard"] = cardLabel;
    mirror.dataset["choreoRoom"] = choreo?.room ?? "";
    mirror.dataset["choreoAction"] = choreo?.action ?? "";
    mirror.dataset["familyRoom"] = announcedRoom ?? "";
  }

  /** Start the action of one member once it has arrived (or at once under reduced motion). */
  function act(s: State, now: number, c: Choreo, instant: boolean): void {
    s.acted = true;
    if (s.member.kind === "survivor") {
      const seated = s.member.figure.seated;
      const { pose, reaction } = actionPose(c.action, c.mood, seated);
      s.animator.hold(pose);
      s.animator.react(reaction, instant ? -1e9 : now);
      props.hold(s.index, c.prop, s.member.figure);
    } else {
      s.animator.hold(null);
      s.animator.react(c.reaction, instant ? -1e9 : now);
    }
  }

  function playCard(card: NightCard, catalog?: ChoreoCatalog): Choreo {
    const cat = catalog ?? (catalogCache ??= bundledCatalogs(STRINGS));
    const c = choreographyFor(card, cat, { hasPet });
    const now = performance.now();
    lastInput = now;
    choreo = c;
    cardLabel = card.kind === "event" ? `${card.id}:${card.outcome}` : `${card.id}:${card.answer}`;
    announcedRoom = null;
    const r = reduced();
    const slots = formationSlots(NAV_GRID, c.room, c.formation, Math.max(1, states.length));
    const order = assignSlots(states, slots);
    const wickReaction: ReactionId = c.reaction;
    states.forEach((s, i) => {
      const slot = slots[order[i] ?? i] ?? slots[0];
      if (!slot) return;
      props.hold(s.index, null, null);
      s.animator.hold(null);
      // Walk (or shuffle) to the slot; the zombified family shuffles all the way.
      s.animator.react(c.action === "zombieShuffle" ? "zombified" : "idle", now);
      const from: NavPoint = nearestWalkable(NAV_GRID, { level: s.level, x: s.x, z: s.z }, 2) ?? { level: s.level, x: s.x, z: s.z };
      s.plan = planMove(NAV_GRID, from, slot, r, i * STAGGER_MS);
      s.planStart = now;
      s.acted = false;
      if (r) {
        s.level = slot.level;
        s.x = slot.x;
        s.z = slot.z;
        s.heading = slot.heading;
        s.targetHeading = slot.heading;
        place(s);
        act(s, now, c, true);
      }
    });
    if (r) {
      announcedRoom = c.room;
      moving = false;
      wickAnim?.hold(null);
      wickAnim?.react(wickReaction, -1e9);
      const g = wickGoal();
      wickBase.x = g.x;
      wickBase.y = g.y;
      wickBase.z = g.z;
      wickGroup.position.set(g.x, g.y, g.z);
      host.invalidate();
    } else {
      moving = true;
      wickAnim?.react(wickReaction, now + MAX_MOVE_MS / 2);
      host.running(true);
    }
    writeMirror();
    return c;
  }

  function place(s: State): void {
    s.holder.position.set(s.x, floorY(s.level), s.z);
    s.holder.rotation.y = s.heading;
  }

  function tick(now: number, dtMs: number): void {
    if (disposed) return;
    const r = reduced();
    const ambient = !r && now - lastInput < IDLE_PAUSE_MS;
    if (ambient) ambientTime += dtMs;
    let busy = false;
    const turn = 1 - Math.exp((-TURN_DAMP * dtMs) / 1000);
    for (const s of states) {
      let walking = false;
      if (s.plan && r) s.plan = null;
      if (s.plan) {
        const sample = sampleMove(s.plan, now - s.planStart);
        s.distance += Math.hypot(sample.x - s.x, sample.z - s.z);
        s.level = sample.level;
        s.x = sample.x;
        s.z = sample.z;
        s.targetHeading = sample.heading;
        walking = sample.walking;
        if (!sample.walking && now - s.planStart >= s.plan.durationMs - 1e-6) {
          s.targetHeading = s.plan.to.heading;
          s.plan = null;
        } else busy = true;
      }
      s.heading = r ? s.targetHeading : s.heading + wrap(s.targetHeading - s.heading) * turn;
      if (!s.acted && s.plan === null && choreo) act(s, now, choreo, false);
      place(s);
      s.animator.update(now, { distance: s.distance, walkAmount: walking ? 1 : 0, reduced: r, ambientTime });
      if (s.animator.reacting(now) || Math.abs(wrap(s.targetHeading - s.heading)) > 0.01) busy = true;
    }
    if (moving && states.every((s) => s.plan === null && s.acted)) {
      moving = false;
      announcedRoom = choreo?.room ?? null;
      writeMirror();
    }
    const goal = wickGoal();
    let gap = 0;
    if (r) {
      wickBase.x = goal.x;
      wickBase.y = goal.y;
      wickBase.z = goal.z;
    } else {
      wickBase.x = damp(wickBase.x, goal.x, WICK_DAMP, dtMs);
      wickBase.y = damp(wickBase.y, goal.y, WICK_DAMP, dtMs);
      wickBase.z = damp(wickBase.z, goal.z, WICK_DAMP, dtMs);
      gap = Math.hypot(wickBase.x - goal.x, wickBase.y - goal.y, wickBase.z - goal.z);
    }
    wickGroup.position.set(wickBase.x, wickBase.y, wickBase.z);
    wickAnim?.update(now, { reduced: r, ambientTime });
    if (wickAnim) wickGroup.position.y += wickBase.y - wickBaseY;
    props.update();
    // Stay within the draw call budget: if the last frame was over it, give up detail one step.
    const drawn = host.drawCalls?.() ?? 0;
    if (drawn > DRAW_BUDGET - DRAW_MARGIN && detail < 2) {
      detail = (detail + 1) as FigureDetail;
      applyDetail();
      host.invalidate();
    }
    if (wickAnim?.reacting(now)) busy = true;
    host.running(!r && (busy || moving || gap > 0.01 || ambient));
  }
  host.setTick(tick);
  host.onDispose(dispose);
  writeMirror();

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    host.setTick(null);
    host.running(false);
    props.dispose();
    states.forEach((s, i) => {
      s.animator.hold(null);
      s.animator.react("idle", -1e9);
      s.animator.update(performance.now(), { reduced: true });
      const saved = savedPositions[i];
      if (saved?.parent) saved.parent.add(s.holder);
      if (saved) {
        s.holder.position.copy(saved.position);
        s.holder.rotation.y = saved.rotationY;
      }
    });
    wickAnim?.react("idle", -1e9);
    wickAnim?.update(performance.now(), { reduced: true });
    if (wickSaved.parent) wickSaved.parent.add(wickGroup);
    wickGroup.position.copy(wickSaved.position);
    wickGroup.rotation.y = wickSaved.rotationY;
    cast.removeFromParent();
    const mirror = mirrorOf();
    if (mirror) for (const k of MIRROR_KEYS) delete mirror.dataset[k];
  }

  return {
    play: playCard,
    get familyRoom() {
      return announcedRoom;
    },
    dispose,
  };
}
