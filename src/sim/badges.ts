// Badge identifiers (game-feel Requirement 16). Pure. Task 14.3 adds evaluateBadges here.
export const BADGE_IDS = ["firstDawn", "threeStars", "quickThinker", "fullGoBag", "beamFinder"] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

export const isBadgeId = (v: unknown): v is BadgeId => typeof v === "string" && (BADGE_IDS as readonly string[]).includes(v);
