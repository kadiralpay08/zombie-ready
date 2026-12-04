// Creator_Cards and Trait_Cards of the Character_Creator. Plain DOM builders: the screen owns the state and
// passes in what to show and what to do. Pictures are decorative (`aria-hidden`); every name, look and state is text.
import type { SurvivorFlag } from "../../model/household.ts";
import { t } from "../../i18n/index.ts";
import { fromMarkup, h } from "../dom.ts";

const ICON_ATTRS = `viewBox="0 0 24 24" class="trait-card__icon" focusable="false" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;

/** One round-line icon per need. They sit in a decorative wrapper; the label beside them says the same in words. */
const TRAIT_ICONS: Readonly<Record<SurvivorFlag, string>> = {
  wearsGlassesOrContacts: `<svg ${ICON_ATTRS}><circle cx="7" cy="14" r="4"/><circle cx="17" cy="14" r="4"/><path d="M11 14 H13 M3 14 L5 7 M21 14 L19 7"/></svg>`,
  takesMedication: `<svg ${ICON_ATTRS}><rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-35 12 12.5)"/><path d="M10 7.5 L14 15.5" transform="rotate(-35 12 12.5)"/></svg>`,
  medicationNeedsRefrigeration: `<svg ${ICON_ATTRS}><path d="M12 3 V21 M4.5 7.5 L19.5 16.5 M19.5 7.5 L4.5 16.5"/><circle cx="12" cy="12" r="2"/></svg>`,
  usesPoweredMedicalDevice: `<svg ${ICON_ATTRS}><rect x="5" y="8" width="14" height="11" rx="3.5"/><path d="M9 8 V4 M15 8 V4 M12 11.5 L10.5 14.5 H13.5 L12 17.5"/></svg>`,
};

const CHECK = `<svg viewBox="0 0 16 16" class="trait-card__check" focusable="false" aria-hidden="true"><path d="M3 8.5 L6.5 12 L13 4.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CROSS = `<svg viewBox="0 0 16 16" class="trait-card__check" focusable="false" aria-hidden="true"><path d="M4.5 4.5 L11.5 11.5 M11.5 4.5 L4.5 11.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;

export interface TraitCardInit {
  readonly id: string;
  readonly flag: SurvivorFlag;
  readonly checked: boolean;
  readonly onchange: (event: Event) => void;
}

/** A Trait_Card: a real checkbox laid over the whole card, an icon, the plain label and "On" or "Off" with an icon. */
export function traitCard(init: TraitCardInit): HTMLDivElement {
  const box = h("input", { type: "checkbox", id: init.id, class: "trait-card__input", checked: init.checked, onchange: init.onchange });
  return h(
    "div",
    { class: "check trait-card" },
    box,
    fromMarkup(TRAIT_ICONS[init.flag]),
    h("label", { for: init.id, class: "trait-card__label", text: t(`flag.${init.flag}`) }),
    h(
      "span",
      { class: "trait-card__state", "aria-hidden": "true" },
      h("span", { class: "trait-card__on" }, fromMarkup(CHECK), t("creator.trait.on")),
      h("span", { class: "trait-card__off" }, fromMarkup(CROSS), t("creator.trait.off")),
    ),
  );
}

const DICE = `<svg viewBox="0 0 24 24" class="dice__icon" focusable="false" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="8.5" cy="8.5" r="1.1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.1" fill="currentColor"/></svg>`;

export interface CreatorCardInit {
  readonly kind: "survivor" | "pet";
  readonly id: string;
  /** The label shown on the name plate ("Adult 1", or the typed name). */
  readonly heading: string;
  /** The label inside accessible names ("adult 1"). */
  readonly label: string;
  /** The Survivor_Type or Pet type as words. */
  readonly typeText: string;
  /** Portrait markup (decorative). */
  readonly portrait: string;
  /** The describeLook sentence, shown next to the portrait. */
  readonly lookText: string;
  readonly open: boolean;
  /** True only for a card that was not there before: it walks in. */
  readonly entering: boolean;
  readonly controls: HTMLElement;
  /** The Trait_Cards, the edit form or the pet type select. */
  readonly body: readonly HTMLElement[];
  readonly actions: readonly HTMLElement[];
  readonly onToggle: () => void;
  readonly onRoll: () => void;
}

/** A Creator_Card: portrait, name plate, look text, look opener, dice, controls, body and actions. */
export function creatorCard(init: CreatorCardInit): HTMLLIElement {
  const panelId = `look-panel-${init.id}`;
  const opener = h("button", {
    type: "button",
    id: `customize-${init.id}`,
    class: "creator-card__opener",
    text: init.open ? t("creator.closeLook") : t("creator.customize"),
    "aria-label": init.open ? t("creator.closeLookFor", { label: init.label }) : t("creator.customizeFor", { label: init.label }),
    "aria-expanded": init.open ? "true" : "false",
    "aria-controls": panelId,
    onclick: init.onToggle,
  });
  const dice = h(
    "button",
    {
      type: "button",
      id: `roll-${init.id}`,
      class: "creator-card__dice",
      "aria-label": t("creator.rollFor", { label: init.label }),
      onclick: (event) => {
        const button = event.currentTarget as HTMLButtonElement;
        button.classList.remove("dice--rolling");
        // Restart the bounce: reading offsetWidth flushes style so the class can be added again.
        void button.offsetWidth;
        button.classList.add("dice--rolling");
        init.onRoll();
      },
    },
    fromMarkup(DICE),
    h("span", { text: t("creator.roll") }),
  );
  const panel = h("div", { class: "creator-card__panel", id: panelId, hidden: !init.open }, init.controls);
  return h(
    "li",
    { class: `creator-card creator-card--${init.kind}${init.open ? " creator-card--open" : ""}${init.entering ? " creator-card--enter" : ""}`, [`data-${init.kind}`]: init.id },
    h(
      "div",
      { class: "creator-card__head" },
      h("div", { class: "creator-card__portrait", "aria-hidden": "true" }, fromMarkup(init.portrait)),
      h(
        "div",
        { class: "creator-card__plate" },
        h("p", { class: "label", text: init.heading }),
        h("p", { class: "creator-card__type", text: init.typeText }),
        h("p", { class: "creator-card__look", id: `look-text-${init.id}`, text: init.lookText }),
      ),
    ),
    h("div", { class: "creator-card__look-actions" }, opener, dice),
    panel,
    ...init.body,
    h("div", { class: "actions" }, ...init.actions),
  );
}
