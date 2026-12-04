// Faces (third-person Requirement 1): big kind eyes with a white highlight, eyebrows and one mouth.
// Each part is its own small group so the Character_Rig can blink the eyes, lift and tilt the brows
// and turn the mouth into the four Mouth_Shapes. Friendly faces only: no teeth, no wounds.
import type { Group } from "three";
import { PartSet, capsule, sphere } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import type { TokenName } from "../palette.ts";
import { BROW_Y, EYE_R, EYE_X, EYE_Y, MOUTH_R, MOUTH_Y } from "./constants.ts";
import { pivot } from "./rig.ts";

export interface FaceParts {
  readonly eyeLeft: Group;
  readonly eyeRight: Group;
  readonly browLeft: Group;
  readonly browRight: Group;
  readonly mouth: Group;
}

export interface FaceOptions {
  readonly name: string;
  /** Center of the head inside its group. */
  readonly cy: number;
  readonly headR: number;
  /** How far in front of the head center the eyes sit (further out behind glasses). */
  readonly eyeZ: number;
  readonly browToken: TokenName;
  /** Radius of the surface the brows and the mouth sit on (a costume sheet), default the head radius. */
  readonly surface?: number;
  /** Cheeks are drawn by the head itself; this only places the eyes, brows and mouth. */
}

/** One eye: a dark oval with a white highlight, centered on its group so the blink scales around it. */
function eye(kit: Kit, name: string, k: number): Group {
  return new PartSet()
    .add(sphere(EYE_R * k), "scene-outline", { scale: [1, 1.3, 0.55] }, { shell: false })
    .add(sphere(EYE_R * 0.32 * k), "color-white", { at: [-0.018 * k, 0.03 * k, EYE_R * 0.45 * k] }, { shell: false })
    .add(sphere(EYE_R * 0.14 * k), "color-white", { at: [0.02 * k, -0.025 * k, EYE_R * 0.42 * k] }, { shell: false })
    .build(kit, name, { castShadow: false, receiveShadow: false });
}

/** Add the face to a head group. Returns the groups the rig moves. */
export function buildFace(kit: Kit, head: Group, o: FaceOptions): FaceParts {
  const k = o.headR / 0.3;
  const eyeLeft = pivot(`${o.name}:eye-left`, EYE_X * k, o.cy + EYE_Y * k, o.eyeZ);
  const eyeRight = pivot(`${o.name}:eye-right`, -EYE_X * k, o.cy + EYE_Y * k, o.eyeZ);
  eyeLeft.add(eye(kit, `${o.name}:eye-left-mesh`, k));
  eyeRight.add(eye(kit, `${o.name}:eye-right-mesh`, k));

  const s = o.surface ?? o.headR;
  const browZ = Math.sqrt(Math.max(0, s ** 2 - (BROW_Y * k) ** 2)) + 0.005;
  const brow = (side: 1 | -1): Group => {
    const g = pivot(`${o.name}:brow-${side > 0 ? "left" : "right"}`, side * EYE_X * k, o.cy + BROW_Y * k, Math.max(browZ, o.eyeZ - 0.03));
    g.add(new PartSet().add(capsule(0.017 * k, 0.07 * k), o.browToken, { rot: [0, 0, Math.PI / 2] }, { shell: false }).build(kit, `${g.name}-mesh`, { castShadow: false, receiveShadow: false }));
    return g;
  };
  const browLeft = brow(1);
  const browRight = brow(-1);

  // The mouth: a half-sphere, dome down (a D-shaped open smile), flattened against the face.
  const mouthZ = Math.sqrt(Math.max(0, s ** 2 - (MOUTH_Y * k) ** 2)) - 0.012 * k;
  const mouth = pivot(`${o.name}:mouth`, 0, o.cy + MOUTH_Y * k, mouthZ);
  mouth.add(new PartSet().add(sphere(MOUTH_R * k, 0.5), "scene-mouth", { rot: [Math.PI, 0, 0], scale: [1, 1, 0.45] }, { shell: false }).build(kit, `${o.name}:mouth-mesh`, { castShadow: false, receiveShadow: false }));
  head.add(eyeLeft, eyeRight, browLeft, browRight, mouth);
  return { eyeLeft, eyeRight, browLeft, browRight, mouth };
}
