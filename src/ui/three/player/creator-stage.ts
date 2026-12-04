// The Creator_Stage (game mode, lane C): the character-select screen inside the 3D world. The family's
// figures and pets stand in a row on the front lawn in front of the house's front door at night; the
// camera is a close, low three-quarter view that eases to the selected member, who stands on a warm
// glowing puck. A new member walks out of the door, a removed one walks off to the gate; a tap on a
// figure selects it (the DOM equivalent is the member row in the HUD). The figures are the ones House_3D
// already builds from each member's look, so a changed look shows at once.
//
// Rules of the space: the stage claims the camera of the Walk_Host while it runs and gives it back when
// disposed. It runs inside the host's single frame loop (a tick), asks for continuous frames only while
// something moves or the idle bob is awake (8 s after the last input), and under reduced motion cuts the
// camera, pops new members in place and removes leaving members at once. The 3D canvas stays aria-hidden;
// nothing here is the only way to do anything.
import { Group, Mesh, Raycaster, Vector2, Vector3, CylinderGeometry } from "three";
import type { Object3D } from "three";
import {
  LAWN_Y,
  SELECT_PAN_MS,
  facingYaw,
  hudInsetFor,
  GREET_MS,
  POOF_MS,
  POP_MS,
  greetPose,
  nudgeToward,
  pathAt,
  pathLength,
  poofScale,
  popScale,
  panAt,
  rowSlots,
  selectCamera,
  walkDuration,
} from "../../../sim/creator-stage.ts";
import type { CameraGoal, HudInset, SlotPlace, Vec3 } from "../../../sim/creator-stage.ts";
import { softMesh } from "../art/soft.ts";
import { BLOB_ALPHA } from "../art/art-constants.ts";
import { slotPosition } from "../family3d.ts";
import { setFigureDetail } from "../characters/lod.ts";
import type { Family3D } from "../family3d.ts";
import { sound } from "../../components/sound.ts";
import type { WalkHost } from "./walk-host.ts";

export interface StageMember {
  readonly id: string;
  readonly kind: "survivor" | "pet";
}

export interface CreatorStage {
  /** The members in order (survivors, then pets, as the Scene_State lists them) and the selected one (null for none). */
  setMembers(members: readonly StageMember[], selectedId: string | null): void;
  /** The member poofs away (shrinks with a dust puff), then `done` runs (at once under reduced motion or for an unknown id). */
  walkOff(id: string, done: () => void): void;
  /** The member spins once (about 400 ms). Nothing happens under reduced motion or for an unknown id. */
  spin(id: string): void;
  /** Ease the camera again after the HUD changed size (a collapsed sheet, a resize). */
  refit(): void;
  /** True once the stage owns the camera (false after dispose). */
  readonly active: boolean;
  dispose(): void;
}

export interface CreatorStageOptions {
  /** A tap or click on a figure. The caller selects the same member as its DOM row does. */
  onSelect(id: string): void;
  /** What the HUD covers right now, measured from the page; the sim's guess for the width when absent. */
  insets?(): HudInset;
  /** Where each member's head is on screen (client pixels), whenever a figure moves. For the name tags and sparkles. */
  onPositions?(heads: readonly { id: string; x: number; y: number }[]): void;
  /** A dust puff at a member's feet (client pixels): when they pop in or poof away. Decorative. */
  onPuff?(at: { x: number; y: number }): void;
}

/** The idle bob stays awake this long after the last input (Art_Addendum: ambient loops pause after 8 seconds). */
const IDLE_MS = 8000;
/** A tap that moves more than this many pixels is a drag, not a select. */
const TAP_SLOP_PX = 8;
/** Radius of the glowing puck under the selected member (survivor, pet). */
const PUCK_R = [0.58, 0.42] as const;
const PUCK_HEIGHT = 0.04;
const BLOB_Y = 0.035;
const WICK_BESIDE = 0.62;
/** One dice spin lasts this long (600 ms or less). */
const SPIN_MS = 400;
/** The share of the way the camera eases toward the selected member, beyond the normal framing. */
const NUDGE = 0.06;
/** Height above the lawn of the name tag: over a survivor's head, over a pet's head. */
const TAG_Y = [1.55, 0.95] as const;

interface Mover {
  readonly path: readonly Vec3[];
  readonly t0: number;
  readonly duration: number;
  /** Distance already walked before this move, for the walking pose. */
  readonly base: number;
  readonly done?: () => void;
}

