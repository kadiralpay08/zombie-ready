// The figures of House_3D (showtime task 3.12, Requirements 32 and 43): one chibi figure per
// Family_Avatar of the Scene_State and one Wick, built through the exported builders, standing in
// the focused room with a soft floor shadow. A member whose type or look changed gets a fresh figure
// from the builder on the next sync and the old one is disposed; unchanged members keep their figure.
// Reactions and Wick's expression go through the FigureAnimator (the exported pose call).
import { Group, Mesh } from "three";
import type { SceneAvatar, WickExpression } from "../../sim/scene.ts";
import type { ReactionId } from "../../sim/animation.ts";
import { REACTION_HOLD_MS, REACTION_MS, RELAX_MS } from "../../sim/animation.ts";
import { isPetType } from "../../sim/scene.ts";
import { buildCharacter } from "./characters/survivor.ts";
import type { CharacterFigure } from "./characters/survivor.ts";
import { buildPet } from "./characters/pet.ts";
import type { PetFigure } from "./characters/pet.ts";
import { FigureAnimator } from "./characters/animator.ts";
import { setFigureDetail } from "./characters/lod.ts";
import type { GhostFigure } from "./characters/ghost.ts";
import { softMesh } from "./art/soft.ts";
import { BLOB_ALPHA } from "./art/art-constants.ts";
import { AVATAR_OFFSET_X } from "./constants.ts";
import type { Kit } from "./primitives.ts";

/** Time a reaction needs to play out and settle, for the Ambient_Loop that carries it. */
export const REACTION_SETTLE_MS = REACTION_MS + REACTION_HOLD_MS + RELAX_MS;
/** From this many figures on, every figure gives up their outline shells to stay inside the draw call budget. */
export const CROWD_DETAIL_FROM = 5;

const BLOB_Y = 0.035;
/** Column spacing and the two rows of the family: the first row at the back, the second toward the camera. */
const COLUMN = 0.62;
const ROW_FRONT = 0.55;

type Fig = { kind: "survivor"; figure: CharacterFigure } | { kind: "pet"; figure: PetFigure };

interface Member {
  key: string;
  fig: Fig;
  animator: FigureAnimator;
  reaction: ReactionId;
  slot: number;
}

export interface Family3D {
  /** The first Survivor's figure (Walk_Mode and the night choreography use it), or null before the first sync. */
  readonly primary: CharacterFigure | null;
  /** Every member's figure in slot order (the Night_Stage's Choreo_Player takes them over while a card plays). */
  readonly figures: readonly Fig[];
  readonly wick: GhostFigure;
  readonly count: number;
  /** Place the members in the focused room, rebuild changed ones, start the new reactions at `now`. */
  sync(avatars: readonly SceneAvatar[], wick: WickExpression, now: number): { readonly rebuilt: readonly string[]; readonly reacting: boolean };
  /** Pose every figure for `now`. */
  update(now: number, reduced: boolean, ambientTime?: number, walk?: (index: number) => { readonly distance: number; readonly walkAmount: number } | null): void;
  dispose(): void;
}

export interface Family3DOptions {
  readonly kit: Kit;
  readonly parent: Group;
  readonly wick: GhostFigure;
  /** Called when the first Survivor's figure is replaced, so the scene's `avatar` follows. */
  readonly onPrimary: (figure: CharacterFigure, previous: CharacterFigure | null) => void;
}

/** Position of a slot in the family group's own frame (x along the row, z toward the camera). */
export function slotPosition(slot: number): { x: number; z: number } {
  if (slot === 0) return { x: AVATAR_OFFSET_X, z: 0 };
  const col = Math.floor(slot / 2);
  return { x: AVATAR_OFFSET_X - COLUMN * col, z: slot % 2 === 1 ? ROW_FRONT : 0 };
}

function keyOf(a: SceneAvatar): string {
  return `${a.memberId}|${a.type}|${JSON.stringify(a.look)}`;
}

function disposeFigure(group: Group): void {
  group.removeFromParent();
  group.traverse((o) => {
    if (o instanceof Mesh) o.geometry.dispose();
  });
}

const EXPRESSION_REACTION: Readonly<Record<WickExpression, ReactionId>> = { neutral: "idle", cheer: "cheer", wince: "wince" };

