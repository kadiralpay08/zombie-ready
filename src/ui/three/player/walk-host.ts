// The Walk_Host (third-person design): what a House_3D runtime lends to Walk_Mode. Walk_Mode never
// calls requestAnimationFrame itself; it runs a tick inside the host's single frame loop (Showtime
// Requirement 15.5) and asks for continuous frames only while something moves.
import type { PerspectiveCamera } from "three";
import type { NightCard } from "../../../sim/night.ts";
import type { StageRoomId } from "../../../data/loaders/room-map.loader.ts";
import type { HouseScene } from "../house-scene.ts";
import type { Family3D } from "../family3d.ts";

export interface WalkHost {
  /** The House_3D scene: family group, avatar, Wick, lights and cutaway. */
  readonly view: HouseScene;
  readonly camera: PerspectiveCamera;
  /** The Scene_Panel that holds the 3D_Canvas; the Walk_Surface goes inside it. */
  readonly panel: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  reducedMotion(): boolean;
  /** Draw one frame soon (Render_Scheduler "invalidate"). */
  invalidate(): void;
  /** Run `tick(now, dtMs)` inside the host loop before each render; null removes it. */
  setTick(tick: ((now: number, dtMs: number) => void) | null): void;
  /** Ask for (true) or release (false) continuous frames. Repeated calls with the same value do nothing. */
  running(on: boolean): void;
  /** While claimed, the host leaves the camera, the family placement and the cutaway to Walk_Mode. */
  claimCamera(claimed: boolean): void;
  readonly cameraClaimed: boolean;
  /** The Night_Stage shows a card in the 3D house (a card; a decision also passes its question id) or gives the family back to its own placement (null). Only House_3D has it. */
  nightCard?(card: NightCard | null, questionId?: string): void;
  /** While claimed, a host room focus (a DOM room button) goes here instead of a Camera_Pan. */
  setFocusHandler(handler: ((room: StageRoomId) => void) | null): void;
  /** Draw calls of the last rendered frame, shadow pass included (for the figure detail guard). */
  drawCalls?(): number;
  /** The family's figures with their animators, for the Creator_Stage (game mode). Only House_3D has it. */
  creatorCrew?(): Family3D;
  /** Called once when the host is disposed or loses its WebGL context. */
  onDispose(callback: () => void): void;
}
