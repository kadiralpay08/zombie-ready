// Screen 1: survivors and pets (Requirement 1).
import { t } from "../../i18n/index.ts";
import {
  PET_TYPES,
  SURVIVOR_FLAGS,
  SURVIVOR_TYPES,
  addPet,
  addSurvivor,
  noFlags,
  removePet,
  removeSurvivor,
  setSurvivorFlag,
  updatePet,
  updateSurvivor,
} from "../../model/household.ts";
import type { Survivor, SurvivorFlags } from "../../model/household.ts";
import { checkName, checkPetType, checkSurvivorType } from "../../model/validation.ts";
import type { ScreenContext, Screen } from "../context.ts";
import { h, keepFocus } from "../dom.ts";
import { focusError } from "../focus.ts";
import { labelOf, petLabel, survivorTypeLabel } from "../format.ts";
import { announce } from "../live-region.ts";

function typeOptions(selected: string): HTMLOptionElement[] {
  return [
    h("option", { value: "", text: t("form.chooseType"), selected: selected === "" }),
    ...SURVIVOR_TYPES.map((type) => h("option", { value: type, text: survivorTypeLabel(type), selected: selected === type })),
  ];
}

function petOptions(selected: string, withPlaceholder: boolean): HTMLOptionElement[] {
  const options = PET_TYPES.map((type) => h("option", { value: type, text: t(`pet.type.${type}`), selected: selected === type }));
  return withPlaceholder ? [h("option", { value: "", text: t("form.chooseType"), selected: selected === "" }), ...options] : options;
}

function setError(input: HTMLElement, error: HTMLElement, message: string | null): void {
  error.textContent = message ?? "";
  error.hidden = message === null;
  if (message === null) input.removeAttribute("aria-invalid");
  else input.setAttribute("aria-invalid", "true");
}

