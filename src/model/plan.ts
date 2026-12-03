// Household plan: the seven yes/no plan items of Requirement 2.3, plus free-text notes
// for the meeting place and the out-of-state contact so the Field_Manual and Wallet_Cards
// can show them (Requirement 7.1, 7.4). Pure.

export const PLAN_ITEM_IDS = [
  "familyMeetingPlace",
  "outOfAreaContact",
  "emergencyAlertsOn",
  "knowsShutoffs",
  "carHalfFull",
  "petFriendlyDestination",
  "coDetectorsEveryLevel",
] as const;
export type PlanItemId = (typeof PLAN_ITEM_IDS)[number];

export const PLAN_NOTE_MAX_LENGTH = 200;

export interface PlanNotes {
  /** Where the household meets. Empty string when not recorded. */
  readonly meetingPlace: string;
  /** Name and phone or email of the out-of-state contact. Empty string when not recorded. */
  readonly outOfAreaContact: string;
}

export interface Plan {
  readonly items: Readonly<Record<PlanItemId, boolean>>;
  readonly notes: PlanNotes;
}

export function emptyPlan(): Plan {
  return {
    items: {
      familyMeetingPlace: false,
      outOfAreaContact: false,
      emergencyAlertsOn: false,
      knowsShutoffs: false,
      carHalfFull: false,
      petFriendlyDestination: false,
      coDetectorsEveryLevel: false,
    },
    notes: { meetingPlace: "", outOfAreaContact: "" },
  };
}

export function isPlanItemId(value: unknown): value is PlanItemId {
  return typeof value === "string" && (PLAN_ITEM_IDS as readonly string[]).includes(value);
}

export function setPlanItem(plan: Plan, id: PlanItemId, value: boolean): Plan {
  return { ...plan, items: { ...plan.items, [id]: value } };
}

export function setPlanNote(plan: Plan, note: keyof PlanNotes, value: string): Plan {
  return { ...plan, notes: { ...plan.notes, [note]: value.slice(0, PLAN_NOTE_MAX_LENGTH) } };
}