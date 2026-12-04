// Screen 2: the threat (Requirement 3). Phase 2 adds the city search and Zombie radio here.
import { t } from "../../i18n/index.ts";
import { THREAT_IDS } from "../../model/threat.ts";
import type { ScreenContext, Screen } from "../context.ts";
import { h } from "../dom.ts";
import { threatLabel } from "../format.ts";
import { announce } from "../live-region.ts";

export function threatScreen(ctx: ScreenContext): Screen {
  const { store } = ctx;
  const radios = THREAT_IDS.map((id) => {
    const input = h("input", {
      type: "radio",
      name: "threat",
      id: `threat-${id}`,
      value: id,
      checked: store.getState().threat === id,
      onchange: () => {
        store.update((s) => ({ ...s, threat: id }));
        announce(t("threat.chosen", { threat: threatLabel(id) }));
      },
    });
    return h("div", { class: "check threat-card" }, input, h("label", { for: input.id, text: threatLabel(id) }));
  });
  const next = h("button", { type: "button", class: "primary", text: t("nav.next", { screen: t("nav.supplies") }), onclick: () => ctx.go("supplies") });
  const element = h(
    "section",
    { class: "screen", "aria-labelledby": "threat-title" },
    h("h2", { id: "threat-title", text: t("threat.heading") }),
    h("p", { text: t("threat.intro") }),
    h("fieldset", { class: "threat-cards" }, h("legend", { text: t("threat.legend") }), ...radios),
    h("div", { id: "location-lookup" }),
    next,
  );
  const update = (): void => {
    next.disabled = store.getState().threat === null;
  };
  update();
  return { element, update };
}