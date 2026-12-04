// Art-pass named constants: sizes, counts, strengths and timings. Like ../constants.ts, these
// numbers are exempt from the Design_Token rule; every color still comes from a token.
// Pure: no DOM, no three. World units and axes follow src/sim/house-layout.ts.

// ---- Budgets (art-pass Requirement 12) ----
/** Whole frame, post-processing passes included. The scene and shadow passes keep DRAW_CALL_BUDGET (150). */
export const FRAME_DRAW_CALL_BUDGET = 250;
/**
 * Scene and shadow passes in the Hero_View and the exterior view, which lift no room and show no family:
 * the whole dressed house is drawn, so the showtime 150 is raised to 200 (art-pass Requirement 12.1).
 */
export const NO_CUTAWAY_DRAW_CALL_BUDGET = 200;
/**
 * Props that cast no moonlight shadow (art-pass Requirement 12.3): they stand against a wall or under a
 * floor, where the baked ambient occlusion already gives the contact shadow, so each saves one draw call
 * in the shadow pass. The big shapes (car, sofa, bed, door, fence, trees) keep their shadows.
 */
export const NO_SHADOW_PROPS: ReadonlySet<string> = new Set(["stove", "fridge", "table", "generator", "tool-wall", "tv", "lamp", "tub", "coat-hooks", "stairs", "shelves", "water-heater", "door", "fence"]);

// ---- Materials (art-pass Requirements 7.2, 7.3) ----
/** String-light bulbs are drawn this much brighter than their token, so the bloom picks them up. */
export const BULB_GLOW = 1.35;
/** Bulb brightness after lights out (a dim tint of the bulb color). */
export const BULB_OFF = 0.18;
/** Jack-o'-lantern faces: candle amber, a little brighter than the token for the bloom. */
export const EMBER_GLOW = 1.25;
/** Warm Light_Pools on the ground (additive). */
export const POOL_STRENGTH = 0.55;
/** Peak alpha of the soft fog discs and of the Blob_Shadows. */
export const FOG_ALPHA = 0.24;
export const BLOB_ALPHA = 0.5;
/** Moon halo (additive, no fog). */
export const HALO_STRENGTH = 0.5;
export const CLOUD_OPACITY = 0.78;

// ---- Low-poly detail of the decor parts ----
export const DECOR_SPHERE_SEGMENTS = 6;
export const DECOR_SPHERE_RINGS = 4;
export const DECOR_CYLINDER_SEGMENTS = 8;
export const DECOR_CAPSULE_SEGMENTS = 6;
export const SOFT_DISC_SEGMENTS = 14;

/** Where the garage's hanging fluorescent strip hangs (its warm Light_Pool on the floor is in halloween.ts). */
export const GARAGE_LIGHT = { x: 13.7, z: -3.2, y: 2.55 } as const;

// ---- Light lift (review notes: the scene was too dark) ----
/** Multipliers of the hemisphere and moonlight colors (the intensities stay with lights.ts, which Lightning_Flash resets). */
export const HEMI_SKY_LIFT = 1.5;
export const HEMI_GROUND_LIFT = 1.4;
export const MOONLIGHT_LIFT = 1.3;

// ---- Ambient_Decor (art-pass Requirement 10) ----
/** The clouds turn around the plot this fast (radians per second): a full turn takes about 40 minutes. */
export const CLOUD_TURN_RATE = 0.0026;
/** The ground fog slides this far (world units) to each side, one cycle in FOG_DRIFT_MS. */
export const FOG_DRIFT = 0.9;
export const FOG_DRIFT_MS = 22000;
/** With no input for this long, the Ambient_Decor loop pauses alone (showtime Requirement 46.5). */
export const DECOR_IDLE_MS = 8000;

/** Thickness of the flat floor patterns (planks, tiles, flags). Clutter that stands on the floor rests on top of them. */
export const FLOOR_PATTERN_THICKNESS = 0.02;