interface Placed {
  id: string;
  kind: "survivor" | "pet";
  /** Everything of this member that stands on the lawn: blob shadow, puck and the turning figure. */
  readonly carrier: Group;
  readonly turner: Group;
  readonly puck: Group;
  at: Vec3;
  target: SlotPlace;
  heading: number | null;
  walked: number;
  mover: Mover | null;
  leaving: boolean;
  /** When the dice spin began, or null. */
  spinT0: number | null;
  /** The pop-in or poof that is playing, and the greeting (wave or hop) after a selection. */
  fx: { kind: "pop" | "poof"; t0: number; done?: () => void } | null;
  greetT0: number | null;
}

/** The HUD's insets now: the sim's share for this width, plus the top bar's real height (the shell sets --hud-bar-space). */
function currentInset(measured?: () => HudInset): HudInset {
  if (measured !== undefined) return measured();
  const base = hudInsetFor(window.innerWidth);
  const bar = Number.parseFloat(document.documentElement.style.getPropertyValue("--hud-bar-space"));
  return Number.isFinite(bar) && window.innerHeight > 0 ? { ...base, top: Math.min(0.4, bar / window.innerHeight) } : base;
}

export function createCreatorStage(host: WalkHost, options: CreatorStageOptions): CreatorStage | null {
  const found = host.creatorCrew?.();
  if (found === undefined || host.cameraClaimed) return null;
  const crew: Family3D = found;
  const { view, camera, canvas } = host;
  const family = view.family;
  const kit = view.kit;
  // The exterior view sees the whole house: with the moonlight shadow pass the frame goes past the 150 draw call budget,
  // so the stage turns the shadow pass off (the figures have blob shadows) and gives it back when it ends.
  const moon = view.lights.moon;
  const moonCast = moon.castShadow;
  const saved = { yaw: family.rotation.y, position: family.position.clone(), wick: view.wick.group.position.clone() };

  host.claimCamera(true);
  family.rotation.y = 0;
  family.position.set(0, 0, 0);
  view.setLiftedWalls([]);

  const states = new Map<string, Placed>();
  let order: StageMember[] = [];
  let selected: string | null = null;
  let first = true;
  /** The first call cuts the camera to the member; later ones pan. */
  let cameraStarted = false;
  /** The small push-in toward the selected member starts with the first selection change after the first render. */
  let nudge = false;
  let disposed = false;
  let awakeUntil = performance.now() + IDLE_MS;

  // ---- the camera ----
  let cam: CameraGoal = selectCamera({ x: 9.8, y: LAWN_Y, z: -7.55 }, camera.aspect, currentInset(options.insets));
  let pan: { from: CameraGoal; to: CameraGoal; t0: number; ms: number } | null = null;
  const applyCamera = (c: CameraGoal): void => {
    cam = c;
    camera.position.set(c.position.x, c.position.y, c.position.z);
    camera.lookAt(c.target.x, c.target.y, c.target.z);
    camera.updateMatrixWorld();
  };
  applyCamera(cam);

  const focusPlace = (): Vec3 => {
    const s = selected === null ? undefined : states.get(selected);
    if (s !== undefined) return s.target;
    const slots = rowSlots(order.map((m) => m.kind));
    return slots[Math.floor(slots.length / 2)] ?? { x: 9.8, y: LAWN_Y, z: -7.55 };
  };
  function goTo(now: number, cut: boolean): void {
    const place = focusPlace();
    const base = selectCamera(place, camera.aspect, currentInset(options.insets));
    const goal = nudge && selected !== null ? nudgeToward(base, { x: place.x, y: place.y + 0.8, z: place.z }, NUDGE) : base;
    if (cut || host.reducedMotion()) {
      pan = null;
      applyCamera(goal);
    } else {
      pan = { from: cam, to: goal, t0: now, ms: SELECT_PAN_MS };
    }
    host.invalidate();
  }

  // ---- members ----
  function build(m: StageMember): Placed {
    const carrier = new Group();
    carrier.name = `creator:${m.id}`;
    const small = m.kind === "pet" ? 1 : 0;

    const puck = new Group();
    puck.name = "creator:puck";
    puck.visible = false;
    const disc = new Mesh(new CylinderGeometry(PUCK_R[small] ?? 0.5, (PUCK_R[small] ?? 0.5) + 0.03, PUCK_HEIGHT, 24), kit.materials.get("warm", "candle-amber"));
    disc.position.y = PUCK_HEIGHT / 2 + 0.01;
    disc.castShadow = false;
    puck.add(disc);
    const turner = new Group();
    carrier.add(puck, turner);
    family.add(carrier);
    return { id: m.id, kind: m.kind, carrier, turner, puck, at: { x: 0, y: LAWN_Y, z: -7.55 }, target: { x: 0, y: LAWN_Y, z: -7.55 }, heading: null, walked: 0, mover: null, leaving: false, spinT0: null, fx: null, greetT0: null };
  }

  function dropState(s: Placed): void {
    s.carrier.removeFromParent();
    // The figure under `turner` belongs to the family: only the stage's own discs are disposed here.
    for (const part of s.carrier.children) {
      if (part === s.turner) continue;
      part.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
    }
    states.delete(s.id);
  }

  function startMove(s: Placed, path: readonly Vec3[], now: number, done?: () => void): void {
    s.mover = { path, t0: now, duration: walkDuration(path), base: s.walked, ...(done === undefined ? {} : { done }) };
  }

  const reduced = (): boolean => host.reducedMotion();

  function setMembers(members: readonly StageMember[], selectedId: string | null): void {
    if (disposed) return;
    const now = performance.now();
    order = [...members];
    const slots = rowSlots(order.map((m) => m.kind));
    const ids = new Set(order.map((m) => m.id));
    let anyMoved = false;
    for (const s of [...states.values()]) if (!ids.has(s.id) && !s.leaving) dropState(s);
    order.forEach((m, i) => {
      const slot = slots[i] as SlotPlace;
      let s = states.get(m.id);
      if (s === undefined) {
        s = build(m);
        states.set(m.id, s);
        if (first || reduced()) {
          s.at = slot;
          s.target = slot;
        } else {
          s.target = slot;
          s.at = slot;
          s.fx = { kind: "pop", t0: now };
          s.turner.scale.setScalar(0.001);
          sound.play("bagPop");
          puff(slot);
        }
        return;
      }
      s.leaving = false;
      const moved = s.target.x !== slot.x || s.target.z !== slot.z;
      s.target = slot;
      if (!moved) return;
      anyMoved = true;
      if (reduced()) {
        s.mover = null;
        s.at = slot;
      } else startMove(s, [s.at, slot], now);
    });
    const was = selected;
    const wasFirst = !cameraStarted;
    selected = selectedId !== null && ids.has(selectedId) ? selectedId : null;
    if (selected !== was && selected !== null && !wasFirst && !reduced()) {
      nudge = true;
      const g = states.get(selected);
      if (g !== undefined) g.greetT0 = now;
    }
    for (const s of states.values()) s.puck.visible = s.id === selected;
    first = false;
    // Move the camera when the selected member changed or the row moved under them.
    if (selected !== was || anyMoved) goTo(now, !cameraStarted);
    cameraStarted = true;
    for (const f of crew.figures) setFigureDetail(f.figure.group, order.length >= 2 ? 2 : 0);
    wake();
  }

  function wake(): void {
    awakeUntil = performance.now() + IDLE_MS;
    host.invalidate();
    host.running(wantsFrames(performance.now()));
  }

  function walkOff(id: string, done: () => void): void {
    const s = states.get(id);
    if (disposed || s === undefined || reduced()) {
      done();
      return;
    }
    s.leaving = true;
    s.puck.visible = false;
    s.mover = null;
    s.fx = {
      kind: "poof",
      t0: performance.now(),
      done: () => {
        dropState(s);
        done();
      },
    };
    sound.play("puff");
    puff(s.at);
    wake();
  }

  function spin(id: string): void {
    const s = states.get(id);
    if (disposed || s === undefined || reduced()) return;
    s.spinT0 = performance.now();
    wake();
  }

  function wantsFrames(now: number): boolean {
    if (disposed) return false;
    for (const s of states.values()) if (s.spinT0 !== null || s.fx !== null || s.greetT0 !== null) return true;
    if (pan !== null) return true;
    for (const s of states.values()) if (s.mover !== null) return true;
    return !reduced() && now < awakeUntil;
  }

  // ---- one merged blob shadow for every member (one draw call, rebuilt only when someone moved) ----
  let blob: Mesh | null = null;
  let blobKey = "";
  function updateBlob(): void {
    const key = [...states.values()].map((s) => `${s.id}:${s.kind}:${s.at.x.toFixed(2)},${s.at.y.toFixed(2)},${s.at.z.toFixed(2)}`).join("|");
    if (key === blobKey) return;
    blobKey = key;
    if (blob !== null) {
      blob.removeFromParent();
      blob.geometry.dispose();
      blob = null;
    }
    if (states.size === 0) return;
    const discs = [...states.values()].map((s) => ({ r: s.kind === "pet" ? 0.3 : 0.44, at: [s.at.x, s.at.y + BLOB_Y, s.at.z] as const, alpha: BLOB_ALPHA, stretch: [1, 0.85] as const }));
    blob = softMesh(kit, "creator:blob-shadows", "soft", "scene-outline", discs);
    family.add(blob);
  }

  // ---- where each figure is on screen (client pixels), for specs and tools: the canvas stays aria-hidden ----
  const probe = new Vector3();
  let probeKey = "";
  function publishPositions(): void {
    const rect = canvas.getBoundingClientRect();
    const parts: string[] = [];
    const heads: { id: string; x: number; y: number }[] = [];
    for (const s of states.values()) {
      probe.set(s.at.x, s.at.y + TAG_Y[s.kind === "pet" ? 1 : 0], s.at.z).project(camera);
      heads.push({ id: s.id, x: Math.round(rect.left + ((probe.x + 1) / 2) * rect.width), y: Math.round(rect.top + ((1 - probe.y) / 2) * rect.height) });
      probe.set(s.at.x, s.at.y + 0.6, s.at.z).project(camera);
      parts.push(`${s.id}:${Math.round(rect.left + ((probe.x + 1) / 2) * rect.width)},${Math.round(rect.top + ((1 - probe.y) / 2) * rect.height)}`);
    }
    const key = parts.join(";");
    if (key === probeKey) return;
    probeKey = key;
    canvas.dataset.creatorFigures = key;
    options.onPositions?.(heads);
  }

  /** A dust puff at a lawn spot, told to the HUD in client pixels. */
  const puffProbe = new Vector3();
  function puff(at: Vec3): void {
    if (reduced() || options.onPuff === undefined) return;
    const rect = canvas.getBoundingClientRect();
    puffProbe.set(at.x, at.y + 0.1, at.z).project(camera);
    options.onPuff({ x: Math.round(rect.left + ((puffProbe.x + 1) / 2) * rect.width), y: Math.round(rect.top + ((1 - puffProbe.y) / 2) * rect.height) });
  }

  // ---- the frame tick ----
  function tick(now: number): void {
    if (disposed) return;
    if (pan !== null) {
      const elapsed = now - pan.t0;
      applyCamera(panAt(pan.from, pan.to, elapsed, pan.ms));
      if (elapsed >= pan.ms) pan = null;
    }
    // Put each figure group of the crew into its member's carrier (a rebuilt look brings a fresh group).
    const figures = crew.figures;
    const finished: (() => void)[] = [];
    order.forEach((m, i) => {
      const s = states.get(m.id);
      const fig = figures[i]?.figure.group;
      if (s === undefined) return;
      if (s.mover !== null) {
        const p = pathAt(s.mover.path, now - s.mover.t0, s.mover.duration);
        s.at = p.at;
        s.walked = s.mover.base + pathLength(s.mover.path) * Math.min(1, (now - s.mover.t0) / Math.max(1, s.mover.duration));
        s.heading = p.done ? null : p.heading;
        if (p.done) {
          const done = s.mover.done;
          s.mover = null;
          s.at = { x: s.target.x, y: s.target.y, z: s.target.z };
          if (done !== undefined) finished.push(done);
        }
      }
      s.carrier.position.set(s.at.x, s.at.y, s.at.z);
      let turn = s.heading ?? facingYaw(s.at.x, s.at.z, camera.position.x, camera.position.z);
      if (s.spinT0 !== null) {
        const k = (now - s.spinT0) / SPIN_MS;
        if (k >= 1) s.spinT0 = null;
        else turn += Math.PI * 2 * (k * k * (3 - 2 * k));
      }
      s.turner.rotation.y = turn;
      let scale = 1;
      if (s.fx !== null) {
        const ms = now - s.fx.t0;
        if (s.fx.kind === "pop") {
          scale = popScale(ms);
          if (ms >= POP_MS) s.fx = null;
        } else {
          scale = Math.max(0.001, poofScale(ms));
          if (ms >= POOF_MS) {
            const done = s.fx.done;
            s.fx = null;
            if (done !== undefined) finished.push(done);
          }
        }
      }
      s.turner.scale.set(scale, scale > 1 ? scale * (1 + (scale - 1) * 0.6) : Math.max(0.001, scale), scale);
      let tilt = 0;
      let lift = 0;
      if (s.greetT0 !== null) {
        const ms = now - s.greetT0;
        if (ms >= GREET_MS) s.greetT0 = null;
        else ({ tilt, lift } = greetPose(s.kind, ms));
      }
      s.turner.rotation.z = tilt;
      s.turner.position.y = lift;
      if (fig !== undefined) {
        if (fig.parent !== s.turner) {
          s.turner.add(fig);
          // The family sync restores full detail for small households: the stage drops the outline shells from two members on.
          setFigureDetail(fig, order.length >= 2 ? 2 : 0);
        }
        fig.position.x = 0;
        fig.position.z = 0;
        fig.rotation.y = 0;
      }
    });
    updateBlob();
    publishPositions();
    // Resizes and quality steps switch the shadow pass on again: keep it off while the stage runs.
    if (moon.castShadow) moon.castShadow = false;
    // Wick (12 meshes) stays in the 3D scene for small households; from three members on he gives up his place to the HUD Wick, to keep the frame inside the 150 draw call budget.
    view.wick.group.visible = order.length < 3;
    // Wick floats beside the selected member (or the middle of the row).
    const focus = selected === null ? undefined : states.get(selected);
    const base = focus !== undefined ? focus.at : focusPlace();
    view.wick.group.position.x = base.x + WICK_BESIDE;
    view.wick.group.position.z = base.z + 0.1;
    view.wick.group.rotation.y = facingYaw(base.x + WICK_BESIDE, base.z, camera.position.x, camera.position.z);
    // The family's own blob shadows belong to the room layout: hide them, the stage draws its own.
    for (const child of family.children) if (child instanceof Mesh && child.name.startsWith("family:blob-shadow")) child.visible = false;
    const moving = (i: number): { distance: number; walkAmount: number } | null => {
      const m = order[i];
      const s = m === undefined ? undefined : states.get(m.id);
      return s !== undefined && s.mover !== null ? { distance: s.walked, walkAmount: 1 } : null;
    };
    crew.update(now, reduced(), undefined, moving);
    for (const done of finished) done();
    host.running(wantsFrames(now));
  }
  host.setTick(tick);

  // ---- picking and input ----
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  function pickAt(clientX: number, clientY: number): string | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    let best: { id: string; distance: number } | null = null;
    for (const s of states.values()) {
      if (s.leaving) continue;
      const hits = raycaster.intersectObject(s.turner as Object3D, true);
      const hit = hits[0];
      if (hit !== undefined && (best === null || hit.distance < best.distance)) best = { id: s.id, distance: hit.distance };
    }
    return best === null ? null : best.id;
  }
  let down: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent): void => {
    down = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent): void => {
    const d = down;
    down = null;
    if (d === null || Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_SLOP_PX) return;
    const id = pickAt(e.clientX, e.clientY);
    if (id !== null) options.onSelect(id);
  };
  const onMove = (e: PointerEvent): void => {
    if (e.pointerType === "mouse") canvas.style.cursor = pickAt(e.clientX, e.clientY) === null ? "" : "pointer";
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointermove", onMove);
  const onInput = (): void => {
    if (!disposed) wake();
  };
  const INPUTS = ["pointerdown", "pointermove", "keydown"] as const;
  for (const name of INPUTS) window.addEventListener(name, onInput, { passive: true });
  const onResize = (): void => {
    // Wait a frame: the host updates the camera aspect for the new panel size in its own observer.
    requestAnimationFrame(() => {
      if (!disposed) goTo(performance.now(), true);
    });
  };
  window.addEventListener("resize", onResize);
  const resizeWatch = new ResizeObserver(onResize);
  resizeWatch.observe(host.panel);

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    host.setTick(null);
    host.running(false);
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("pointermove", onMove);
    canvas.style.cursor = "";
    delete canvas.dataset.creatorFigures;
    for (const name of INPUTS) window.removeEventListener(name, onInput);
    window.removeEventListener("resize", onResize);
    resizeWatch.disconnect();
    // Give the figures back to the family group at their room slots.
    const figures = crew.figures;
    figures.forEach((f, i) => {
      family.add(f.figure.group);
      const p = slotPosition(i);
      f.figure.group.position.x = p.x;
      f.figure.group.position.z = p.z;
      f.figure.group.rotation.y = 0;
    });
    for (const s of [...states.values()]) dropState(s);
    if (blob !== null) {
      blob.removeFromParent();
      blob.geometry.dispose();
      blob = null;
    }
    for (const child of family.children) if (child instanceof Mesh && child.name.startsWith("family:blob-shadow")) child.visible = true;
    family.rotation.y = saved.yaw;
    family.position.copy(saved.position);
    view.wick.group.position.copy(saved.wick);
    view.wick.group.rotation.y = 0;
    moon.castShadow = moonCast;
    host.claimCamera(false);
    host.invalidate();
  }
  host.onDispose(dispose);

  return {
    setMembers,
    walkOff,
    spin,
    refit: () => {
      if (disposed) return;
      requestAnimationFrame(() => {
        if (!disposed) goTo(performance.now(), false);
      });
    },
    get active() {
      return !disposed;
    },
    dispose,
  };
}