export function createFamily3D(options: Family3DOptions): Family3D {
  const { kit, parent, wick } = options;
  const wickAnimator = new FigureAnimator({ kind: "ghost", figure: wick }, 0x57);
  let wickExpression: WickExpression = "neutral";
  let members: Member[] = [];
  let primary: CharacterFigure | null = null;
  let shadow: Mesh | null = null;
  let disposed = false;

  /** The Blob_Shadow stands in for the moonlight shadow (a shadow-casting figure is drawn twice, Requirement 47.2). */
  function noCast(g: Group): void {
    g.traverse((o) => {
      o.castShadow = false;
    });
  }
  function build(a: SceneAvatar): Fig {
    if (isPetType(a.type)) {
      const figure = buildPet(a.type, a.look as never, kit, `pet:${a.memberId}`);
      noCast(figure.group);
      return { kind: "pet", figure };
    }
    const figure = buildCharacter(a.look as never, kit, { name: `survivor:${a.memberId}`, type: a.type });
    noCast(figure.group);
    return { kind: "survivor", figure };
  }

  function remakeShadow(): void {
    if (shadow !== null) {
      shadow.removeFromParent();
      shadow.geometry.dispose();
      shadow = null;
    }
    if (members.length === 0) return;
    // The first member's disc comes with the art pass (createFamilyShadow); the others get one each.
    const discs = members.slice(1).map((m) => {
      const p = slotPosition(m.slot);
      const small = m.fig.kind === "pet";
      return { r: small ? 0.3 : 0.42, at: [p.x, BLOB_Y, p.z] as const, alpha: BLOB_ALPHA * (small ? 0.7 : 1), stretch: [1, 0.85] as const };
    });
    if (discs.length === 0) return;
    shadow = softMesh(kit, "family:blob-shadow:members", "soft", "scene-outline", discs);
    parent.add(shadow);
  }

  const api: Family3D = {
    get primary() {
      return primary;
    },
    get figures() {
      return members.map((m) => m.fig);
    },
    wick,
    get count() {
      return members.length;
    },
    sync(avatars, wickExpr, now) {
      const rebuilt: string[] = [];
      let reacting = false;
      const next: Member[] = [];
      const old = new Map(members.map((m) => [m.key, m]));
      avatars.forEach((a, slot) => {
        const key = keyOf(a);
        const hit = old.get(key);
        if (hit) {
          old.delete(key);
          hit.slot = slot;
          next.push(hit);
          return;
        }
        const fig = build(a);
        const seed = (slot + 1) * 0x9e3 + a.memberId.length;
        const animator = new FigureAnimator(fig.kind === "pet" ? { kind: "pet", figure: fig.figure } : { kind: "survivor", figure: fig.figure }, seed);
        parent.add(fig.figure.group);
        rebuilt.push(a.memberId);
        next.push({ key, fig, animator, reaction: "idle", slot });
      });
      // Members that left or changed: dispose the old figure.
      for (const gone of old.values()) disposeFigure(gone.fig.figure.group);
      members = next;
      avatars.forEach((a, i) => {
        const m = members[i];
        if (m === undefined) return;
        const p = slotPosition(m.slot);
        m.fig.figure.group.position.set(p.x, 0, p.z);
        // Zombified and celebrate stay for good; the other reactions play and settle.
        m.animator.lasting = a.reaction === "zombified" || a.reaction === "celebrate";
        if (m.reaction !== a.reaction || rebuilt.includes(a.memberId)) {
          m.reaction = a.reaction;
          m.animator.react(a.reaction, now);
          reacting = true;
        }
      });
      if (wickExpr !== wickExpression) {
        wickExpression = wickExpr;
        wickAnimator.react(EXPRESSION_REACTION[wickExpr], now);
        wickAnimator.lasting = false;
        reacting = true;
      }
      // The first Survivor is the one Walk_Mode and the choreography follow.
      const first = members.find((m): m is Member & { fig: { kind: "survivor"; figure: CharacterFigure } } => m.fig.kind === "survivor");
      const nextPrimary = first ? first.fig.figure : null;
      if (nextPrimary !== primary) {
        const previous = primary;
        primary = nextPrimary;
        if (nextPrimary !== null) options.onPrimary(nextPrimary, previous);
      }
      const crowd = members.length >= CROWD_DETAIL_FROM;
      members.forEach((m, i) => {
        setFigureDetail(m.fig.figure.group, crowd ? 2 : 0);
        // A big household also drops the brow meshes of the figures at the back (11 meshes become 9), which keeps eight members inside the draw call budget; the eyes and mouth still show the reaction.
        m.fig.figure.group.traverse((o) => {
          if (o.name.includes(":brow-")) o.visible = !(crowd && i >= 2);
        });
      });
      if (rebuilt.length > 0 || old.size > 0) remakeShadow();
      return { rebuilt, reacting };
    },
    update(now, reduced, ambientTime, walk) {
      const o = ambientTime === undefined ? { reduced } : { reduced, ambientTime };
      members.forEach((m, i) => {
        const w = walk?.(i);
        m.animator.update(now, w ? { ...o, distance: w.distance, walkAmount: w.walkAmount } : o);
      });
      wickAnimator.update(now, o);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const m of members) disposeFigure(m.fig.figure.group);
      members = [];
      if (shadow !== null) {
        shadow.removeFromParent();
        shadow.geometry.dispose();
      }
      shadow = null;
    },
  };
  return api;
}
