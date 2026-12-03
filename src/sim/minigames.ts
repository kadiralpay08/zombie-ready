// What the mini-games leave behind for the Beam_Finder and Full_Go_Bag Badges. Session only: never saved.

export interface GoBagRecord {
  readonly packed: number;
  readonly total: number;
  readonly decoyGrabs: number;
}

export interface MiniGameRecord {
  /** null: the Flashlight_Moment did not play (or has no result); true: the kit was found in time. */
  readonly flashlightFound: boolean | null;
  readonly goBag: GoBagRecord | null;
}

export function emptyMiniGames(): MiniGameRecord {
  return { flashlightFound: null, goBag: null };
}
