// Screen 1: the Character_Creator (showtime Requirement 8, 33). Survivors and pets stand in front of the
// haunted house as Creator_Cards, each with a look opener, a dice button and Trait_Cards for its needs.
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
  updatePetLook,
  updateSurvivor,
} from "../../model/household.ts";
import type { Pet, Survivor, SurvivorFlags } from "../../model/household.ts";
import { describeLook, rollPetLook, rollSurvivorLook } from "../../model/look.ts";
import type { PetLook, SurvivorLook } from "../../model/look.ts";
import { checkName, checkPetType, checkSurvivorType } from "../../model/validation.ts";
import { creatorCard, traitCard } from "../components/creator-card.ts";
import { creatorScene } from "../components/creator-scene.ts";
import { petLookControls, survivorLookControls } from "../components/look-controls.ts";
import { petPortrait, survivorPortrait } from "../components/look-portrait.ts";
import type { ScreenContext, Screen } from "../context.ts";
import { h, keepFocus } from "../dom.ts";
import { focusError } from "../focus.ts";
import { labelOf, petLabel, survivorTypeLabel } from "../format.ts";
import { announce } from "../live-region.ts";

/** The exit of a Creator_Card lasts this long (600 ms or less; instant under reduced motion). */
const EXIT_MS = 250;

