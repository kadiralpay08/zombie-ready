// Hand props of the Night_Choreography (third-person Requirement 21.4): a radio, a flashlight, a
// phone, a water jug, a can, a first aid kit and a blanket. Each kind is one InstancedMesh plus one
// for its outline (2 draw calls per kind in use, none for a kind nobody holds), placed every frame on
// the right hand of the member who holds it (the blanket over the shoulders). Friendly rounded shapes,
// token colors only, no shadows, decorative.
import { Group, InstancedMesh, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { PROP_IDS } from "../../../sim/night-choreography.ts";
import type { PropId } from "../../../sim/night-choreography.ts";
import { ARM_R, BODY_PLANS, HAND_R } from "../characters/constants.ts";
import type { CharacterFigure } from "../characters/survivor.ts";
import { PartSet, box, capsule, cylinder, sphere } from "../primitives.ts";
import type { Kit } from "../primitives.ts";

const HALF_PI = Math.PI / 2;

/** The parts of each prop, centered on the hand (the blanket on the neck), facing +z. */
function propParts(id: PropId): PartSet {
  const p = new PartSet();
  switch (id) {
    case "radio":
      p.add(box(0.17, 0.1, 0.06, 0.025), "scene-appliance", { at: [0, 0.02, 0.06] });
      p.add(capsule(0.008, 0.12), "scene-metal-dark", { at: [0.06, 0.1, 0.05], rot: [0, 0, -0.25] }, { shell: false });
      p.add(box(0.07, 0.05, 0.01, 0.01), "scene-metal-dark", { at: [-0.026, 0.02, 0.092] }, { shell: false });
      p.add(sphere(0.016), "candle-amber", { at: [0.052, 0.025, 0.094], scale: [1, 1, 0.5] }, { shell: false });
      return p;
    case "flashlight":
      p.add(cylinder(0.026, 0.026, 0.14), "scene-metal-dark", { at: [0, 0, 0.09], rot: [HALF_PI, 0, 0] });
      p.add(cylinder(0.04, 0.03, 0.05), "scene-metal", { at: [0, 0, 0.18], rot: [HALF_PI, 0, 0] });
      p.add(cylinder(0.034, 0.034, 0.01), "flashlight-yellow", { at: [0, 0, 0.208], rot: [HALF_PI, 0, 0] }, { shell: false });
      return p;
    case "phone":
      p.add(box(0.075, 0.13, 0.014, 0.012), "scene-metal-dark", { at: [0, 0.03, 0.06] });
      p.add(box(0.06, 0.1, 0.006, 0.008), "scene-screen", { at: [0, 0.03, 0.069] }, { shell: false });
      p.add(box(0.04, 0.012, 0.004), "ghost-green", { at: [0, 0.05, 0.073] }, { shell: false });
      p.add(box(0.025, 0.012, 0.004), "ghost-green", { at: [-0.007, 0.02, 0.073] }, { shell: false });
      return p;
    case "waterJug":
      p.add(cylinder(0.075, 0.08, 0.17), "scene-water", { at: [0, -0.01, 0.1] });
      p.add(cylinder(0.04, 0.05, 0.04), "scene-water", { at: [0, 0.1, 0.1] });
      p.add(cylinder(0.03, 0.03, 0.025), "color-white", { at: [0, 0.13, 0.1] }, { shell: false });
      p.add(capsule(0.012, 0.07), "scene-water", { at: [0.085, 0.02, 0.1], rot: [0, 0, 0.2] }, { shell: false });
      return p;
    case "can":
      p.add(cylinder(0.04, 0.04, 0.09), "scene-metal", { at: [0, 0, 0.07] });
      p.add(cylinder(0.042, 0.042, 0.035), "scene-fabric-3", { at: [0, 0, 0.07] }, { shell: false });
      p.add(cylinder(0.036, 0.036, 0.01), "scene-metal-dark", { at: [0, 0.048, 0.07] }, { shell: false });
      return p;
    case "firstAid":
      p.add(box(0.15, 0.11, 0.055, 0.025), "color-white", { at: [0, 0.01, 0.07] });
      p.add(box(0.07, 0.022, 0.01), "scene-fabric-3", { at: [0, 0.01, 0.1] }, { shell: false });
      p.add(box(0.022, 0.07, 0.01), "scene-fabric-3", { at: [0, 0.01, 0.1] }, { shell: false });
      p.add(capsule(0.01, 0.05), "scene-metal-dark", { at: [0, 0.075, 0.07], rot: [0, 0, HALF_PI] }, { shell: false });
      return p;
    case "blanket":
      // A soft wrap over both shoulders and the back, with a striped edge, centered on the neck.
      p.add(sphere(0.3, 0.62), "scene-fabric-1", { at: [0, 0.02, -0.02], scale: [1.18, 0.78, 1.0] });
      p.add(cylinder(0.3, 0.33, 0.045), "scene-fabric-3", { at: [0, -0.2, -0.02], scale: [1.18, 1, 1.0] }, { shell: false });
      p.add(sphere(0.07), "scene-fabric-3", { at: [0, -0.04, 0.27], scale: [2.2, 0.7, 0.5] }, { shell: false });
      return p;
  }
}

interface Kind {
  readonly body: InstancedMesh;
  readonly outline: InstancedMesh;
  readonly geometries: readonly BufferGeometry[];
}

/** One slot per member: which prop it holds and the figure that holds it. */
interface Hold {
  prop: PropId | null;
  figure: CharacterFigure | null;
}

export class NightProps {
  readonly group = new Group();
  private readonly kinds = new Map<PropId, Kind>();
  private readonly holds: Hold[];
  private readonly m = new Matrix4();
  private readonly hand = new Matrix4();
  private readonly turn = new Matrix4();

  constructor(kit: Kit, capacity: number) {
    this.group.name = "night-props";
    const n = Math.max(1, capacity);
    this.holds = Array.from({ length: n }, () => ({ prop: null, figure: null }));
    const outlineMaterial = kit.materials.get("outline");
    const bodyMaterial = kit.materials.get("vertex");
    for (const id of PROP_IDS) {
      const parts = propParts(id);
      const bodyGeometry = parts.bodyGeometry(kit.palette);
      const outlineGeometry = parts.outlineGeometry();
      const body = new InstancedMesh(bodyGeometry, bodyMaterial, n);
      const outline = new InstancedMesh(outlineGeometry, outlineMaterial, n);
      for (const [mesh, suffix] of [[body, "body"], [outline, "outline"]] as const) {
        mesh.name = `night-prop:${id}:${suffix}`;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        mesh.count = 0;
        mesh.visible = false;
        this.group.add(mesh);
      }
      this.kinds.set(id, { body, outline, geometries: [bodyGeometry, outlineGeometry] });
    }
  }

  /** Put `prop` (or nothing) in the hands of member `index`, a Survivor figure. */
  hold(index: number, prop: PropId | null, figure: CharacterFigure | null): void {
    const h = this.holds[index];
    if (!h) return;
    h.prop = figure ? prop : null;
    h.figure = figure;
  }

  /** The prop member `index` holds. */
  holding(index: number): PropId | null {
    return this.holds[index]?.prop ?? null;
  }

  /** Kinds drawn this frame: 2 draw calls each. */
  get kindsInUse(): number {
    let n = 0;
    for (const k of this.kinds.values()) if (k.body.visible) n++;
    return n;
  }

  /** Re-place every held prop on its figure's hand or shoulders. Call once per frame, before rendering. */
  update(): void {
    const counts = new Map<PropId, number>();
    for (const h of this.holds) {
      if (!h.prop || !h.figure) continue;
      const kind = this.kinds.get(h.prop);
      if (!kind) continue;
      const i = counts.get(h.prop) ?? 0;
      counts.set(h.prop, i + 1);
      this.place(h.prop, h.figure, i, kind);
    }
    for (const [id, kind] of this.kinds) {
      const n = counts.get(id) ?? 0;
      kind.body.count = n;
      kind.outline.count = n;
      kind.body.visible = n > 0;
      kind.outline.visible = n > 0;
      if (n > 0) {
        kind.body.instanceMatrix.needsUpdate = true;
        kind.outline.instanceMatrix.needsUpdate = true;
      }
    }
  }

  private place(id: PropId, figure: CharacterFigure, i: number, kind: Kind): void {
    const { head, armRight } = figure.rig.parts;
    if (id === "blanket") {
      // Over the shoulders: the neck pivot of the figure, below the head.
      const parent = head.parent;
      if (!parent) return;
      parent.updateWorldMatrix(true, false);
      this.m.copy(parent.matrixWorld).multiply(this.hand.makeTranslation(head.position.x, head.position.y - 0.1, head.position.z));
    } else {
      if (!armRight) return;
      armRight.updateWorldMatrix(true, false);
      const plan = BODY_PLANS[figure.type];
      const drop = plan.armLen + ARM_R + HAND_R * 0.55;
      // The hand, with the prop turned back against the arm's swing so it stays about upright.
      this.turn.makeRotationX(-armRight.rotation.x * 0.85);
      this.m.copy(armRight.matrixWorld).multiply(this.hand.makeTranslation(0, -drop, 0)).multiply(this.turn);
    }
    kind.body.setMatrixAt(i, this.m);
    kind.outline.setMatrixAt(i, this.m);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const k of this.kinds.values()) {
      for (const g of k.geometries) g.dispose();
      k.body.dispose();
      k.outline.dispose();
    }
  }
}
