// Decision_Catalog loader. Every question has three options, one correct answer, an
// explanation and guidance sources. The whole catalog is rejected on the first problem. Pure.
import { THREAT_IDS, isThreatId } from "../../model/threat.ts";
import type { ThreatId } from "../../model/threat.ts";
import { isGuidanceUrl } from "../guidance.ts";
import { isStageRoomId } from "./room-map.loader.ts";
import type { StageRoomId } from "./room-map.loader.ts";
import { assertCatalog, check, isRecord } from "./validate.ts";

export interface DecisionOption {
  readonly id: string;
  readonly textKey: string;
}

export interface DecisionQuestion {
  readonly id: string;
  readonly threat: ThreatId | "general";
  readonly promptKey: string;
  readonly options: readonly [DecisionOption, DecisionOption, DecisionOption];
  readonly correctOptionId: string;
  readonly explanationKey: string;
  readonly room: StageRoomId;
  /** Non-empty, distinct, every URL a guidance URL. */
  readonly sourceUrls: readonly string[];
}

/**
 * Largest allowed Length_Ratio (showtime Requirement 18.1): the longest final option text divided
 * by the shortest, counting every character of the English text, spaces included (18.10).
 */
export const MAX_LENGTH_RATIO = 1.2;

/** Length_Ratio of a question's final option texts: longest length over shortest length. */
export function lengthRatio(texts: readonly string[]): number {
  const lengths = texts.map((t) => t.length);
  const shortest = Math.min(...lengths);
  return shortest === 0 ? Infinity : Math.max(...lengths) / shortest;
}

/**
 * True when the option lengths are balanced: a Length_Ratio of 1.2 or less. Compared in whole
 * numbers (longest * 5 <= shortest * 6), so a ratio of exactly 1.2 is never lost to rounding.
 */
export function isBalanced(texts: readonly string[]): boolean {
  const lengths = texts.map((t) => t.length);
  const shortest = Math.min(...lengths);
  return shortest > 0 && Math.max(...lengths) * 5 <= shortest * 6;
}

/** Minimum questions per Threat and for "general" (Requirement 6.5). */
export const MIN_QUESTIONS = 3;

/** Guidance sections (by URL) each Threat's questions must draw on at least once. */
export const THREAT_SECTION_URLS: Readonly<Record<ThreatId, readonly string[]>> = {
  hurricane: ["https://www.ready.gov/hurricanes", "https://www.ready.gov/floods"],
  tornado: ["https://www.ready.gov/tornadoes"],
  flood: ["https://www.ready.gov/floods"],
  wildfire: ["https://www.ready.gov/wildfires"],
  earthquake: ["https://www.ready.gov/earthquakes"],
  winterStorm: ["https://www.ready.gov/winter-weather"],
  heatWave: ["https://www.ready.gov/heat"],
  powerOutage: ["https://www.ready.gov/power-outages"],
};

export function loadDecisions(raw: unknown, strings: Readonly<Record<string, string>>): DecisionQuestion[] {
  const hasString = (key: unknown): key is string => typeof key === "string" && key in strings;
  const questions = assertCatalog("decisions", raw, (entry, id): DecisionQuestion => {
    check(isRecord(entry), "decisions", id, "expected an object");
    check(typeof entry.id === "string" && entry.id !== "", "decisions", id, "missing id");
    const { threat, promptKey, correctOptionId, explanationKey, room } = entry;
    check(threat === "general" || isThreatId(threat), "decisions", id, "threat must be a Threat id or \"general\"");
    check(hasString(promptKey), "decisions", id, "promptKey is missing from en.json");
    check(Array.isArray(entry.options) && entry.options.length === 3, "decisions", id, "needs exactly three options");
    const options = entry.options.map((o: unknown) => {
      check(isRecord(o) && typeof o.id === "string" && o.id !== "", "decisions", id, "every option needs an id");
      check(hasString(o.textKey), "decisions", id, `option ${o.id} textKey is missing from en.json`);
      return { id: o.id, textKey: o.textKey };
    });
    check(new Set(options.map((o) => o.id)).size === 3, "decisions", id, "option ids must be unique");
    const texts = options.map((o) => strings[o.textKey] as string);
    check(
      isBalanced(texts),
      "decisions",
      id,
      `option lengths are unbalanced: Length_Ratio ${lengthRatio(texts).toFixed(2)} is above ${MAX_LENGTH_RATIO} (lengths ${texts.map((t) => t.length).join(", ")})`,
    );
    check(typeof correctOptionId === "string" && options.some((o) => o.id === correctOptionId), "decisions", id, "correctOptionId must be one of the options");
    check(hasString(explanationKey), "decisions", id, "explanationKey is missing from en.json");
    check(isStageRoomId(room), "decisions", id, "room must be a Stage_Room id");
    const urls = entry.sourceUrls;
    check(Array.isArray(urls) && urls.length > 0, "decisions", id, "sourceUrls needs at least one URL");
    for (const url of urls) check(typeof url === "string" && isGuidanceUrl(url), "decisions", id, "sourceUrls has a URL that is not a guidance URL");
    check(new Set(urls).size === urls.length, "decisions", id, "sourceUrls lists a URL twice");
    return {
      id: entry.id,
      threat: threat as ThreatId | "general",
      promptKey,
      options: options as unknown as DecisionQuestion["options"],
      correctOptionId: correctOptionId as string,
      explanationKey,
      room,
      sourceUrls: urls as string[],
    };
  });

  const countFor = (threat: ThreatId | "general"): number => questions.filter((q) => q.threat === threat).length;
  check(countFor("general") >= MIN_QUESTIONS, "decisions", "general", `needs at least ${MIN_QUESTIONS} general questions`);
  for (const threat of THREAT_IDS) {
    check(countFor(threat) >= MIN_QUESTIONS, "decisions", threat, `needs at least ${MIN_QUESTIONS} questions`);
    const wanted = THREAT_SECTION_URLS[threat];
    const drawsOnSection = questions.some((q) => q.threat === threat && q.sourceUrls.some((u) => wanted.includes(u)));
    check(drawsOnSection, "decisions", threat, `no question cites its guidance section (${wanted.join(" or ")})`);
  }
  return questions;
}
