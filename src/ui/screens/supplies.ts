// Screen 3: supplies and plan, with the live Survival_Clock (Requirement 2).
import type { ItemCatalogEntry } from "../../data/loaders/items.loader.ts";
import { t } from "../../i18n/index.ts";
import { isBooleanItemId, setCount, setHas, setWaterGallons } from "../../model/inventory.ts";
import { PLAN_NOTE_MAX_LENGTH, isPlanItemId, setPlanItem, setPlanNote } from "../../model/plan.ts";
import { displayWater, displayWaterNeeded, unitToGallons, waterNeedGallons } from "../../model/units.ts";
import type { UnitSystem } from "../../model/units.ts";
import { checkCount } from "../../model/validation.ts";
import { itemApplies } from "../../model/applicability.ts";
import { createClock } from "../components/clock.ts";
import type { ScreenContext, Screen } from "../context.ts";
import { h } from "../dom.ts";
import { sourceText, unitWord } from "../format.ts";
import { announce } from "../live-region.ts";
import { withoutHuntAnswer } from "../store.ts";

const MEDICAL_ITEMS = new Set(["medicationPlanConfirmed", "refrigeratedMedicinePlanConfirmed", "devicePowerPlanConfirmed"]);

export function suppliesScreen(ctx: ScreenContext, decorateClock?: Parameters<typeof createClock>[0]): Screen {
  const { store, catalogs } = ctx;
  const clock = createClock(decorateClock);
  let unit: UnitSystem = store.getState().unitSystem;
  let waterInput: HTMLInputElement | null = null;
  let waterLabel: HTMLLabelElement | null = null;
  const waterNeed = h("p", { class: "hint", id: "water-need" });

  const source = (item: ItemCatalogEntry): HTMLAnchorElement =>
    h("a", { class: "source", href: item.sourceUrl, id: `item-${item.id}-src`, target: "_blank", rel: "noopener" }, `${t("supplies.source")}: ${sourceText(item.sourceUrl)}`);

  function countLabel(item: ItemCatalogEntry): string {
    if (item.id === "water") return t("supplies.countLabel", { label: t(item.labelKey), unit: unitWord(unit) });
    if (item.id === "daysOfFood") return t("supplies.countLabel", { label: t(item.labelKey), unit: t("item.daysOfFood.unit") });
    return t(item.labelKey);
  }

  function countValue(id: string): string {
    const inv = store.getState().inventory;
    if (id === "water") return String(displayWater(inv.waterGallons, unit));
    if (id === "flashlights" || id === "daysOfFood" || id === "blankets") return String(inv[id]);
    return "0";
  }

  function countRow(item: ItemCatalogEntry): HTMLElement {
    const id = `item-${item.id}`;
    const error = h("p", { id: `${id}-error`, class: "field-error", hidden: true });
    const input = h("input", {
      id,
      type: "text",
      inputmode: "numeric",
      autocomplete: "off",
      class: "count",
      value: countValue(item.id),
      "aria-describedby": `${id}-error ${id}-src`,
    });
    const label = h("label", { for: id, text: countLabel(item) });
    const show = (message: string | null): void => {
      error.textContent = message ?? "";
      error.hidden = message === null;
      if (message === null) input.removeAttribute("aria-invalid");
      else {
        input.setAttribute("aria-invalid", "true");
        announce(message);
      }
    };
    // Select the value on focus, so typing "3" into a field showing "0" gives 3, not 30 or 03.
    // The mouseup after a click would clear the selection, so skip that one mouseup.
    let justFocused = false;
    input.addEventListener("focus", () => {
      justFocused = true;
      input.select();
    });
    input.addEventListener("mouseup", (event) => {
      if (justFocused) event.preventDefault();
      justFocused = false;
    });
    const message = (): string => t("error.count.invalid", { field: t(item.labelKey) });
    input.addEventListener("input", () => {
      if (input.value.trim() === "") return show(null);
      const checked = checkCount(input.value, 0);
      if (checked.error !== null) return show(message());
      show(null);
      const n = checked.value;
      store.update((s) => {
        if (item.id === "water") return withoutHuntAnswer({ ...s, inventory: setWaterGallons(s.inventory, unitToGallons(n, s.unitSystem)) }, item.id);
        if (item.id === "flashlights" || item.id === "daysOfFood" || item.id === "blankets") {
          return withoutHuntAnswer({ ...s, inventory: setCount(s.inventory, item.id, n) }, item.id);
        }
        return s;
      });
    });
    input.addEventListener("change", () => {
      if (input.value.trim() === "") show(message());
    });
    if (item.id === "water") {
      waterInput = input;
      waterLabel = label;
    }
    return h("div", { class: "field" }, label, input, error, item.id === "water" ? waterNeed : null, source(item));
  }

  function checkRow(item: ItemCatalogEntry): HTMLElement {
    const id = `item-${item.id}`;
    const state = store.getState();
    const checked = item.group === "plan"
      ? isPlanItemId(item.id) && state.plan.items[item.id]
      : isBooleanItemId(item.id) && state.inventory.has[item.id];
    const box = h("input", {
      type: "checkbox",
      id,
      checked,
      "aria-describedby": `${id}-src`,
      onchange: (event) => {
        const value = (event.currentTarget as HTMLInputElement).checked;
        store.update((s) => {
          if (item.group === "plan" && isPlanItemId(item.id)) return { ...s, plan: setPlanItem(s.plan, item.id, value) };
          if (isBooleanItemId(item.id)) return withoutHuntAnswer({ ...s, inventory: setHas(s.inventory, item.id, value) }, item.id);
          return s;
        });
      },
    });
    return h(
      "div",
      { class: "check" },
      box,
      h(
        "div",
        {},
        h("label", { for: id, text: t(item.labelKey) }),
        h("br"),
        source(item),
        MEDICAL_ITEMS.has(item.id) ? h("p", { class: "hint", text: t("supplies.medicalNote") }) : null,
      ),
    );
  }

  const unitRadios = (["us", "metric"] as const).map((u) => {
    const input = h("input", {
      type: "radio",
      name: "units",
      id: `units-${u}`,
      value: u,
      checked: unit === u,
      onchange: () => store.update((s) => ({ ...s, unitSystem: u })),
    });
    return h("div", { class: "check" }, input, h("label", { for: input.id, text: t(`supplies.units.${u}`) }));
  });

  // Items that cannot apply to this household are hidden; their saved values are untouched.
  const household = store.getState().household;
  const supplyItems = catalogs.items.filter((i) => i.group === "supply" && itemApplies(i.id, household));
  const planItems = catalogs.items.filter((i) => i.group === "plan" && itemApplies(i.id, household));
  const note = (key: "meetingPlace" | "outOfAreaContact"): HTMLElement => {
    const id = `note-${key}`;
    const hintId = `${id}-hint`;
    const hint = key === "outOfAreaContact" ? h("p", { class: "hint", id: hintId, text: t("supplies.outOfAreaContactHint") }) : null;
    return h(
      "div",
      { class: "field" },
      h("label", { for: id, text: t(`supplies.${key}`) }),
      hint,
      h("input", {
        id,
        type: "text",
        maxlength: PLAN_NOTE_MAX_LENGTH,
        "aria-describedby": hint === null ? null : hintId,
        value: store.getState().plan.notes[key],
        oninput: (event) => {
          const value = (event.currentTarget as HTMLInputElement).value;
          store.update((s) => ({ ...s, plan: setPlanNote(s.plan, key, value) }));
        },
      }),
    );
  };

  const noThreatNote = h("p", { class: "hint", id: "supplies-no-threat", hidden: true });
  const gate = h("p", { class: "gate", role: "status", id: "start-gate" });
  const start = h("button", {
    type: "button",
    class: "primary",
    id: "start-night",
    text: t("night.start"),
    "aria-describedby": "start-gate",
    onclick: () => ctx.startNight(),
  });

  const element = h(
    "section",
    { class: "screen", "aria-labelledby": "supplies-title" },
    h("h2", { id: "supplies-title", text: t("supplies.heading") }),
    // Only after a visit from the Go_Bag_Report: a way back to the same night card (Requirement 10.14).
    ctx.session.run !== null && ctx.session.returnToNight === true
      ? h("p", { class: "back-to-night no-print" }, h("button", { type: "button", id: "back-to-night", text: t("goBag.backToNight"), onclick: () => ctx.go("night") }))
      : null,
    // The clock stays visible while scrolling: a sticky panel beside the list on wide
    // screens, a sticky bar at the bottom on narrow ones (styles/layout.css).
    h(
      "div",
      { class: "supplies-layout" },
      h("aside", { class: "supplies-aside" }, clock.element, noThreatNote),
      h(
        "div",
        { class: "supplies-main" },
        h("p", { text: t("supplies.intro") }),
        h(
          "p",
          { class: "hint no-print", id: "supplies-hunt-line" },
          `${t("supplies.huntLine")} `,
          h("button", { type: "button", id: "supplies-to-hunt", text: t("supplies.huntButton"), onclick: () => ctx.go("hunt") }),
        ),
        h("fieldset", {}, h("legend", { text: t("supplies.units") }), ...unitRadios),
        h("fieldset", {}, h("legend", { text: t("supplies.supplies") }), ...supplyItems.map((i) => (i.kind === "count" ? countRow(i) : checkRow(i)))),
        h("fieldset", {}, h("legend", { text: t("supplies.plan") }), ...planItems.map(checkRow), h("h3", { text: t("supplies.notes") }), note("meetingPlace"), note("outOfAreaContact")),
        gate,
        start,
      ),
    ),
  );

  const update = (): void => {
    const state = store.getState();
    if (state.unitSystem !== unit) {
      unit = state.unitSystem;
      if (waterInput !== null) waterInput.value = String(displayWater(state.inventory.waterGallons, unit));
      const waterItem = supplyItems.find((i) => i.id === "water");
      if (waterLabel !== null && waterItem !== undefined) waterLabel.textContent = countLabel(waterItem);
    }
    const need = waterNeedGallons(state.household.survivors.length);
    waterNeed.textContent = t("supplies.waterNeed", { amount: displayWaterNeeded(need, unit), unit: unitWord(unit) });
    const derivedResult = ctx.store.getDerived().result;
    clock.update(derivedResult);
    // Without a Threat there is no run to clock: say so in words and keep the night closed (Requirement 39.11).
    const noThreat = state.threat === null && state.household.survivors.length > 0;
    clock.element.hidden = noThreat;
    noThreatNote.hidden = !noThreat;
    noThreatNote.textContent = noThreat ? t("supplies.noThreat") : "";
    const blocked = state.household.survivors.length === 0;
    start.disabled = blocked || state.threat === null;
    const gateText = blocked ? t("gate.survivorRequired") : state.threat === null ? t("gate.threatRequired") : "";
    gate.textContent = gateText;
    gate.hidden = gateText === "";
  };
  update();
  return { element, update };
}