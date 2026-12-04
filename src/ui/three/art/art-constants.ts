// Art-pass named constants: sizes, counts, strengths and timings. Like ../constants.ts, these
// numbers are exempt from the Design_Token rule; every color still comes from a token.
// Pure: no DOM, no three. World units and axes follow src/sim/house-layout.ts.

// ---- Budgets (art-pass Requirement 12) ----
/** Whole frame, post-processing passes included. The scene and shadow passes keep DRAW_CALL_BUDGET (150). */
export const FRAME_DRAW_CALL_BUDGET = 250;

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
export const FOG_ALPHA = 0.32;
export const BLOB_ALPHA = 0.5;
/** Moon halo (additive, no fog). */
export const HALO_STRENGTH = 0.5;
export const CLOUD_OPACITY = 0.78;

// ---- Low-poly detail of the decor parts ----
export const DECOR_SPHERE_SEGMENTS = 7;
export const DECOR_SPHERE_RINGS = 5;
export const DECOR_CYLINDER_SEGMENTS = 8;
export const DECOR_CAPSULE_SEGMENTS = 6;
export const SOFT_DISC_SEGMENTS = 20;
