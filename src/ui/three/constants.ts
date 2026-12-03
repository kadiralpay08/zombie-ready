// House_3D named constants: geometry sizes and positions, light intensities, shadow-map sizes,
// instance counts and timings. Requirement 53.4 exempts these numbers from the Design_Token rule;
// every House_3D color still comes from the tokens (palette.ts / tokens.ts). Pure: no DOM, no three.
// Units are world units (one Stage_Room floor is FLOOR_HEIGHT high). Axes follow
// src/sim/house-layout.ts: x along the front, y up, z toward the viewer, front wall removed at z = 0.
export { BASEMENT_HEIGHT, FLOOR_HEIGHT, HOUSE_DEPTH, ROOM_BOXES, YARD_HEIGHT } from "../../sim/house-layout.ts";
import { BASEMENT_HEIGHT, HOUSE_DEPTH } from "../../sim/house-layout.ts";
export { CAMERA_FAR, CAMERA_FOV_DEG, CAMERA_NEAR, BASE_YAW_DEG, BASE_PITCH_DEG } from "../../sim/camera.ts";
import { NARROW_MAX_WIDTH } from "../../sim/camera.ts";

// ---- Budgets (Requirements 43.8, 47.1 to 47.4) ----
export const DRAW_CALL_BUDGET = 150;
export const TRIANGLE_BUDGET = 150_000;
export const MAX_POINT_LIGHTS = 8;
export const AVATAR_MAX_MESHES = 16;
export const WICK_MAX_MESHES = 12;

// ---- Shell of the house ----
export const WALL_THICKNESS = 0.25;
export const FLOOR_THICKNESS = 0.2;
/** Floor lip in front of the removed front wall. */
export const FLOOR_FRONT_LIP = 0.12;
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
/** Cut-away roof: a short back slope above each roofed block, rising toward the front. */
export const ROOF_THICKNESS = 0.18;
export const ROOF_RISE = 1.1;
export const ROOF_RUN = 1.9;
export const ROOF_OVERHANG = 0.3;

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
export const MOONLIGHT_INTENSITY = 1.3;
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
export const HEMISPHERE_INTENSITY = 1.1;
/** Warm point lights of the house lamps and candles. */
export const WARM_LIGHT_INTENSITY = 4;
export const WARM_LIGHT_DISTANCE = 6;
export const WARM_LIGHT_DECAY = 2;
export const LANTERN_LIGHT_INTENSITY = 1.6;
export const LANTERN_LIGHT_DISTANCE = 3;
export const FLASHLIGHT_INTENSITY = 30;
export const FLASHLIGHT_DISTANCE = 14;
export const FLASHLIGHT_ANGLE = 0.42;
export const FLASHLIGHT_PENUMBRA = 0.55;
export const FLASHLIGHT_DECAY = 1.5;
export const FLASHLIGHT_HEIGHT = 1.1;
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

/** Shadow-map size for a viewport width (Requirement 47.3): 2048 above 480 CSS pixels, 1024 at 480 or less. */
export function shadowMapSize(viewportWidth: number): number {
  return viewportWidth > NARROW_MAX_WIDTH ? SHADOW_MAP_WIDE : SHADOW_MAP_NARROW;
}
