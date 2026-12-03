// Go_Bag_Game rules that do not need a browser: which items sit in the room and how the game ends.
// The game never touches the Inventory, the Plan, the meter or the hours. Pure.
import type { GoBagRecord } from "./minigames";
import { hashString, type Seed } from "./seed";
import { chooseGoBagItems, seededSample, type GoBagPoolLike } from "./selection";

/** Requirement 10.5: the countdown lasts 20 seconds. */
export const GO_BAG_MS = 20_000;

export interface GoBagPlacement {
  readonly kind: "item" | "decoy";
  readonly id: string;
  readonly labelKey: string;
  /** Small tilt in degrees, so the items look scattered. */
  readonly tilt: number;
  /** Small shift in percent of the item box, for the same reason. */
  readonly shiftX: number;
  readonly shiftY: number;
}

/** What one game left behind. Session only. */
export interface GoBagOutcome {
  /** The 8 kit items that were in the room, in the order shown. */
  readonly itemIds: readonly string[];
  readonly packedIds: readonly string[];
  readonly decoyGrabs: number;
}

export type GoBagEnd = "complete" | "done" | "skipped" | "timeout";

/** 8 kit items and 4 decoys in a seeded order, with seeded tilt and shift. */
export function goBagLayout<I extends { id: string; labelKey: string }, D extends { id: string; labelKey: string }>(
  seed: Seed | undefined,
  pool: GoBagPoolLike<I, D>,
): GoBagPlacement[] {
  const chosen = chooseGoBagItems(seed, pool);
  const all = [
    ...chosen.items.map((i) => ({ kind: "item" as const, id: i.id, labelKey: i.labelKey })),
    ...chosen.decoys.map((d) => ({ kind: "decoy" as const, id: d.id, labelKey: d.labelKey })),
  ];
  return seededSample(seed, "go-bag-room", all, all.length).map((entry) => {
    const roll = (axis: string, span: number): number => (hashString(`${String(seed ?? "")}:${axis}:${entry.id}`) % (span * 2 + 1)) - span;
    return { ...entry, tilt: roll("tilt", 3), shiftX: roll("x", 4), shiftY: roll("y", 4) };
  });
}

export function goBagRecord(outcome: GoBagOutcome): GoBagRecord {
  return { packed: outcome.packedIds.length, total: outcome.itemIds.length, decoyGrabs: outcome.decoyGrabs };
}

/** The Full_Go_Bag condition: every kit item packed and no decoy grabbed. */
export function isFullGoBag(record: GoBagRecord): boolean {
  return record.total > 0 && record.packed === record.total && record.decoyGrabs === 0;
}

/** Kit items of the game that were not packed, in the order shown. */
export function missedIds(outcome: GoBagOutcome): string[] {
  const packed = new Set(outcome.packedIds);
  return outcome.itemIds.filter((id) => !packed.has(id));
}