export function householdScreen(ctx: ScreenContext): Screen {
  const { store } = ctx;
  let editingId: string | null = null;
  let confirmId: string | null = null;
  const status = h("p", { class: "hint", role: "status", id: "household-status" });

  // Add-survivor form.
  const nameInput = h("input", { id: "new-name", type: "text", autocomplete: "off", "aria-describedby": "new-name-error" });
  const nameError = h("p", { id: "new-name-error", class: "field-error", hidden: true });
  const typeSelect = h("select", { id: "new-type", "aria-describedby": "new-type-error" }, ...typeOptions(""));
  const typeError = h("p", { id: "new-type-error", class: "field-error", hidden: true });
  const flagBoxes = new Map<keyof SurvivorFlags, HTMLInputElement>();
  const flagRows = SURVIVOR_FLAGS.map((flag) => {
    const box = h("input", { type: "checkbox", id: `new-flag-${flag}` });
    flagBoxes.set(flag, box);
    return h("div", { class: "check" }, box, h("label", { for: box.id, text: t(`flag.${flag}`) }));
  });
  const refrigerated = flagBoxes.get("medicationNeedsRefrigeration")!;
  const medication = flagBoxes.get("takesMedication")!;
  refrigerated.addEventListener("change", () => {
    if (refrigerated.checked) medication.checked = true;
  });
  medication.addEventListener("change", () => {
    if (!medication.checked && refrigerated.checked) {
      medication.checked = true;
      status.textContent = t("error.flag.refrigerationRequiresMedication");
      announce(status.textContent);
    }
  });

  const survivorForm = h(
    "form",
    {
      novalidate: true,
      onsubmit: (event) => {
        event.preventDefault();
        const name = checkName(nameInput.value);
        const type = checkSurvivorType(typeSelect.value);
        setError(nameInput, nameError, name.error === null ? null : t(`error.${name.error}`));
        setError(typeSelect, typeError, type.error === null ? null : t(`error.${type.error}`, { field: t("form.survivorType") }));
        if (name.error !== null) return focusError(nameInput);
        if (type.value === null) return focusError(typeSelect);
        const flags: SurvivorFlags = { ...noFlags() };
        for (const [flag, box] of flagBoxes) flags[flag] = box.checked;
        const chosenType = type.value;
        store.update((s) => ({ ...s, household: addSurvivor(s.household, { type: chosenType, name: name.value, flags }) }));
        nameInput.value = "";
        typeSelect.value = "";
        for (const box of flagBoxes.values()) box.checked = false;
        status.textContent = "";
        nameInput.focus();
      },
    },
    h(
      "fieldset",
      {},
      h("legend", { text: t("form.addSurvivor") }),
      h("div", { class: "field" }, h("label", { for: "new-name", text: t("form.name") }), nameInput, nameError),
      h("div", { class: "field" }, h("label", { for: "new-type", text: t("form.survivorType") }), typeSelect, typeError),
      h("fieldset", {}, h("legend", { text: t("form.needs") }), ...flagRows),
      h("button", { type: "submit", class: "primary", text: t("form.add") }),
    ),
  );

  // Add-pet form.
  const petSelect = h("select", { id: "new-pet-type", "aria-describedby": "new-pet-error" }, ...petOptions("", true));
  const petError = h("p", { id: "new-pet-error", class: "field-error", hidden: true });
  const petForm = h(
    "form",
    {
      novalidate: true,
      onsubmit: (event) => {
        event.preventDefault();
        const type = checkPetType(petSelect.value);
        setError(petSelect, petError, type.error === null ? null : t(`error.${type.error}`, { field: t("form.petType") }));
        if (type.value === null) return focusError(petSelect);
        const chosen = type.value;
        store.update((s) => ({ ...s, household: addPet(s.household, chosen) }));
        petSelect.value = "";
        petSelect.focus();
      },
    },
    h(
      "fieldset",
      {},
      h("legend", { text: t("form.addPet") }),
      h("div", { class: "field" }, h("label", { for: "new-pet-type", text: t("form.petType") }), petSelect, petError),
      h("button", { type: "submit", class: "primary", text: t("form.add") }),
    ),
  );

  const survivorList = h("ul", { class: "roster", "aria-labelledby": "survivors-title" });
  const petList = h("ul", { class: "roster", "aria-labelledby": "pets-title" });

  function survivorRow(s: Survivor): HTMLLIElement {
    const household = store.getState().household;
    const label = labelOf(household, s);
    const heading = labelOf(household, s, true);
    if (editingId === s.id) {
      const nameId = `edit-name-${s.id}`;
      const typeId = `edit-type-${s.id}`;
      const name = h("input", { id: nameId, type: "text", value: s.name ?? "", "aria-describedby": `${nameId}-error` });
      const error = h("p", { id: `${nameId}-error`, class: "field-error", hidden: true });
      const type = h("select", { id: typeId }, ...typeOptions(s.type).slice(1));
      return h(
        "li",
        { "data-survivor": s.id },
        h("div", { class: "field" }, h("label", { for: nameId, text: t("form.name") }), name, error),
        h("div", { class: "field" }, h("label", { for: typeId, text: t("form.survivorType") }), type),
        h(
          "div",
          { class: "actions" },
          h("button", {
            type: "button",
            class: "primary",
            text: t("form.save"),
            onclick: () => {
              const checked = checkName(name.value);
              const chosen = checkSurvivorType(type.value);
              if (checked.error !== null) {
                setError(name, error, t(`error.${checked.error}`));
                return focusError(name);
              }
              editingId = null;
              const changes = chosen.value === null ? { name: checked.value } : { name: checked.value, type: chosen.value };
              store.update((st) => ({ ...st, household: updateSurvivor(st.household, s.id, changes) }));
              document.getElementById(`edit-${s.id}`)?.focus();
            },
          }),
          h("button", {
            type: "button",
            text: t("form.cancel"),
            onclick: () => {
              editingId = null;
              renderLists();
              document.getElementById(`edit-${s.id}`)?.focus();
            },
          }),
        ),
      );
    }
    const flags = SURVIVOR_FLAGS.map((flag) => {
      const id = `flag-${s.id}-${flag}`;
      const box = h("input", {
        type: "checkbox",
        id,
        checked: s.flags[flag],
        onchange: (event) => {
          const value = (event.currentTarget as HTMLInputElement).checked;
          const r = setSurvivorFlag(store.getState().household, s.id, flag, value);
          if (r.refused !== null) {
            (event.currentTarget as HTMLInputElement).checked = true;
            status.textContent = t(`error.flag.${r.refused}`);
            announce(status.textContent);
            return;
          }
          store.update((st) => ({ ...st, household: r.household }));
        },
      });
      return h("div", { class: "check" }, box, h("label", { for: id, text: t(`flag.${flag}`) }));
    });
    const confirming = confirmId === s.id;
    return h(
      "li",
      { "data-survivor": s.id },
      h("p", { class: "label", text: heading }),
      h("fieldset", {}, h("legend", { text: t("form.needs") }), ...flags),
      h(
        "div",
        { class: "actions" },
        h("button", {
          type: "button",
          id: `edit-${s.id}`,
          text: t("form.edit"),
          "aria-label": t("form.editSurvivor", { label }),
          onclick: () => {
            editingId = s.id;
            confirmId = null;
            renderLists();
            document.getElementById(`edit-name-${s.id}`)?.focus();
          },
        }),
        h("button", {
          type: "button",
          id: `remove-${s.id}`,
          text: confirming ? t("form.removeConfirm", { label }) : t("form.remove"),
          "aria-label": confirming ? t("form.removeConfirm", { label }) : t("form.removeSurvivor", { label }),
          onclick: () => {
            if (confirmId !== s.id) {
              confirmId = s.id;
              return keepFocus(renderLists);
            }
            confirmId = null;
            store.update((st) => ({ ...st, household: removeSurvivor(st.household, s.id) }));
            nameInput.focus();
          },
        }),
      ),
    );
  }

  function renderLists(): void {
    const household = store.getState().household;
    survivorList.replaceChildren(...household.survivors.map(survivorRow));
    if (household.survivors.length === 0) survivorList.append(h("li", { text: t("household.none") }));
    petList.replaceChildren(
      ...household.pets.map((pet) => {
        const label = petLabel(household, pet);
        const id = `pet-type-${pet.id}`;
        const confirming = confirmId === pet.id;
        return h(
          "li",
          { "data-pet": pet.id },
          h(
            "div",
            { class: "field" },
            h("label", { for: id, text: t("form.editPet", { label }) }),
            h(
              "select",
              {
                id,
                onchange: (event) => {
                  const type = checkPetType((event.currentTarget as HTMLSelectElement).value);
                  if (type.value === null) return;
                  const chosen = type.value;
                  store.update((st) => ({ ...st, household: updatePet(st.household, pet.id, chosen) }));
                },
              },
              ...petOptions(pet.type, false),
            ),
          ),
          h("button", {
            type: "button",
            id: `remove-${pet.id}`,
            text: confirming ? t("form.removeConfirm", { label }) : t("form.remove"),
            "aria-label": confirming ? t("form.removeConfirm", { label }) : t("form.removePet", { label }),
            onclick: () => {
              if (confirmId !== pet.id) {
                confirmId = pet.id;
                return keepFocus(renderLists);
              }
              confirmId = null;
              store.update((st) => ({ ...st, household: removePet(st.household, pet.id) }));
              petSelect.focus();
            },
          }),
        );
      }),
    );
    if (household.pets.length === 0) petList.append(h("li", { text: t("household.noPets") }));
  }

  const element = h(
    "section",
    { class: "screen", "aria-labelledby": "household-title" },
    h("h2", { id: "household-title", text: t("household.heading") }),
    h("p", { text: t("household.intro") }),
    h("h3", { id: "survivors-title", text: t("household.survivors") }),
    survivorList,
    survivorForm,
    h("h3", { id: "pets-title", text: t("household.pets") }),
    petList,
    petForm,
    status,
    h("button", { type: "button", class: "primary", text: t("nav.next", { screen: t("nav.threat") }), onclick: () => ctx.go("threat") }),
  );
  renderLists();
  return { element, update: () => keepFocus(renderLists) };
}