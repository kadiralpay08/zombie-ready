// The Scene_State: the one pure description of the house that both renderers draw and the
// Scene_Mirror serializes (Requirements 50.1, 50.2, 27.1, 27.7). Pure, deterministic, DOM-free.
// Weather, Water_Level, particles and shake count stay at their neutral values until Group 6;
// items come from stageItemProps (task 5.10); `preview` stays null until task 4.9.
import type { Household, Pet, PetType, Survivor, SurvivorType } from "../model/household.ts";
import { PET_TYPES, SURVIVOR_TYPES } from "../model/household.ts";
import type { Inventory } from "../model/inventory.ts";
import { defaultPetLook, defaultSurvivorLook } from "../model/look.ts";
import type { PetLook, SurvivorLook } from "../model/look.ts";
import type { ThreatId } from "../model/threat.ts";
import { STAGE_ROOM_IDS } from "../data/loaders/room-map.loader.ts";
import type { RoomMap, StageRoomId } from "../data/loaders/room-map.loader.ts";
import { cutawayFor } from "./house-layout.ts";
import type { LiftableWallId } from "./house-layout.ts";
import { lightingState } from "./lighting.ts";
import type { QualityLevel, ThreeQualityLevel } from "./quality.ts";
import { propsOf } from "./room-props.ts";
import { stageItemProps } from "./stage-items.ts";

// The Quality_Level is declared once, in src/sim/quality.ts (Lane B's task 3.34); this re-export keeps the old imports.
export type { QualityLevel, ThreeQualityLevel };

export const AVATAR_REACTIONS = ["idle", "cheer", "wince", "shrug", "zombified", "celebrate"] as const;
export type AvatarReaction = (typeof AVATAR_REACTIONS)[number];
export const WICK_EXPRESSIONS = ["neutral", "cheer", "wince"] as const;
export type WickExpression = (typeof WICK_EXPRESSIONS)[number];

export type SceneRenderer = "3d" | "simple" | "iso";
export type MemberType = SurvivorType | PetType;
export type OnOff = "on" | "off";
export type LitDark = "lit" | "dark";

/** The room in focus when no card names one (Title, Creator and before the first card). */
export const DEFAULT_ROOM: StageRoomId = "livingRoom";
/** The Event whose presentation turns the house lights out. */
export const LIGHTS_OUT_EVENT_ID = "lights-out";

export interface SceneRoom {
  readonly room: StageRoomId;
  readonly props: readonly string[];
}
export interface SceneItem {
  readonly itemId: string;
  readonly spot: string;
  readonly room: StageRoomId;
  readonly held: boolean;
}
export type SceneAvatar =
  | { readonly memberId: string; readonly type: SurvivorType; readonly reaction: AvatarReaction; readonly look: SurvivorLook }
  | { readonly memberId: string; readonly type: PetType; readonly reaction: AvatarReaction; readonly look: PetLook };
export type ScenePreview =
  | { readonly memberId: string; readonly type: SurvivorType; readonly renderer: "3d" | "simple"; readonly look: SurvivorLook; readonly turntable: "turning" | "paused" | "still" }
  | { readonly memberId: string; readonly type: PetType; readonly renderer: "3d" | "simple"; readonly look: PetLook; readonly turntable: "turning" | "paused" | "still" };

export interface SceneState {
  readonly renderer: SceneRenderer;
  /** The focused room (Requirement 3.8). */
  readonly room: StageRoomId;
  /** All eight rooms in room-map order, each with its Props (Requirement 2.10). */
  readonly rooms: readonly SceneRoom[];
  readonly items: readonly SceneItem[];
  readonly avatars: readonly SceneAvatar[];
  readonly wick: { readonly expression: WickExpression };
  /** Sorted Weather_Effect ids. */
  readonly weather: readonly string[];
  readonly windows: LitDark;
  readonly farWindows: LitDark;
  readonly lights: OnOff;
  readonly flashlight: OnOff;
  /** Requirements 44.16, 44.18: "off" under Simple. */
  readonly flashlightBeam: OnOff;
  /** Sorted; empty under Simple (Requirement 42.16). */
  readonly liftedWalls: readonly LiftableWallId[];
  /** "simple" under Simple (Requirement 56.10). */
  readonly quality: QualityLevel;
  /** 0..1, rounded to two decimals (the mirror's precision, so the round trip holds). */
  readonly dawnMix: number;
  /** 0..1, rounded to two decimals. */
  readonly waterLevel: number;
  readonly camera: "moving" | "still";
  readonly motion: "full" | "reduced";
  readonly particles: number;
  readonly shakeCount: number;
  readonly preview: ScenePreview | null;
  readonly contextLost: boolean;
}

/** The card on screen, which sets the focused room and the reactions. */
export type SceneCard =
  | { readonly kind: "event"; readonly eventId: string; readonly passed: boolean; readonly meterAfter: number }
  | { readonly kind: "decision"; readonly room: StageRoomId; readonly answer: "correct" | "wrong" | "unanswered" | null };

/** A Survivor or Pet with the saved look, when the Household has one (Lane B adds `look`, task 4.1). */
export type SceneSurvivor = Survivor & { readonly look?: SurvivorLook };
export type ScenePet = Pet & { readonly look?: PetLook };
export interface SceneHousehold extends Household {
  readonly survivors: readonly SceneSurvivor[];
  readonly pets: readonly ScenePet[];
}

