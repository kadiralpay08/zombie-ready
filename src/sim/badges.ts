// Badges (game-feel Requirement 12). Pure.
import type { DecisionAnswers, RunSummary } from "./decisions";
import { isFullGoBag } from "./go-bag";
import type { MiniGameRecord } from "./minigames";
import type { StarRating } from "./rating";

export type { MiniGameRecord } from "./minigames";

export const BADGE_IDS = ["firstDawn", "threeStars", "quickThinker", "fullGoBag", "beamFinder"] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

export const isBadgeId = (v: unknown): v is BadgeId => typeof v === "string" && (BADGE_IDS as readonly string[]).includes(v);

/**
 * Requirements 12.1-12.6. Returns the badges the finished night earns that are not already earned,
 * in BADGE_IDS order. `slots` are the Threat's Decision_Slot hours; a night without slots never earns Quick_Thinker.
 */
export function evaluateBadges(
  result: RunSummary,
  stars: StarRating,
  answers: DecisionAnswers,
  slots: readonly number[],
  minigames: MiniGameRecord,
  alreadyEarned: ReadonlySet<BadgeId>,
): BadgeId[] {
  const met: Record<BadgeId, boolean> = {
    firstDawn: result.outcome === "dawn",
    threeStars: stars === 3,
    quickThinker: slots.length > 0 && slots.every((h) => answers[h] === "correct"),
    fullGoBag: minigames.goBag !== null && isFullGoBag(minigames.goBag),
    // The kit found by the Kit_Beam or by the Still_Kit_Choice: both record flashlightFound true
    // through foundKit in src/sim/flashlight.ts (game-feel 12.5, showtime 21.7).
    beamFinder: minigames.flashlightFound === true,
  };
  return BADGE_IDS.filter((id) => met[id] && !alreadyEarned.has(id));
}
