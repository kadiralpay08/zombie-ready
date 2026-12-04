// Screen 5: result and autopsy, with fix and replay (Requirements 5 and 6).
import { t } from "../../i18n/index.ts";
import { huntInvite } from "../components/hunt-invite.ts";
import { buildAutopsy } from "../../sim/autopsy.ts";
import type { AutopsyEntry } from "../../sim/autopsy.ts";
import { BADGE_IDS, evaluateBadges } from "../../sim/badges.ts";
import type { BadgeId } from "../../sim/badges.ts";
import { quickThinkingGain } from "../../sim/decisions.ts";
import { runSimulation } from "../../sim/engine.ts";
import type { SimulationResult } from "../../sim/engine.ts";
import { applyFixes } from "../../sim/fixes.ts";
import { starRating } from "../../sim/rating.ts";
import type { StarRating } from "../../sim/rating.ts";
import { decisionSlotsFor } from "../../sim/selection.ts";
import type { Run, ScreenContext, Screen } from "../context.ts";
import { fromMarkup, h, keepFocus } from "../dom.ts";
import { announce } from "../live-region.ts";
import { badgeIcon, starIcon } from "../svg/art.ts";
import { createAvatars, reactionForEnd } from "../components/avatars.ts";
import { achievementToasts, starPopSound } from "../components/night-banners.ts";
import { createShareControl } from "../components/share-card.ts";
import { DAWN_RISE_VOICES, createDawnGlow } from "../components/feel.ts";
import { sound } from "../components/sound.ts";
import { mountEndScene } from "../components/end-scene.ts";
import { sourceLinks } from "../components/sources.ts";
import { missingText } from "../format.ts";

