// House_3D named constants: geometry sizes and positions, light intensities, shadow-map sizes,
// instance counts and timings. Requirement 53.4 exempts these numbers from the Design_Token rule;
// every House_3D color still comes from the tokens (palette.ts / tokens.ts). Pure: no DOM, no three.
// Units are world units (one Stage_Room floor is FLOOR_HEIGHT high). Axes follow
// src/sim/house-layout.ts: x along the front, y up, z toward the viewer, front wall removed at z = 0.
export {
  BASEMENT_HEIGHT,
  FLOOR_FRONT_LIP,
  FLOOR_HEIGHT,
  FLOOR_THICKNESS,
  HOUSE_DEPTH,
  ROOF_OVERHANG,
  ROOF_RISE,
  ROOF_RUN,
  ROOF_THICKNESS,
  ROOM_BOXES,
  WALL_THICKNESS,
  YARD_HEIGHT,
} from "../../sim/house-layout.ts";
import { BASEMENT_HEIGHT, FLOOR_THICKNESS, HOUSE_DEPTH } from "../../sim/house-layout.ts";
export { CAMERA_FAR, CAMERA_FOV_DEG, CAMERA_NEAR, BASE_YAW_DEG, BASE_PITCH_DEG } from "../../sim/camera.ts";
import { NARROW_MAX_WIDTH } from "../../sim/camera.ts";

// ---- Budgets (Requirements 43.8, 47.1 to 47.4) ----
export const DRAW_CALL_BUDGET = 150;
export const TRIANGLE_BUDGET = 150_000;
export const MAX_POINT_LIGHTS = 8;
export const AVATAR_MAX_MESHES = 16;
export const WICK_MAX_MESHES = 12;

// ---- Shell of the house (wall, floor and roof sizes live in src/sim/house-layout.ts for the Cutaway) ----
export const TRIM_HEIGHT = 0.18;
export const TRIM_DEPTH = 0.08;
export const CORNICE_HEIGHT = 0.12;
/** Doorways in the main-floor partitions, measured from the front. */
export const DOORWAY_DEPTH = 1.7;
export const DOORWAY_HEIGHT = 2.2;
/** Bevel radius of the big structural boxes. */
export const STRUCTURE_BEVEL = 0.04;
/** Top of the ground plane: the diorama base sits under the basement floor. */
export const GROUND_Y = -(BASEMENT_HEIGHT + FLOOR_THICKNESS);
export const BACK_Z = -HOUSE_DEPTH;

// ---- Ground, street, far houses, sky (Parallax_Layers, Requirement 42.6) ----
export const GROUND_RADIUS = 34;
export const GROUND_CENTER_X = 11;
export const GROUND_CENTER_Z = -6;
export const GROUND_THICKNESS = 0.4;
export const GROUND_SEGMENTS = 40;
export const STREET_Z = -10.5;
export const STREET_WIDTH = 3.2;
export const STREET_MIN_X = -18;
export const STREET_MAX_X = 40;
export const STREET_DASH = 1.2;
export const STREET_DASH_GAP = 1.6;
export const FAR_HOUSE_COUNT = 9;
export const FAR_HOUSE_Z = -16;
export const FAR_HOUSE_FIRST_X = -11;
export const FAR_HOUSE_SPACING = 5.5;
export const FAR_HOUSE_WIDTH = 3.4;
export const FAR_HOUSE_HEIGHT = 3.2;
export const FAR_HOUSE_DEPTH = 3;
export const FAR_WINDOWS_PER_HOUSE = 2;
export const SKY_RADIUS = 120;
export const STAR_COUNT = 40;
export const STAR_RADIUS = 0.35;

// ---- Primitive detail (low-poly) ----
export const SPHERE_WIDTH_SEGMENTS = 10;
export const SPHERE_HEIGHT_SEGMENTS = 7;
export const CYLINDER_SEGMENTS = 10;
export const CAPSULE_CAP_SEGMENTS = 3;
export const CAPSULE_RADIAL_SEGMENTS = 8;
export const BEVEL_SEGMENTS = 1;
/** Back-face outline shell width (Requirement 2.13). */
export const OUTLINE_WIDTH = 0.03;
export const SHELL_SPHERE_WIDTH_SEGMENTS = 8;
export const SHELL_SPHERE_HEIGHT_SEGMENTS = 6;
export const SHELL_CYLINDER_SEGMENTS = 8;

// ---- Family placement ----
/** Distance of the family's stage mark from the removed front wall. */
export const FAMILY_FRONT_OFFSET = 1.0;
export const AVATAR_OFFSET_X = -0.45;
export const WICK_OFFSET_X = 0.6;
export const WICK_FLOAT_Y = 0.75;

