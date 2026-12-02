// The eight scenario threats. Pure.

export const THREAT_IDS = [
  "hurricane",
  "tornado",
  "flood",
  "wildfire",
  "earthquake",
  "winterStorm",
  "heatWave",
  "powerOutage",
] as const;
export type ThreatId = (typeof THREAT_IDS)[number];

export function isThreatId(value: unknown): value is ThreatId {
  return typeof value === "string" && (THREAT_IDS as readonly string[]).includes(value);
}