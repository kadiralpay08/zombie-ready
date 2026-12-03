// Screen 6: the printable field manual (Requirement 7).
import type { ItemCatalogEntry } from "../../data/loaders/items.loader.ts";
import { t } from "../../i18n/index.ts";
import { hasFlag, hasType } from "../../model/household.ts";
import { isBooleanItemId } from "../../model/inventory.ts";
import { displayWaterNeeded, waterNeedGallons } from "../../model/units.ts";
import type { AppState } from "../../services/app-state.ts";
import type { ScreenContext, Screen } from "../context.ts";
import { h } from "../dom.ts";
import { labelOf, medicalNotes, sourceText, threatLabel, unitWord } from "../format.ts";

const MAX_QUANTITY = 999;
/** Confirmations with a provider are not things to buy; they appear in the medical notes. */
const NOT_SHOPPING = new Set(["medicationPlanConfirmed", "devicePowerPlanConfirmed"]);

/** Missing supplies with quantities from household size and the 3-day scenario only (Requirement 7.2). */
export function shoppingList(state: AppState, items: readonly ItemCatalogEntry[]): Array<{ item: ItemCatalogEntry; quantity: string | null }> {
  const people = state.household.survivors.length;
  const inv = state.inventory;
  const relevant = (id: string): boolean => {
    if (NOT_SHOPPING.has(id)) return false;
    if (id === "infantSupplies") return hasType(state.household, "infant");
    if (id === "spareGlasses") return hasFlag(state.household, "wearsGlassesOrContacts");
    if (id === "petFoodAndWater") return state.household.pets.length > 0;
    return true;
  };
  const out: Array<{ item: ItemCatalogEntry; quantity: string | null }> = [];
  for (const item of items) {
    if (item.group !== "supply" || !relevant(item.id)) continue;
    const cap = (n: number): number => Math.min(MAX_QUANTITY, n);
    if (item.id === "water") {
      const need = waterNeedGallons(people);
      if (inv.waterGallons < need) {
        out.push({ item, quantity: t("quantity.amount", { n: displayWaterNeeded(need, state.unitSystem), unit: unitWord(state.unitSystem) }) });
      }
    } else if (item.id === "flashlights" || item.id === "blankets") {
      if (people > 0 && inv[item.id] < people) out.push({ item, quantity: t(`quantity.${item.id}`, { n: cap(people) }) });
    } else if (item.id === "daysOfFood") {
      if (inv.daysOfFood < 3) out.push({ item, quantity: t("quantity.amount", { n: 3, unit: t("item.daysOfFood.unit") }) });
    } else if (isBooleanItemId(item.id) && !inv.has[item.id]) {
      out.push({ item, quantity: null });
    }
  }
  return out;
}

export function manualScreen(ctx: ScreenContext): Screen {
  const { store, catalogs } = ctx;
  const body = h("div", { id: "manual-body" });

  function render(): void {
    const state = store.getState();
    const hh = state.household;
    const none = t("manual.noneRecorded");
    const meeting = state.plan.notes.meetingPlace.trim() || none;
    const contact = state.plan.notes.outOfAreaContact.trim() || none;
    const members = [
      ...hh.survivors.map((s) => labelOf(hh, s)),
      ...hh.pets.map((p) => t(`pet.type.${p.type}`)),
    ];
    const medical = hh.survivors
      .filter((s) => medicalNotes(s) !== "")
      .map((s) => h("li", {}, labelOf(hh, s), ": ", medicalNotes(s)));
    const rowOf = (label: string, value: Node | string): HTMLTableRowElement =>
      h("tr", {}, h("th", { scope: "row", text: label }), h("td", {}, value));
    const shopping = shoppingList(state, catalogs.items);
    body.replaceChildren(
      h(
        "section",
        { "aria-labelledby": "manual-plan-title", class: "manual-plan" },
        h("h3", { id: "manual-plan-title", text: t("manual.plan") }),
        h(
          "table",
          { class: "plan-table" },
          h(
            "tbody",
            {},
            rowOf(t("manual.household"), members.length === 0 ? none : members.join(", ")),
            rowOf(t("manual.meetingPlace"), meeting),
            rowOf(t("manual.contact"), contact),
            rowOf(t("manual.medical"), medical.length === 0 ? none : h("ul", {}, ...medical)),
            rowOf(t("manual.threat"), state.threat === null ? t("manual.noThreat") : threatLabel(state.threat)),
          ),
        ),
        h("p", { class: "notice", role: "note", text: t("notice.unofficial") }),
      ),
      h(
        "section",
        { "aria-labelledby": "manual-shopping-title", class: "print-page-break" },
        h("h3", { id: "manual-shopping-title", text: t("manual.shopping") }),
        shopping.length === 0
          ? h("p", { text: t("manual.nothingMissing") })
          : h(
              "ul",
              { id: "shopping-list" },
              ...shopping.map(({ item, quantity }) =>
                h(
                  "li",
                  { "data-item": item.id },
                  h("strong", { text: t(item.labelKey) }),
                  quantity === null ? null : `: ${quantity}`,
                  h("br"),
                  h("span", { class: "source", text: item.sourceUrl }),
                ),
              ),
            ),
      ),
      h(
        "section",
        { "aria-labelledby": "manual-wallet-title" },
        h("h3", { id: "manual-wallet-title", text: t("manual.walletCards") }),
        hh.survivors.length === 0
          ? h("p", { text: t("manual.noWalletCards") })
          : h(
              "div",
              { class: "wallet-cards" },
              ...hh.survivors.map((s) => {
                const label = labelOf(hh, s);
                const notes = medicalNotes(s) || none;
                return h(
                  "article",
                  { class: "wallet-card", "data-testid": "wallet-card", "aria-label": t("manual.walletCard", { label }) },
                  h("h4", { text: label }),
                  h("p", {}, h("strong", { text: t("manual.meetingPlace") }), `: ${meeting}`),
                  h("p", {}, h("strong", { text: t("manual.contact") }), `: ${contact}`),
                  h("p", {}, h("strong", { text: t("manual.medical") }), `: ${notes}`),
                  h("p", { class: "hint", text: t("notice.unofficial") }),
                );
              }),
            ),
      ),
    );
  }

  const element = h(
    "section",
    { class: "screen", "aria-labelledby": "manual-title" },
    h("h2", { id: "manual-title", text: t("manual.heading") }),
    h("p", { class: "no-print", text: t("manual.intro") }),
    h("button", { type: "button", class: "primary", id: "print-manual", text: t("manual.print"), onclick: () => window.print() }),
    body,
  );
  render();
  return { element, update: render };
}