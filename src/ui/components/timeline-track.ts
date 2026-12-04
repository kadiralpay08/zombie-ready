// The Timeline_Track: today's pill row, moved out of stage.ts unchanged (showtime task 3.9). DOM only.
// Lane C replaces its inside in task 6.5 without editing night.ts.
import { t } from "../../i18n/index.ts";
import { fromMarkup, h } from "../dom.ts";
import { failIcon, passIcon, questionIcon } from "../svg/art.ts";

/** One presented Event_Card, as the Timeline shows it. */
export interface TimelineEntry {
  readonly eventId: string;
  readonly hour: number;
  readonly title: string;
  readonly passed: boolean;
  /** The Survival_Meter reached 0 at this card. */
  readonly zombified: boolean;
}

/** One presented Decision_Card, as the Timeline shows it (Requirement 2.3). It has no `data-event`. */
export interface DecisionTimelineEntry {
  readonly kind: "decision";
  readonly hour: number;
  readonly title: string;
  /** "pending" while the question waits for an answer. */
  readonly state: "correct" | "wrong" | "unanswered" | "pending";
}

export type AnyTimelineEntry = TimelineEntry | DecisionTimelineEntry;


const DECISION_WORDS = { correct: "decision.outcome.correct", wrong: "decision.outcome.wrong", unanswered: "decision.outcome.unanswered", pending: "timeline.decisionPending" } as const;

function decisionNode(entry: DecisionTimelineEntry, current: boolean): HTMLLIElement {
  const outcome = t(DECISION_WORDS[entry.state]);
  const markup = entry.state === "correct" ? passIcon() : entry.state === "wrong" ? failIcon() : questionIcon();
  const icon = h("span", { class: "timeline__icon", "aria-hidden": "true" });
  icon.append(fromMarkup(markup));
  const node = h(
    "li",
    {
      class: `timeline__node timeline__node--decision timeline__node--${entry.state}${current ? " timeline__node--current" : ""}`,
      "aria-label": t("timeline.decisionNode", { hour: entry.hour, title: entry.title, outcome }),
      "data-decision": entry.state,
    },
    icon,
    h("span", { class: "timeline__text", text: outcome }),
  );
  if (current) {
    node.setAttribute("aria-current", "step");
    node.append(h("span", { class: "timeline__now", "aria-hidden": "true", text: t("timeline.now") }));
  }
  return node;
}

function timelineNode(entry: TimelineEntry, current: boolean): HTMLLIElement {
  const outcome = entry.passed ? t("night.pass") : t("night.fail");
  const name = t(entry.zombified ? "timeline.nodeZombified" : "timeline.node", { hour: entry.hour, title: entry.title, outcome });
  const icon = h("span", { class: "timeline__icon", "aria-hidden": "true" });
  icon.append(fromMarkup(entry.passed ? passIcon() : failIcon()));
  const node = h(
    "li",
    {
      class: `timeline__node ${entry.passed ? "timeline__node--pass" : "timeline__node--fail"}${current ? " timeline__node--current" : ""}`,
      "aria-label": name,
      "data-event": entry.eventId,
      "data-outcome": entry.passed ? "pass" : "fail",
    },
    icon,
    h("span", { class: "timeline__text", text: outcome }),
  );
  if (entry.zombified) node.append(h("span", { class: "timeline__text timeline__text--zombified", text: t("timeline.zombified") }));
  if (current) {
    node.setAttribute("aria-current", "step");
    // A non-color marker for the current node: the word, and a caret drawn in CSS.
    node.append(h("span", { class: "timeline__now", "aria-hidden": "true", text: t("timeline.now") }));
  }
  return node;
}


export interface TimelineTrack {
  readonly element: HTMLElement;
}

/** Build the nav once; enderTimelineTrack redraws it. The last entry is the current one. */
export function createTimelineTrack(): TimelineTrack & { readonly hourText: HTMLElement; readonly list: HTMLElement; readonly track: HTMLElement } {
  const hourText = h("p", { class: "timeline__hour", "data-testid": "timeline-hour" });
  const track = h("div", { class: "timeline__track", "aria-hidden": "true" }, h("span", { class: "timeline__fill" }));
  const list = h("ol", { class: "timeline__nodes", "data-testid": "timeline", tabindex: "0", "aria-label": t("timeline.scroll") });
  const element = h("nav", { class: "timeline", "aria-label": t("timeline.label") }, hourText, list, track);
  return { element, hourText, list, track };
}

export function renderTimelineTrack(host: Pick<ReturnType<typeof createTimelineTrack>, "hourText" | "list" | "track">, entries: readonly AnyTimelineEntry[]): void {
  host.list.replaceChildren(
    ...entries.map((entry, i) => ("kind" in entry ? decisionNode(entry, i === entries.length - 1) : timelineNode(entry, i === entries.length - 1))),
  );
  const last = entries[entries.length - 1];
  const hour = last?.hour ?? 0;
  host.hourText.textContent = t("timeline.hour", { hour });
  host.track.style.setProperty("--timeline-progress", String(hour / 72));
}