const reducedMotion = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  /** Members whose look panel is open, how often each rolled the dice, and the members already drawn once. */
  const openLooks = new Set<string>();
  const rolls = new Map<string, number>();
  const drawn = new Set<string>();
  let firstDraw = true;
  let wickLine = "creator.wick.welcome";
  const scene = creatorScene();
  const status = h("p", { class: "hint", role: "status", id: "household-status" });

  function announceJoined(id: string): void {
    const household = store.getState().household;
    const survivor = household.survivors.find((s) => s.id === id);
    const pet = household.pets.find((p) => p.id === id);
    const label = survivor !== undefined ? labelOf(household, survivor) : pet !== undefined ? petLabel(household, pet) : "";
    if (label !== "") announce(t("creator.joined", { label }));
  }

  // Add-survivor form.
  const nameInput = h("input", { id: "new-name", type: "text", autocomplete: "off", "aria-describedby": "new-name-error" });
  const nameError = h("p", { id: "new-name-error", class: "field-error", hidden: true });
  const typeSelect = h("select", { id: "new-type", "aria-describedby": "new-type-error" }, ...typeOptions(""));
  const typeError = h("p", { id: "new-type-error", class: "field-error", hidden: true });
  const flagBoxes = new Map<keyof SurvivorFlags, HTMLInputElement>();
  const flagRows = SURVIVOR_FLAGS.map((flag) => {
    const card = traitCard({ id: `new-flag-${flag}`, flag, checked: false, onchange: () => undefined });
    flagBoxes.set(flag, card.querySelector("input")!);
    return card;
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
      class: "creator-form",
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
        wickLine = "creator.wick.added";
        store.update((s) => ({ ...s, household: addSurvivor(s.household, { type: chosenType, name: name.value, flags }) }));
        announceJoined(store.getState().household.survivors.at(-1)?.id ?? "");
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
      h("fieldset", { class: "trait-set" }, h("legend", { text: t("form.needs") }), h("div", { class: "trait-grid" }, ...flagRows)),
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
      class: "creator-form",
      onsubmit: (event) => {
        event.preventDefault();
        const type = checkPetType(petSelect.value);
        setError(petSelect, petError, type.error === null ? null : t(`error.${type.error}`, { field: t("form.petType") }));
        if (type.value === null) return focusError(petSelect);
        const chosen = type.value;
        wickLine = "creator.wick.pet";
        store.update((s) => ({ ...s, household: addPet(s.household, chosen) }));
        announceJoined(store.getState().household.pets.at(-1)?.id ?? "");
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

  /** Toggle a look panel, keeping focus on its opener. */
  function toggleLook(id: string): void {
    if (openLooks.has(id)) openLooks.delete(id);
    else openLooks.add(id);
    keepFocus(renderLists);
  }

  /** Remove a member after a short exit, or at once under reduced motion. */
  function leave(id: string, label: string, finish: () => void, focusAfter: HTMLElement): void {
    const card = document.querySelector<HTMLElement>(`[data-survivor="${id}"], [data-pet="${id}"]`);
    const done = (): void => {
      openLooks.delete(id);
      rolls.delete(id);
      wickLine = "creator.wick.removed";
      finish();
      announce(t("creator.left", { label }));
      focusAfter.focus();
    };
    if (card === null || reducedMotion()) return done();
    card.classList.add("creator-card--exit");
    setTimeout(done, EXIT_MS);
  }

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
        { class: "creator-card creator-card--edit", "data-survivor": s.id },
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
    const traits = SURVIVOR_FLAGS.map((flag) =>
      traitCard({
        id: `flag-${s.id}-${flag}`,
        flag,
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
      }),
    );
    const confirming = confirmId === s.id;
    const setLook = (look: SurvivorLook): void => {
      store.update((st) => ({ ...st, household: updateSurvivor(st.household, s.id, { look }) }));
    };
    return creatorCard({
      kind: "survivor",
      id: s.id,
      heading,
      label,
      typeText: survivorTypeLabel(s.type),
      portrait: survivorPortrait(s.type, s.look),
      lookText: describeLook(heading, s.look, t),
      open: openLooks.has(s.id),
      entering: !firstDraw && !drawn.has(s.id),
      controls: survivorLookControls({
        id: s.id,
        type: s.type,
        look: s.look,
        onChange: (field, value) => {
          wickLine = "creator.wick.look";
          setLook({ ...s.look, [field]: value } as SurvivorLook);
        },
      }),
      body: [h("fieldset", { class: "trait-set" }, h("legend", { text: t("form.needs") }), h("div", { class: "trait-grid" }, ...traits))],
      actions: [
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
            leave(s.id, label, () => store.update((st) => ({ ...st, household: removeSurvivor(st.household, s.id) })), nameInput);
          },
        }),
      ],
      onToggle: () => toggleLook(s.id),
      onRoll: () => {
        const roll = (rolls.get(s.id) ?? 0) + 1;
        rolls.set(s.id, roll);
        const look = rollSurvivorLook(ctx.seed ?? 0, s.id, s.type, roll);
        wickLine = "creator.wick.roll";
        setLook(look);
        announce(describeLook(heading, look, t));
      },
    });
  }

  function petRow(pet: Pet): HTMLLIElement {
    const household = store.getState().household;
    const label = petLabel(household, pet);
    const heading = label.charAt(0).toUpperCase() + label.slice(1);
    const id = `pet-type-${pet.id}`;
    const confirming = confirmId === pet.id;
    const setLook = (look: PetLook): void => {
      store.update((st) => ({ ...st, household: updatePetLook(st.household, pet.id, look) }));
    };
    return creatorCard({
      kind: "pet",
      id: pet.id,
      heading,
      label,
      typeText: t(`pet.type.${pet.type}`),
      portrait: petPortrait(pet.type, pet.look),
      lookText: describeLook(heading, pet.look, t),
      open: openLooks.has(pet.id),
      entering: !firstDraw && !drawn.has(pet.id),
      controls: petLookControls({
        id: pet.id,
        type: pet.type,
        look: pet.look,
        onChange: (field, value) => {
          wickLine = "creator.wick.look";
          setLook({ ...pet.look, [field]: value } as PetLook);
        },
      }),
      body: [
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
      ],
      actions: [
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
            leave(pet.id, label, () => store.update((st) => ({ ...st, household: removePet(st.household, pet.id) })), petSelect);
          },
        }),
      ],
      onToggle: () => toggleLook(pet.id),
      onRoll: () => {
        const roll = (rolls.get(pet.id) ?? 0) + 1;
        rolls.set(pet.id, roll);
        const look = rollPetLook(ctx.seed ?? 0, pet.id, pet.type, roll);
        wickLine = "creator.wick.roll";
        setLook(look);
        announce(describeLook(heading, look, t));
      },
    });
  }

  function renderLists(): void {
    const household = store.getState().household;
    survivorList.replaceChildren(...household.survivors.map(survivorRow));
    if (household.survivors.length === 0) survivorList.append(h("li", { text: t("household.none") }));
    petList.replaceChildren(...household.pets.map(petRow));
    if (household.pets.length === 0) petList.append(h("li", { text: t("household.noPets") }));
    for (const s of household.survivors) drawn.add(s.id);
    for (const p of household.pets) drawn.add(p.id);
    firstDraw = false;
    scene.update(household, wickLine);
  }

  const element = h(
    "section",
    { class: "screen creator", "aria-labelledby": "household-title" },
    h("h2", { id: "household-title", text: t("household.heading") }),
    scene.element,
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
