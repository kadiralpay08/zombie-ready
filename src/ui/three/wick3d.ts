// Wick, the Ghost_Guide, for House_3D (Showtime Requirement 43.4; art-direction.md "Ghost_Guide:
// Wick"). The model lives in ./characters/ghost.ts (third-person spec Requirement 5): a soft glowing
// translucent ghost with a wobbly hem, big kind eyes, rosy cheeks and a little lantern with a warm
// light. This module keeps the Showtime API stable: `buildWick(kit, name)` and `WickFigure`.
import { buildGhost } from "./characters/ghost.ts";
import type { GhostFigure } from "./characters/ghost.ts";
import type { Kit } from "./primitives.ts";

export type { GhostFigure, WickFigure } from "./characters/ghost.ts";
export { buildGhost, ghostMaterialsOf, ghostPose } from "./characters/ghost.ts";

/** Build Wick (the Showtime signature). The result also carries its Character_Rig. */
export function buildWick(kit: Kit, name = "wick"): GhostFigure {
  return buildGhost(kit, name);
}