// ---- Lights (Requirement 44) ----
// The lights-out numbers live in the pure Lighting_State (src/sim/lighting.ts, task 3.27).
export { AMBIENT_ON, BEAM_OPACITY, LIGHTS_OUT_AMBIENT_FACTOR, MOONLIGHT_ON, WARM_ON } from "../../sim/lighting.ts";
import { AMBIENT_ON, MOONLIGHT_ON, WARM_ON } from "../../sim/lighting.ts";
export const MOONLIGHT_INTENSITY = MOONLIGHT_ON;
export const MOONLIGHT_OFFSET = { x: 13, y: 16, z: 14 } as const;
export const MOONLIGHT_TARGET = { x: 11, y: 0, z: -3 } as const;
export const SHADOW_MAP_WIDE = 2048;
export const SHADOW_MAP_NARROW = 1024;
export const SHADOW_CAMERA_HALF = 17;
export const SHADOW_CAMERA_NEAR = 1;
export const SHADOW_CAMERA_FAR = 60;
export const SHADOW_RADIUS = 3;
export const SHADOW_BIAS = -0.0005;
export const SHADOW_NORMAL_BIAS = 0.03;
export const HEMISPHERE_INTENSITY = AMBIENT_ON;
/** Warm point lights of the house lamps and candles. */
export const WARM_LIGHT_INTENSITY = WARM_ON;
export const WARM_LIGHT_DISTANCE = 6;
export const WARM_LIGHT_DECAY = 2;
export const LANTERN_LIGHT_INTENSITY = 1.6;
export const LANTERN_LIGHT_DISTANCE = 3;
export const FLASHLIGHT_INTENSITY = 30;
export const FLASHLIGHT_DISTANCE = 14;
/** SpotLight half-angle in radians; the Flashlight_Beam cone uses the same half-angle. */
export const FLASHLIGHT_ANGLE = 0.42;
export const FLASHLIGHT_PENUMBRA = 0.5;
export const FLASHLIGHT_DECAY = 1.5;
/** The family's hand height above the floor: the apex of the Flashlight_Beam. */
export const FLASHLIGHT_HEIGHT = 1.1;
/** How far in front of the family the beam starts, toward the room. */
export const FLASHLIGHT_FORWARD = 0.3;
/** The beam target sits on the room floor this far in front of the back wall. */
export const FLASHLIGHT_TARGET_BACK = 1.6;
/** Rooms whose floor target is hidden by a Prop (the garage car): the beam aims at the back wall instead. */
export const FLASHLIGHT_WALL_ROOMS: readonly string[] = ["garage"];
/** Height above the floor of the back-wall target. */
export const FLASHLIGHT_WALL_HEIGHT = 1.5;
/** Radial segments of the open-ended Flashlight_Beam cone. */
export const BEAM_RADIAL_SEGMENTS = 20;
/** The cone runs this much past its target, so the depth test trims it exactly at the floor or wall. */
export const BEAM_OVERSHOOT = 1.25;
/** Emissive strength of lit windows, lamp shades and Wick's glow. */
export const WINDOW_EMISSIVE = 1;
export const WARM_EMISSIVE = 0.9;
export const GHOST_GLOW_EMISSIVE = 0.35;
export const FOG_NEAR = 26;
export const FOG_FAR = 72;
/** Lightning_Flash: the hemisphere light rises by this factor while a flash is lit. */
export const LIGHTNING_HEMISPHERE_BOOST = 3;
/** Delay before the one Lightning_Flash event of "Rain and lightning". */
export const LIGHTNING_PROOF_DELAY_MS = 400;

// ---- Weather ----
export const RAIN_DROP_RADIUS = 0.018;
export const RAIN_DROP_LENGTH = 0.38;
export const RAIN_TILT = 0.22;
export const RAIN_SPEED = 9;
export const RAIN_OPACITY = 0.7;
export const RAIN_VOLUME = { width: 12, height: 9, nearZ: 0.4, farZ: 3.6 } as const;

// ---- Motion ----
/** Camera_Pan duration: 600 ms or less (Requirement 45.3). */
export const CAMERA_PAN_MS = 550;
/** A wall that the view lifts drops (or rises again) over this long; 0 under reduced motion. */
export const WALL_FADE_MS = 150;

/** Shadow-map size for a viewport width (Requirement 47.3): 2048 above 480 CSS pixels, 1024 at 480 or less. */
export function shadowMapSize(viewportWidth: number): number {
  return viewportWidth > NARROW_MAX_WIDTH ? SHADOW_MAP_WIDE : SHADOW_MAP_NARROW;
}

/** Boxes with at least this bevel get a rounded outline shell; smaller bevels keep the cheaper plain box shell. */
export const SHELL_ROUND_MIN_BEVEL = 0.06;
/** The View_Drag spring back to the base angle (Requirement 45.7: 600 ms or less). */
export const VIEW_DRAG_SPRING_MS = 500;
/** A press that moves more than this many CSS px is a drag, not a pick (Requirements 45.5, 45.10). */
export const DRAG_THRESHOLD_PX = 8;
/** Degrees of view turn per CSS px of drag. */
export const DRAG_DEG_PER_PX = 0.1;
/** A Search_Spot pick lands within this many CSS px of the spot's projected anchor. */
export const PICK_SPOT_RADIUS_PX = 28;
