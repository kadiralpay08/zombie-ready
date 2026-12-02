// Threat_Catalog loader: multipliers, fixed damage overrides, threat-only events and the
// flood evacuation addendum, all checked against the Event_Catalog. Pure.
import { THREAT_IDS, isThreatId } from "../../model/threat.ts";
import type { ThreatId } from "../../model/threat.ts";
import type { EventDefinition } from "./events.loader.ts";
import { assertCatalog, check, isRecord } from "./validate.ts";

export type ThreatModifier =
  | { readonly eventId: string; readonly multiplier: number }
  | { readonly eventId: string; readonly fixedDamage: number };

export interface ThreatCatalogEntry {
  readonly id: ThreatId;
  readonly labelKey: string;
  readonly modifiers: readonly ThreatModifier[];
  /** Events whose appliesWhen is "threatEnabled" and that this threat turns on. */
  readonly enablesEventIds: readonly string[];
  /** Extra real-life line keys appended to an event's card, by event id. */
  readonly extraRealLifeLineKeys: Readonly<Record<string, string>>;
}

export function loadThreats(
  raw: unknown,
  events: readonly EventDefinition[],
  strings: Readonly<Record<string, string>>,
): ThreatCatalogEntry[] {
  const byId = new Map(events.map((e) => [e.id, e]));
  const threats = assertCatalog("threats", raw, (entry, id): ThreatCatalogEntry => {
    check(isRecord(entry), "threats", id, "expected an object");
    check(isThreatId(entry.id), "threats", id, "unknown threat id");
    check(typeof entry.labelKey === "string" && entry.labelKey in strings, "threats", id, "labelKey is missing from en.json");
    const mods = entry.modifiers;
    check(Array.isArray(mods), "threats", id, "modifiers must be a list");
    const seen = new Set<string>();
    const modifiers = mods.map((m: unknown): ThreatModifier => {
      check(isRecord(m) && typeof m.eventId === "string" && byId.has(m.eventId), "threats", id, "modifier names an unknown event");
      check(!seen.has(m.eventId), "threats", id, `two modifiers for ${m.eventId}`);
      seen.add(m.eventId);
      const hasMultiplier = typeof m.multiplier === "number" && m.multiplier > 0;
      const hasFixed = typeof m.fixedDamage === "number" && Number.isInteger(m.fixedDamage) && m.fixedDamage >= 0;
      check(hasMultiplier !== hasFixed, "threats", id, "a modifier needs exactly one of multiplier or fixedDamage");
      return hasMultiplier ? { eventId: m.eventId, multiplier: m.multiplier as number } : { eventId: m.eventId, fixedDamage: m.fixedDamage as number };
    });
    const enables = entry.enablesEventIds;
    check(Array.isArray(enables), "threats", id, "enablesEventIds must be a list");
    for (const eventId of enables) {
      const ev = typeof eventId === "string" ? byId.get(eventId) : undefined;
      check(ev !== undefined && ev.appliesWhen === "threatEnabled", "threats", id, `cannot enable ${String(eventId)}`);
    }
    const extra = entry.extraRealLifeLineKeys;
    check(isRecord(extra), "threats", id, "extraRealLifeLineKeys must be an object");
    for (const [eventId, key] of Object.entries(extra)) {
      check(byId.has(eventId), "threats", id, `extra real-life line for unknown event ${eventId}`);
      check(typeof key === "string" && key in strings, "threats", id, `extra real-life line key for ${eventId} is missing from en.json`);
    }
    return {
      id: entry.id,
      labelKey: entry.labelKey,
      modifiers,
      enablesEventIds: enables as string[],
      extraRealLifeLineKeys: extra as Record<string, string>,
    };
  });
  for (const threatId of THREAT_IDS) {
    check(threats.some((t) => t.id === threatId), "threats", threatId, "threat is missing from the catalog");
  }
  return threats;
}