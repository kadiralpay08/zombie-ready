// Named constants of Walk_Mode (third-person spec; Showtime Requirement 53.4 as amended by the
// third-person spec): the follow camera, Wick's follow, the spot and Portal_Pad markers and the walk
// timings. Pure: no DOM, no three. Colors are token names only.
export { FOLLOW_DAMPING, IDLE_PAUSE_MS } from "../../../sim/animation.ts";

// ---- Follow_Camera (Requirement 9.1) ----
/** Yaw between the front (+z) and the side (+x) of the house, degrees. */
export const FOLLOW_YAW_DEG = 32;
export const FOLLOW_PITCH_DEG = 34;
export const FOLLOW_DISTANCE = 7.2;
/** The camera looks at this point above the Player's feet. */
export const FOLLOW_LOOK_HEIGHT = 0.9;
/** Narrow panels pull the camera back by up to this factor, so the Player keeps some room around it. */
export const FOLLOW_NARROW_MAX = 1.6;
/** The aspect at and above which no pull-back is needed. */
export const FOLLOW_WIDE_ASPECT = 1.3;
/** Below this gap (world units) the camera counts as settled. */
export const SETTLE_EPSILON = 0.01;

// ---- Wick follows the Player (Requirement 10.5) ----
/** Wick floats to the right of the Player on screen and a little further from the camera. */
export const WICK_FOLLOW_SIDE = 0.8;
export const WICK_FOLLOW_BACK = 0.3;
export const WICK_FOLLOW_HEIGHT = 0.8;
export const WICK_DAMPING = 4;

// ---- Markers (Requirements 10.4, 11.1) ----
export const SPOT_RING_RADIUS = 0.34;
/** Tube radius of the floor ring. */
export const SPOT_RING_HEIGHT = 0.04;
export const SPOT_ORB_RADIUS = 0.09;
export const SPOT_ORB_HEIGHT = 0.95;
export const SPOT_ORB_BOB = 0.06;
export const SPOT_ORB_BOB_MS = 1800;
export const SPOT_GLOW_DIM = 0.45;
export const SPOT_GLOW_NEAR = 0.9;
export const SPOT_NEAR_SCALE = 1.35;
export const MARKER_LIFT = 0.012;
export const PAD_HEIGHT = 0.035;
export const PAD_OPACITY = 0.7;
export const ARROW_HEIGHT = 0.05;
/** The highest number of Search_Spots one Walk_Mode draws (the Search_Spot_Map has 16). */
export const MAX_SPOTS = 24;

// ---- Picking ----
/** A tap within this distance of a spot marker (world units) taps the spot. */
export const SPOT_TAP_RADIUS = 0.6;
/** A press that moves more than this (CSS pixels) is a drag and walks nowhere. */
export const TAP_SLOP_PX = 8;

// ---- Floor_Fade (Requirement 10.2) ----
/** Safety net in case transitionend never fires; the CSS duration is the token --motion-walk-fade. */
export const FADE_FALLBACK_MS = 260;
