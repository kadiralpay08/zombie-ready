// Screen 5: result and autopsy, with fix and replay (Requirements 5 and 6).
import { t } from "../../i18n/index.ts";
import { buildAutopsy } from "../../sim/autopsy.ts";
import type { AutopsyEntry } from "../../sim/autopsy.ts";
import { quickThinkingGain } from "../../sim/decisions.ts";
import { runSimulation } from "../../sim/engine.ts";
import { applyFixes } from "../../sim/fixes.ts";
import type { ScreenContext, Screen } from "../context.ts";
import { h, keepFocus } from "../dom.ts";
import { createAvatars, reactionForEnd } from "../components/avatars.ts";
import { sourceLinks } from "../components/sources.ts";
import { missingText } from "../format.ts";
import { tape } from "../identity.ts";

export type FixDecorator = (row: HTMLElement, entry: AutopsyEntry, done: boolean) => void;

export function resultScreen(ctx: ScreenContext, decorate?: FixDecorator): Screen {
  const { store } = ctx;
  if (ctx.session.run === null) ctx.startNight();
  const opened = ctx.session.run;
  // The "would have got you later" labels come from the Final_Run (Requirement 8.21). Once a fix is
  // applied the checklist stays as it was, so the boxes do not jump while the user checks them.
  if (opened !== null && opened.applied.length === 0) {
    opened.autopsy = buildAutopsy(opened.currentRun, opened.baseline, ctx.catalogs.events);
  }
  const finalMeter = h("p", { class: "gate", id: "final-meter", "data-testid": "final-meter" });
  const gain = h("p", { class: "gate gain", id: "quick-thinking-gain", "data-testid": "quick-thinking-gain" });
  const headline = h("p", { class: "outcome-line", id: "result-headline", "data-testid": "result" });
  const avatars = createAvatars();
  const headlineBox = h("div", { class: "result-box" }, headline);
  const delta = h("p", { class: "gate", id: "replay-delta", role: "status" });
  const failure = h("div", { id: "replay-failure" });
  const list = h("ul", { class: "roster", id: "autopsy", "aria-labelledby": "autopsy-title" });

  function row(entry: AutopsyEntry, done: boolean): HTMLLIElement {
    const unit = store.getState().unitSystem;
    const id = `fix-${entry.eventId}`;
    const title = t(entry.titleKey);
    const missing = entry.missing.map((part) => missingText(part, unit, ctx.catalogs.items));
    const li = h(
      "li",
      { "data-event": entry.eventId, "data-done": done ? "true" : "false" },
      entry.wouldHaveGotYouLater ? h("span", { class: "later", text: t("autopsy.later") }) : null,
      h(
        "div",
        { class: "check" },
        h("input", {
          type: "checkbox",
          id,
          checked: done,
          onchange: (event) => {
            const run = ctx.session.run;
            if (run === null) return;
            const checked = (event.currentTarget as HTMLInputElement).checked;
            const ids = checked ? [...run.applied, entry.eventId] : run.applied.filter((x) => x !== entry.eventId);
            keepFocus(() => ctx.applyFixIds(ids));
          },
        }),
        h(
          "div",
          {},
          h("label", { for: id }, h("strong", { text: title }), ` (${t("result.damage", { damage: entry.roundedDamage })})`),
          h("span", { class: "visually-hidden", text: t("result.markDone", { title }) }),
          h("p", { text: t(entry.fixTextKey) }),
          missing.length === 0
            ? null
            : h(
                "div",
                { class: "missing" },
                h("p", { class: "missing__heading", text: t("missing.heading") }),
                h("ul", { class: "missing__list" }, ...missing.map((text) => h("li", { text }))),
              ),
          entry.medical ? h("p", { class: "hint", text: t("supplies.medicalNote") }) : null,
          sourceLinks(entry.fixSourceUrls),
        ),
      ),
    );
    decorate?.(li, entry, done);
    return li;
  }

  function render(): void {
    const run = ctx.session.run;
    if (run === null) {
      headline.textContent = t("result.notRun");
      finalMeter.hidden = true;
      gain.hidden = true;
      list.replaceChildren();
      return;
    }
    // The Final_Run: the night's last Current_Run, with Decision_Answers and any applied fixes (Requirement 8.21).
    const result = run.currentRun;
    avatars.update(run.baseline.household, reactionForEnd(result));
    headline.textContent =
      result.outcome === "dawn" ? t("result.dawn") : t("result.zombified", { hours: result.hoursSurvived });
    finalMeter.hidden = false;
    finalMeter.textContent = t("result.finalMeter", { meter: result.finalMeter });
    // Quick_Thinking_Gain: the same inputs without and with the answers. Before any fix the "without"
    // side is the Baseline_Run; after a fix it is the fixed night with no answers, so a fix is never
    // counted as quick thinking (Requirement 8.22).
    const without =
      run.applied.length === 0
        ? run.baselineRun
        : runSimulation(applyFixes(run.baseline, run.applied, ctx.catalogs.events), ctx.catalogs, ctx.seed);
    const found = quickThinkingGain(without, result);
    gain.hidden = false;
    gain.dataset["gain"] = found.kind;
    gain.replaceChildren(
      h("span", { class: "gain__icon", "aria-hidden": "true", text: found.kind === "none" ? "–" : "★" }),
      h("span", { text: t(`result.gain.${found.kind}`, { n: found.amount }) }),
    );
    delta.textContent = run.delta === null ? "" : t("result.delta", { delta: run.delta });
    delta.hidden = run.delta === null;
    failure.replaceChildren(
      ...(run.replayFailed
        ? [
            h("p", { class: "field-error", role: "alert", text: t("result.replayFailed") }),
            h("button", { type: "button", text: t("result.replay"), onclick: () => ctx.applyFixIds([...run.applied]) }),
          ]
        : []),
    );
    if (run.autopsy.length === 0) {
      list.replaceChildren(h("li", { text: t("result.none") }));
      return;
    }
    list.replaceChildren(...run.autopsy.map((entry) => row(entry, run.applied.includes(entry.eventId))));
  }

  const element = h(
    "section",
    { class: "screen", "aria-labelledby": "result-title" },
    h("h2", { id: "result-title", text: t("result.heading") }),
    avatars.element,
    headlineBox,
    finalMeter,
    gain,
    delta,
    failure,
    h("p", { text: t("result.intro") }),
    h("h3", { id: "autopsy-title", text: t("autopsy.cause") }),
    list,
    h("button", { type: "button", class: "primary", text: t("nav.next", { screen: t("nav.manual") }), onclick: () => ctx.go("manual") }),
  );
  tape(headlineBox);
  render();
  return { element, update: () => keepFocus(render) };
}