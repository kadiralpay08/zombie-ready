// Drives one figure's Character_Rig from the pure Pose_Function (third-person Requirement 6): the
// reaction with its anticipation and follow-through, the walk cycle from the distance walked, the
// wheel turn, the tail wag, Wick's bob and hem wobble, and the idle loop. Under reduced motion it
// applies the still pose once per change. Shared by Walk_Mode and the dev lineup.
import { REACTION_MS, bobAt, drapeSwayAt, poseAt, walkPhaseOf, wingFlapAt } from "../../../sim/animation.ts";
import type { Pose, ReactionId } from "../../../sim/animation.ts";
import { HEM_WOBBLE, HEM_WOBBLE_MS, TAIL_WAG_MS } from "./constants.ts";
import { ghostPose } from "./ghost.ts";
import type { GhostFigure } from "./ghost.ts";
import type { PetFigure } from "./pet.ts";
import type { CharacterFigure } from "./survivor.ts";

export type AnimatedFigure =
  | { readonly kind: "survivor"; readonly figure: CharacterFigure }
  | { readonly kind: "pet"; readonly figure: PetFigure }
  | { readonly kind: "ghost"; readonly figure: GhostFigure };

export class FigureAnimator {
  readonly target: AnimatedFigure;
  private readonly seed: number;
  private reaction: ReactionId = "idle";
  private previous: ReactionId = "idle";
  private reactionStart = -Infinity;
  /** A still pose that replaces the reaction's held pose (a Night_Action), or null. */
  private held: Pose | null = null;
  /** Keep a reaction pose for good (the lineup sheets) instead of relaxing to calm. */
  lasting = false;
  /** Ghost float height at rest (its group's y when built). */
  private readonly baseY: number;

  constructor(target: AnimatedFigure, seed: number) {
    this.target = target;
    this.seed = seed >>> 0;
    this.baseY = target.figure.group.position.y;
  }

  get currentReaction(): ReactionId {
    return this.reaction;
  }

  /** Start a reaction at `now` (the same reaction again replays it). */
  react(reaction: ReactionId, now: number): void {
    this.previous = this.reaction;
    this.reaction = reaction;
    this.reactionStart = now;
  }

  /** Hold `pose` as the settled pose of the current reaction (null returns to the reaction's own pose). */
  hold(pose: Pose | null): void {
    this.held = pose;
  }

  /** True while the reaction's 600 ms run. */
  reacting(now: number): boolean {
    return now - this.reactionStart < REACTION_MS;
  }

  /** Cape or tail sway for the clock `time` (nothing without a Drape, and still under reduced motion). */
  private drape(time: number, options: { readonly walkAmount?: number; readonly reduced: boolean }): { drapeX?: number; drapeZ?: number } {
    const t = this.target;
    if (t.kind !== "survivor" || !t.figure.rig.parts.drape) return {};
    const s = drapeSwayAt(time, this.seed, options.walkAmount ?? 0, options.reduced);
    return { drapeX: s.x, drapeZ: s.z };
  }

  /**
   * Apply the pose for `now`. `distance` is the distance walked so far, `walkAmount` 0 to 1.
   * `ambientTime` is the clock of the idle loop; the caller freezes it while the idle loop pauses.
   */
  update(now: number, options: { readonly distance?: number; readonly walkAmount?: number; readonly reduced: boolean; readonly ambientTime?: number }): void {
    const t = this.target;
    const distance = options.distance ?? 0;
    const time = options.ambientTime ?? now;
    const seated = t.kind === "survivor" && t.figure.seated;
    const pose = poseAt({
      timeMs: time,
      seed: this.seed,
      reaction: this.reaction,
      previous: this.previous,
      reactionMs: now - this.reactionStart,
      walkPhase: walkPhaseOf(distance),
      walkAmount: options.walkAmount ?? 0,
      seated,
      reduced: options.reduced,
      held: this.held ?? undefined,
      lasting: this.lasting,
    });
    switch (t.kind) {
      case "survivor":
        t.figure.rig.apply(pose, { wheelAngle: seated && t.figure.wheelRadius > 0 ? distance / t.figure.wheelRadius : 0, ...this.drape(time, options) });
        return;
      case "pet":
        t.figure.rig.apply(pose, { tail: options.reduced ? 0 : Math.sin((2 * Math.PI * time) / TAIL_WAG_MS), wings: wingFlapAt(time, this.seed, options.reduced) });
        return;
      case "ghost": {
        t.figure.rig.apply(ghostPose(pose), { hem: options.reduced ? 0 : HEM_WOBBLE * Math.sin((2 * Math.PI * time) / HEM_WOBBLE_MS) });
        t.figure.group.position.y = this.baseY + (options.reduced ? 0 : bobAt(time, this.seed));
        return;
      }
    }
  }
}
