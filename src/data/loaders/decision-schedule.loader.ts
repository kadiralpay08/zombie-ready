// Decision_Schedule loader: the Decision_Slot hours of each Threat. Pure.
import { THREAT_IDS, isThreatId } from "../../model/threat.ts";
import type { ThreatId } from "../../model/threat.ts";
import type { EventDefinition } from "./events.loader.ts";
import { check, isRecord } from "./validate.ts";

export interface DecisionScheduleEntry {
  readonly threat: ThreatId;
  /** 3 or 4 whole-number hours from 2 to 70, strictly ascending, none at an Event's hour. */
  readonly hours: readonly number[];
}

export const MIN_SLOT_HOUR = 2;
export const MAX_SLOT_HOUR = 70;

export function loadDecisionSchedule(raw: unknown, events: readonly EventDefinition[]): DecisionScheduleEntry[] {
  check(Array.isArray(raw), "decisionSchedule", "(root)", "expected a list of entries");
  const eventHours = new Set(events.map((e) => e.hour));
  const seen = new Set<string>();
  const out: DecisionScheduleEntry[] = [];
  raw.forEach((entry: unknown, i) => {
    const id = isRecord(entry) && typeof entry.threat === "string" ? entry.threat : `#${i}`;
    check(isRecord(entry), "decisionSchedule", id, "expected an object");
    const { threat, hours } = entry;
    check(isThreatId(threat), "decisionSchedule", id, "unknown threat");
    check(!seen.has(threat), "decisionSchedule", id, "duplicate threat");
    seen.add(threat);
    check(Array.isArray(hours) && (hours.length === 3 || hours.length === 4), "decisionSchedule", id, "needs 3 or 4 hours");
    for (const h of hours) {
      check(
        typeof h === "number" && Number.isInteger(h) && h >= MIN_SLOT_HOUR && h <= MAX_SLOT_HOUR,
        "decisionSchedule",
        id,
        `hour ${String(h)} must be a whole number from ${MIN_SLOT_HOUR} to ${MAX_SLOT_HOUR}`,
      );
      check(!eventHours.has(h), "decisionSchedule", id, `hour ${h} is also an Event's hour`);
    }
    const list = hours as number[];
    for (let k = 1; k < list.length; k++) {
      check(list[k - 1]! < list[k]!, "decisionSchedule", id, "hours must be strictly ascending");
    }
    out.push({ threat, hours: list });
  });
  for (const threat of THREAT_IDS) {
    check(seen.has(threat), "decisionSchedule", threat, "threat has no schedule");
  }
  return out;
}
