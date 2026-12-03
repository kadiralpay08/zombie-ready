// The guidance sections and their source URLs, from the hand-maintained index.
// tests/unit/data/guidance-index.test.ts re-derives the index from
// docs/official-guidance.md and fails on any difference. Pure.
import index from "./guidance-index.json";

export type GuidanceSectionTitle =
  | "Kit"
  | "Plan"
  | "Power outages"
  | "Safety skills"
  | "Evacuation"
  | "Earthquakes"
  | "Tornadoes"
  | "Floods"
  | "Hurricanes"
  | "Wildfires"
  | "Winter weather"
  | "Extreme heat";

export interface GuidanceSection {
  readonly id: string;
  readonly title: GuidanceSectionTitle;
  readonly url: string;
}

export const GUIDANCE_SECTIONS: readonly GuidanceSection[] = index.sections as GuidanceSection[];

const URLS = new Set(GUIDANCE_SECTIONS.map((s) => s.url));

/** True when the URL is a source URL of a section of docs/official-guidance.md. */
export function isGuidanceUrl(url: string): boolean {
  return URLS.has(url);
}

export function sectionByTitle(title: string): GuidanceSection | undefined {
  return GUIDANCE_SECTIONS.find((s) => s.title === title);
}