export interface SceneInput {
  readonly renderer: SceneRenderer;
  readonly household: SceneHousehold;
  readonly inventory: Inventory;
  readonly threat: ThreatId;
  readonly roomMap: RoomMap;
  /** The card on screen, or null when no card is shown. */
  readonly card: SceneCard | null;
  /** True on the last card of a night that ends in dawn: the family celebrates (Requirement 3.7). */
  readonly dawnCelebration: boolean;
  readonly hour: number;
  readonly presentedEventIds: readonly string[];
  readonly fallHour: number | null;
  readonly reduced: boolean;
  /** Scene_Panel aspect ratio (width / height), for the Cutaway. */
  readonly aspect: number;
  /** The Quality_Level of the 3D renderer; ignored under Simple. */
  readonly quality: ThreeQualityLevel;
  readonly cameraMoving: boolean;
  readonly contextLost: boolean;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** The focused room: the Room_Map room of the card's Event, the Decision's room, else DEFAULT_ROOM. */
export function focusedRoom(card: SceneCard | null, roomMap: RoomMap): StageRoomId {
  if (card === null) return DEFAULT_ROOM;
  if (card.kind === "decision") return card.room;
  return roomMap[card.eventId] ?? DEFAULT_ROOM;
}

/** Requirements 3.4 to 3.7: the family's reaction to the card on screen. */
export function avatarReaction(card: SceneCard | null, dawnCelebration: boolean): AvatarReaction {
  if (dawnCelebration) return "celebrate";
  if (card === null) return "idle";
  if (card.kind === "decision") return card.answer === null ? "idle" : card.answer === "correct" ? "cheer" : "shrug";
  if (card.meterAfter === 0) return "zombified";
  return card.passed ? "cheer" : "wince";
}

/** Requirements 4.3, 4.4: Wick cheers on a pass or correct answer, winces on the rest, neutral otherwise. */
export function wickExpression(card: SceneCard | null): WickExpression {
  if (card === null) return "neutral";
  if (card.kind === "decision") return card.answer === "correct" ? "cheer" : card.answer === "wrong" ? "wince" : "neutral";
  return card.passed && card.meterAfter > 0 ? "cheer" : "wince";
}

/** The look a member shows: the saved look when present, else the Default_Look (Requirement 34.6). */
function survivorAvatar(s: SceneSurvivor, reaction: AvatarReaction): SceneAvatar {
  return { memberId: s.id, type: s.type, reaction, look: s.look ?? defaultSurvivorLook(s.id, s.type) };
}
function petAvatar(p: ScenePet, reaction: AvatarReaction): SceneAvatar {
  return { memberId: p.id, type: p.type, reaction, look: p.look ?? defaultPetLook(p.id, p.type) };
}

export function isSurvivorType(t: string): t is SurvivorType {
  return (SURVIVOR_TYPES as readonly string[]).includes(t);
}
export function isPetType(t: string): t is PetType {
  return (PET_TYPES as readonly string[]).includes(t);
}

export function buildSceneState(input: SceneInput): SceneState {
  const simple = input.renderer === "simple";
  const room = focusedRoom(input.card, input.roomMap);
  const lighting = lightingState({
    hour: input.hour,
    lightsOutPresented: input.presentedEventIds.includes(LIGHTS_OUT_EVENT_ID),
    flashlights: input.inventory.flashlights,
    threat: input.threat,
    fallHour: input.fallHour,
    reduced: input.reduced,
    lightning: 0,
    warmLightCount: 0,
  });
  const reaction = avatarReaction(input.card, input.dawnCelebration);
  return {
    renderer: input.renderer,
    room,
    rooms: STAGE_ROOM_IDS.map((r) => ({ room: r, props: [...propsOf(r)] })),
    items: stageItemProps(input.household, input.inventory),
    avatars: [
      ...input.household.survivors.map((s) => survivorAvatar(s, reaction)),
      ...input.household.pets.map((p) => petAvatar(p, reaction)),
    ],
    wick: { expression: wickExpression(input.card) },
    weather: [],
    windows: lighting.windows,
    farWindows: lighting.farWindows,
    lights: lighting.warmLightsOn ? "on" : "off",
    flashlight: lighting.flashlightOn ? "on" : "off",
    flashlightBeam: !simple && lighting.flashlightBeam ? "on" : "off",
    liftedWalls: simple ? [] : [...cutawayFor(room, input.aspect)],
    quality: simple ? "simple" : input.quality,
    dawnMix: round2(lighting.dawnMix),
    waterLevel: 0,
    camera: input.cameraMoving && !input.reduced ? "moving" : "still",
    motion: input.reduced ? "reduced" : "full",
    particles: 0,
    shakeCount: 0,
    preview: null,
    contextLost: input.contextLost,
  };
}

/**
 * The same scene for another Active_Renderer (Requirement 48.2: switching keeps every value). Simple lifts
 * no wall, has no Flashlight_Beam and reports the Quality_Level `simple` (Requirements 42.16, 44.18, 56.10).
 * 3D lifts the walls of the focused room for this Scene_Panel aspect, shows the beam with the flashlight and
 * reports the Quality_Level (a `simple` level counts as `high`: it is the level a fresh 3D start uses).
 */
export function forRenderer(scene: SceneState, renderer: SceneRenderer, quality: QualityLevel, aspect: number): SceneState {
  if (renderer === "simple") return { ...scene, renderer, liftedWalls: [], flashlightBeam: "off", quality: "simple" };
  if (renderer === "iso") return { ...scene, renderer };
  return { ...scene, renderer, liftedWalls: [...cutawayFor(scene.room, aspect)], flashlightBeam: scene.flashlight, quality: quality === "simple" ? "high" : quality };
}
