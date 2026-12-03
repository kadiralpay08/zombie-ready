// Star_Rating (game-feel Requirement 11). Pure.
export type StarRating = 0 | 1 | 2 | 3;

/** Requirements 11.2, 11.3, 11.5. Zombified -> 0; Dawn: meter 100 -> 3, 70 or more -> 2, otherwise 1. */
export function starRating(finalMeter: number, outcome: "zombified" | "dawn"): StarRating {
  if (outcome === "zombified") return 0;
  if (finalMeter >= 100) return 3;
  if (finalMeter >= 70) return 2;
  return 1;
}