/** The headline counts up for this long, and each star fills in this far after the one before. */
const COUNT_MS = 1000;
const STAR_MS = 300;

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
  // The plain status line, now a small subline under the End_Screen's big headline (not a second card).
  const headline = h("p", { class: "outcome-line end-subline", id: "result-headline", "data-testid": "result" });
  const starRow = h("div", { class: "rating__stars", "data-testid": "stars" });
  const starText = h("p", { class: "rating__text", id: "star-text", "data-testid": "star-text" });
  const encourage = h("p", { class: "hint", id: "star-encourage", "data-testid": "star-encourage" });
  const rating = h("div", { class: "rating", "data-testid": "rating" }, h("div", { class: "rating__row" }, starRow, starText, gain), encourage);
  const newBadges = h("p", { class: "badge-notice", id: "new-badge-notice", "data-testid": "new-badge-notice" });
  const shelf = h("ul", { class: "badge-shelf", id: "badge-shelf", "data-testid": "badge-shelf", "aria-labelledby": "badge-shelf-title" });
  // Badges earned on this screen. The persisted list is the source for "Earned"; this keeps the notice after saving.
  const newlyEarned: BadgeId[] = [];
  let shownStars: StarRating | null = null;
  const avatars = createAvatars();
  // The big game-style headline of the End_Screen; #result-headline stays under it as the plain status line.
  const endHeadline = h("p", { class: "end-headline", id: "end-headline", "data-testid": "end-headline" });
  const endNote = h("p", { class: "end-note", id: "end-note" });
  /** The sunrise glow and light motes behind the headline: made once per dawn, not replayed by a live re-run. */
  let dawnGlow: HTMLElement | null = null;
  const endHero = h(
    "div",
    { class: "end-hero" },
    h("h2", { id: "result-title", class: "end-kicker", text: t("result.heading") }),
    endHeadline,
    headline,
    endNote,
    avatars.element,
  );
  // The shared 3D house behind the End_Screen (a dawn or a dark night, lit by the run's outcome).
  const endScene = mountEndScene(ctx);
  const fixAll = h("button", { type: "button", class: "primary", id: "end-fix-replay", text: t("end.fixReplay"), onclick: () => fixEverything() });
  const delta = h("p", { class: "gate", id: "replay-delta", role: "status" });
  const failure = h("div", { id: "replay-failure" });
  const list = h("ul", { class: "roster", id: "autopsy", "aria-labelledby": "autopsy-title" });

  /** Fix and replay: apply every fix the autopsy lists, then the night replays (the same live re-run as the check boxes). */
  function fixEverything(): void {
    const run = ctx.session.run;
    if (run === null) return;
    keepFocus(() => ctx.applyFixIds(run.autopsy.map((entry) => entry.eventId)));
  }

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

  const reducedMotion = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** True once the reveal has played (or was skipped), so a live re-run never replays it. */
  let revealed = false;

  /** The big headline: the plain text for screen readers, and a picture of it that counts the hours up in about 1 s. */
  function setEndHeadline(dawn: boolean, hours: number, count: boolean): void {
    const final = dawn ? t("end.madeIt") : t("end.lasted", { hours });
    const visible = (n: number): string => (dawn ? final.replace("72", String(n)) : t("end.lasted", { hours: n }));
    if (!count) {
      endHeadline.textContent = final;
      return;
    }
    const shown = h("span", { "aria-hidden": "true", text: visible(0) });
    endHeadline.replaceChildren(h("span", { class: "visually-hidden", text: final }), shown);
    const target = dawn ? 72 : hours;
    const began = performance.now();
    const step = (now: number): void => {
      const done = Math.min(1, (now - began) / COUNT_MS);
      shown.textContent = visible(Math.round(target * done));
      if (done < 1 && endHeadline.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** The stars fill in one by one, about 300 ms apart, each with a small sound. */
  function revealStars(): void {
    const icons = Array.from(starRow.querySelectorAll<SVGElement>(".star-icon--filled"));
    icons.forEach((icon) => icon.classList.add("star-icon--pending"));
    icons.forEach((icon, i) => {
      setTimeout(() => {
        if (!starRow.isConnected) return;
        icon.classList.remove("star-icon--pending");
        icon.classList.add("star-icon--pop");
        starPopSound(i);
      }, STAR_MS * (i + 1));
    });
  }

  // Stars and Badges come from the Final_Run (Requirements 11.1, 12.7). Mini-game facts are session only.
  function renderRewards(run: Run, result: SimulationResult): void {
    const stars = starRating(result.finalMeter, result.outcome);
    starRow.replaceChildren(...[0, 1, 2].map((i) => fromMarkup(starIcon(i < stars))));
    starText.textContent = t("result.stars.text", { n: stars });
    starRow.setAttribute("data-stars", String(stars));
    if (!revealed && !reducedMotion() && stars > 0) revealStars();
    encourage.hidden = stars !== 0;
    encourage.textContent = stars === 0 ? t("result.stars.encourage") : "";
    // One announcement for the rating change and any new Badge, so neither hides the other.
    const spoken: string[] = [];
    if (shownStars !== null && shownStars !== stars) spoken.push(t("result.stars.changed", { n: stars }));
    shownStars = stars;

    const slots = decisionSlotsFor(run.baseline.threat, ctx.catalogs.decisionSchedule);
    const saved = new Set(store.getState().badges);
    const fresh = evaluateBadges(result, stars, run.decisionAnswers, slots, run.minigames, saved);
    const earned = new Set<BadgeId>([...saved, ...fresh]);
    for (const id of fresh) if (!newlyEarned.includes(id)) newlyEarned.push(id);
    const names = BADGE_IDS.filter((id) => newlyEarned.includes(id)).map((id) => t(`badge.${id}.name`));
    newBadges.hidden = names.length === 0;
    newBadges.textContent = names.length === 0 ? "" : t("badge.new.notice", { names: names.join(", ") });
    shelf.replaceChildren(
      ...BADGE_IDS.map((id) => {
        const has = earned.has(id);
        return h(
          "li",
          { class: "badge", "data-badge": id, "data-state": has ? "earned" : "locked" },
          fromMarkup(badgeIcon(id, has)),
          h(
            "div",
            { class: "badge__body" },
            h("strong", { class: "badge__name", text: t(`badge.${id}.name`) }),
            h("span", { class: "badge__description", text: t(`badge.${id}.description`) }),
            h("span", { class: "badge__status", text: t(has ? "badge.status.earned" : "badge.status.locked") }),
          ),
        );
      }),
    );
    if (fresh.length > 0) spoken.push(t("badge.new.announce", { names: fresh.map((id) => t(`badge.${id}.name`)).join(", ") }));
    if (spoken.length === 0) return;
    // Saving notifies the app, so it runs after this render has finished and the screen is mounted.
    // The delay also lets the replay change (app.ts) be announced first.
    setTimeout(() => {
      if (fresh.length > 0) {
        ctx.earnBadges(fresh);
        achievementToasts(fresh.map((id) => ({ id, name: t(`badge.${id}.name`) })));
      }
      announce(spoken.join(" "));
    }, 100);
  }

  // The Share_Card shows the Final_Run, so it is rebuilt from the current run each time it is made.
  const share = createShareControl(() => {
    const run = ctx.session.run;
    if (run === null) return null;
    const result = run.currentRun;
    return {
      outcome: result.outcome,
      hours: result.hoursSurvived,
      stars: starRating(result.finalMeter, result.outcome),
      threat: run.baseline.threat,
      household: run.baseline.household,
    };
  });
  let shareKey = "";

  function render(): void {
    const run = ctx.session.run;
    if (run === null) {
      headline.textContent = t("result.notRun");
      finalMeter.hidden = true;
      gain.hidden = true;
      rating.hidden = true;
      newBadges.hidden = true;
      shelf.replaceChildren();
      list.replaceChildren();
      return;
    }
    // The Final_Run: the night's last Current_Run, with Decision_Answers and any applied fixes (Requirement 8.21).
    const result = run.currentRun;
    avatars.update(run.baseline.household, reactionForEnd(result));
    headline.textContent =
      result.outcome === "dawn" ? t("result.dawn") : t("result.zombified", { hours: result.hoursSurvived });
    element.dataset["outcome"] = result.outcome;
    setEndHeadline(result.outcome === "dawn", result.hoursSurvived, !revealed && !reducedMotion());
    if (result.outcome !== "dawn") {
      dawnGlow?.remove();
      dawnGlow = null;
    } else if (dawnGlow === null) {
      dawnGlow = createDawnGlow();
      endHero.prepend(dawnGlow);
      if (!revealed) sound.playVoices(DAWN_RISE_VOICES);
    }
    endNote.textContent = t(result.outcome === "dawn" ? "end.dawnNote" : "end.darkNote");
    endScene.update(result.outcome, result.hoursSurvived);
    fixAll.disabled = run.autopsy.length === 0 || run.autopsy.every((entry) => run.applied.includes(entry.eventId));
    finalMeter.hidden = false;
    finalMeter.textContent = t("result.finalMeter", { meter: result.finalMeter });
    renderRewards(run, result);
    revealed = true;
    const key = `${result.outcome}|${result.hoursSurvived}|${result.finalMeter}`;
    if (key !== shareKey) {
      shareKey = key;
      share.clear();
    }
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

  /** Play again: a fresh night from the household as it stands now. */
  function playAgain(): void {
    if (ctx.startNight()) ctx.go("night");
  }

  /** Back to title: the app shell's own button does it, so nothing is lost (every change is saved). */
  function backToTitle(): void {
    const shell = document.getElementById("back-to-title");
    if (shell instanceof HTMLElement) shell.click();
    else ctx.go("household");
  }

  const element = h(
    "section",
    { class: "screen end-screen", "aria-labelledby": "result-title" },
    endScene.element,
    endHero,
    h(
      "div",
      { class: "end-panel" },
      h(
        "div",
        { class: "end-actions", role: "group", "aria-label": t("end.actions") },
        fixAll,
        h("button", { type: "button", id: "end-field-manual", text: t("end.fieldManual"), onclick: () => ctx.go("manual") }),
        h("button", { type: "button", id: "end-play-again", text: t("end.playAgain"), onclick: () => playAgain() }),
        h("button", { type: "button", id: "end-back-title", text: t("end.backTitle"), onclick: () => backToTitle() }),
      ),
      finalMeter,
      rating,
      delta,
      failure,
      h("h3", { id: "autopsy-title", text: t("end.wentWrong") }),
      h("p", { text: t("result.intro") }),
      list,
      h(
        "section",
        { class: "end-buy", "aria-labelledby": "end-buy-title" },
        h("h3", { id: "end-buy-title", text: t("end.buy.heading") }),
        h("p", { text: t("end.buy.text") }),
        h("p", { class: "end-buy__links" }, sourceLinks(["https://www.ready.gov/kit", "https://www.ready.gov/plan"])),
      ),
      huntInvite(ctx),
      newBadges,
      h("h3", { id: "badge-shelf-title", text: t("badge.shelf.heading") }),
      shelf,
      share.element,
    ),
  );
  render();
  return { element, update: () => keepFocus(render) };
}