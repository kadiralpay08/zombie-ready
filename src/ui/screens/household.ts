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
import { sharedHouseView } from "../components/house-view.ts";
import { petLookControls, survivorLookControls } from "../components/look-controls.ts";
import { petPortrait, survivorPortrait } from "../components/look-portrait.ts";
import type { ScreenContext, Screen } from "../context.ts";
import { fromMarkup, h, keepFocus } from "../dom.ts";
import { focusError } from "../focus.ts";
import { labelOf, petLabel, survivorTypeLabel } from "../format.ts";
import { announce } from "../live-region.ts";
import { THREAT_IDS } from "../../model/threat.ts";
import { buildSceneState, isPetType } from "../../sim/scene.ts";
import type { SceneHousehold } from "../../sim/scene.ts";
import { wickSvg } from "../svg/art.ts";
import { hudInsetFor } from "../../sim/creator-stage.ts";
import type { HudInset } from "../../sim/creator-stage.ts";
import type { CreatorStage, StageMember } from "../three/player/creator-stage.ts";
import type { WalkHost } from "../three/player/walk-host.ts";

/** The exit of a Creator_Card lasts this long (600 ms or less; instant under reduced motion). */
const EXIT_MS = 250;

/** The family cheers this long before the hunt opens. */
const READY_POSE_MS = 800;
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
  const view = sharedHouseView(store.getState().settings.graphics);
  /** The member whose look the HUD panel shows (game mode): the one the player tapped or chose in the member row. */
  let selectedId: string | null = null;
  let stage: CreatorStage | null = null;
  let stageHost: WalkHost | null = null;
  let stageLoading = false;
  let stageRetry: ReturnType<typeof setTimeout> | null = null;
  let stageTries = 0;
  let leftScreen = false;

  /** A member who just joined becomes the selected one, so their look controls are what the player sees next. */
  function selectNew(id: string): void {
    if (id === "") return;
    selectedId = id;
    keepFocus(renderLists);
  }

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
        const joined = store.getState().household.survivors.at(-1)?.id ?? "";
        announceJoined(joined);
        selectNew(joined);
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
        const joined = store.getState().household.pets.at(-1)?.id ?? "";
        announceJoined(joined);
        selectNew(joined);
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
      if (selectedId === id) selectedId = null;
      finish();
      announce(t("creator.left", { label }));
      focusAfter.focus();
    };
    // In the 3D world the member walks off to the gate first; the stage runs `done` when they are gone.
    if (stage !== null) return stage.walkOff(id, done);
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
      open: openLooks.has(s.id) || selectedId === s.id,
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
        stage?.spin(s.id);
        sparkle(s.id);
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
      open: openLooks.has(pet.id) || selectedId === pet.id,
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
        stage?.spin(pet.id);
        sparkle(pet.id);
        announce(describeLook(heading, look, t));
      },
    });
  }

  // ---- game mode: the 3D scene, the member row, Wick's bubble --------------------------------------------
  const memberRow = h("ul", { class: "member-row", "aria-label": t("creator.hud.members") });
  const addSurvivorButton = h("button", {
    type: "button",
    id: "hud-add-survivor",
    class: "member-row__add",
    text: t("creator.hud.addSurvivor"),
    onclick: () => nameInput.focus(),
  });
  const addPetButton = h("button", {
    type: "button",
    id: "hud-add-pet",
    class: "member-row__add",
    text: t("creator.hud.addPet"),
    onclick: () => petSelect.focus(),
  });
  /** On phones the sheet can fold down to one button, so the player can see the figures. */
  const sheetToggle = h("button", {
    type: "button",
    id: "creator-sheet-toggle",
    class: "creator__sheet-toggle",
    "aria-expanded": "true",
    "aria-controls": "creator-panel-body",
    text: t("creator.hud.sheetHide"),
    onclick: () => {
      const collapsed = panelBox.classList.toggle("creator__panel--collapsed");
      sheetToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
      sheetToggle.textContent = t(collapsed ? "creator.hud.sheetShow" : "creator.hud.sheetHide");
      stage?.refit();
    },
  });
  const wickBubble = h("p", { class: "creator-wick__bubble", id: "creator-wick-line" });
  const wickHud = h(
    "div",
    { class: "creator-wick", "data-testid": "creator-wick" },
    h("div", { class: "creator-wick__art", "aria-hidden": "true" }, fromMarkup(wickSvg("neutral"))),
    wickBubble,
  );
  const sceneBox = h("div", { class: "game-scene creator__scene" }, view.scenePanel, scene.element);

  function members(): StageMember[] {
    const household = store.getState().household;
    return [
      ...household.survivors.map((s) => ({ id: s.id, kind: "survivor" as const })),
      ...household.pets.map((p) => ({ id: p.id, kind: "pet" as const })),
    ];
  }

  function select(id: string): void {
    if (selectedId === id) return;
    selectedId = id;
    keepFocus(renderLists);
    root.querySelector<HTMLElement>(".creator__panel")?.scrollTo({ top: 0 });
    const household = store.getState().household;
    const survivor = household.survivors.find((s) => s.id === id);
    const pet = household.pets.find((p) => p.id === id);
    const label = survivor !== undefined ? labelOf(household, survivor) : pet !== undefined ? petLabel(household, pet) : "";
    if (label !== "") announce(t("creator.selected", { label }));
    placeTags();
  }

  /** Push the household into the shared 3D house: one figure per member, standing on the lawn. */
  function pushScene(reaction?: "cheer"): void {
    const s = store.getState();
    const level = view.quality.level;
    const base = buildSceneState({
      renderer: view.activeRenderer(),
      household: s.household as SceneHousehold,
      inventory: s.inventory,
      threat: s.threat ?? THREAT_IDS[0],
      roomMap: ctx.catalogs.roomMap,
      card: null,
      dawnCelebration: false,
      hour: 0,
      presentedEventIds: [],
      fallHour: null,
      reduced: reducedMotion(),
      aspect: typeof window === "undefined" ? 1.6 : window.innerWidth / Math.max(1, window.innerHeight),
      quality: level === "simple" ? "high" : level,
      cameraMoving: false,
      contextLost: false,
    });
    view.setScene({ ...base, weather: [], avatars: reaction === undefined ? base.avatars : base.avatars.map((a) => ({ ...a, reaction })) });
    stage?.setMembers(
      base.avatars.map((a) => ({ id: a.memberId, kind: isPetType(a.type) ? ("pet" as const) : ("survivor" as const) })),
      selectedId,
    );
  }

  /** The 3D stage runs while House_3D draws; until then (and under Simple) the SVG backdrop stands in. */
  function showBackdrop(): void {
    const threeLive = view.activeRenderer() === "3d" && view.walkHost() !== null;
    sceneBox.classList.toggle("creator__scene--backdrop", !threeLive);
    scene.element.hidden = threeLive;
    root.dataset.creatorRenderer = threeLive ? "3d" : "simple";
  }

  /** What the HUD covers now, from the page: the side panel on desktop, the sheet and member row on phones, the top bar. */
  function measureInset(): HudInset {
    const w = window.innerWidth;
    const fallback = hudInsetFor(w);
    // The shell already shrinks the Scene_Panel above a bottom sheet and left of a docked panel, so measure against its real box.
    const box = view.scenePanel.getBoundingClientRect();
    const panel = root.querySelector<HTMLElement>(".creator__panel")?.getBoundingClientRect();
    const bar = root.querySelector<HTMLElement>(".creator__bar")?.getBoundingClientRect();
    const barSpace = Number.parseFloat(document.documentElement.style.getPropertyValue("--hud-bar-space"));
    if (box.width === 0 || box.height === 0) return { ...fallback, top: Number.isFinite(barSpace) ? Math.min(0.4, barSpace / Math.max(1, window.innerHeight)) : 0 };
    const top = Number.isFinite(barSpace) ? Math.min(0.4, Math.max(0, (barSpace - box.top) / box.height)) : 0;
    if (panel === undefined || bar === undefined || panel.width === 0) return { ...fallback, top };
    const bottomEdge = Math.min(bar.top, w < 900 ? panel.top : bar.top);
    return {
      side: w < 900 ? 0 : Math.min(0.5, Math.max(0, (box.right - panel.left) / box.width)),
      bottom: Math.min(0.7, Math.max(0, (box.bottom - bottomEdge) / box.height)),
      top,
    };
  }

  /** Name tags float over each figure's head (decorative: the member row is the accessible list). */
  const tagLayer = h("div", { class: "creator__tags", "aria-hidden": "true" });
  let heads: readonly { id: string; x: number; y: number }[] = [];
  function tagLabel(id: string): string {
    const household = store.getState().household;
    const survivor = household.survivors.find((m) => m.id === id);
    if (survivor !== undefined) return labelOf(household, survivor, true);
    const pet = household.pets.find((m) => m.id === id);
    if (pet === undefined) return "";
    const label = petLabel(household, pet);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  function placeTags(next?: readonly { id: string; x: number; y: number }[]): void {
    if (next !== undefined) heads = next;
    const box = tagLayer.getBoundingClientRect();
    tagLayer.replaceChildren(
      ...heads.map((p) =>
        h("span", {
          class: `creator__tag${p.id === selectedId ? " creator__tag--selected" : ""}`,
          text: tagLabel(p.id),
          style: `left:${p.x - box.left}px;top:${p.y - box.top}px`,
        }),
      ),
    );
  }

  /** A small ring of sparkles over a member's head, once (the dice flourish); none under reduced motion. */
  function sparkle(id: string): void {
    const p = heads.find((m) => m.id === id);
    if (p === undefined || reducedMotion()) return;
    const box = tagLayer.getBoundingClientRect();
    const burst = h("span", { class: "creator__sparkle", style: `left:${p.x - box.left}px;top:${p.y - box.top}px` }, ...[0, 1, 2, 3, 4].map((i) => h("i", { style: `--i:${i}` })));
    tagLayer.append(burst);
    setTimeout(() => burst.remove(), 600);
  }

  /** A small dust puff at a figure's feet when it pops in or poofs away, once; none under reduced motion. */
  function dust(at: { x: number; y: number }): void {
    if (reducedMotion()) return;
    const box = tagLayer.getBoundingClientRect();
    const cloud = h("span", { class: "creator__dust", style: `left:${at.x - box.left}px;top:${at.y - box.top}px` }, ...[0, 1, 2, 3, 4, 5].map((i) => h("i", { style: `--i:${i}` })));
    tagLayer.append(cloud);
    setTimeout(() => cloud.remove(), 600);
  }

  /** Next: the family turns to the camera and cheers for about 0.8 s, then the hunt opens. */
  let leaving = false;
  function goNext(): void {
    if (leaving) return;
    if (stage === null || reducedMotion() || navigator.webdriver) return ctx.go("hunt");
    leaving = true;
    pushScene("cheer");
    setTimeout(() => ctx.go("hunt"), READY_POSE_MS);
  }

  function disposeStage(): void {
    stage?.dispose();
    stage = null;
    stageHost = null;
    root.dataset.creatorStage = "off";
  }

  /** Start the Creator_Stage once the 3D house is ready; stop it when the renderer swaps the house or goes away. */
  function syncStage(): void {
    showBackdrop();
    const host = view.walkHost();
    if (stage !== null && host !== stageHost) disposeStage();
    if (!leftScreen && stageRetry === null && stageTries < 200) {
      stageTries += 1;
      stageRetry = setTimeout(() => {
        stageRetry = null;
        syncStage();
      }, 300);
    }
    if (leftScreen || stage !== null || host === null || host.cameraClaimed || stageLoading || host.creatorCrew === undefined) return;
    stageLoading = true;
    // Dynamic import: three.js stays in the Three_Chunk, out of the main bundle.
    void import("../three/player/creator-stage.ts").then(({ createCreatorStage }) => {
      stageLoading = false;
      const current = view.walkHost();
      if (leftScreen || stage !== null || current === null || current !== host || host.cameraClaimed) return;
      stage = createCreatorStage(current, { onSelect: (id) => select(id), insets: measureInset, onPositions: placeTags, onPuff: dust });
      stageHost = stage === null ? null : current;
      if (stage !== null) {
        root.dataset.creatorStage = "on";
        pushScene();
      }
    });
  }

  function renderMemberRow(): void {
    const household = store.getState().household;
    const chip = (id: string, label: string, art: string, kind: "survivor" | "pet"): HTMLLIElement =>
      h(
        "li",
        { class: `member-row__item member-row__item--${kind}`, "data-lineup": id },
        h(
          "button",
          { type: "button", class: "member-chip", "data-member": id, "aria-pressed": selectedId === id ? "true" : "false", onclick: () => select(id) },
          h("span", { class: "member-chip__art", "aria-hidden": "true" }, fromMarkup(art)),
          h("span", { class: "member-chip__name", text: label }),
        ),
      );
    memberRow.replaceChildren(
      ...household.survivors.map((s) => chip(s.id, labelOf(household, s, true), survivorPortrait(s.type, s.look), "survivor")),
      ...household.pets.map((p) => {
        const label = petLabel(household, p);
        return chip(p.id, label.charAt(0).toUpperCase() + label.slice(1), petPortrait(p.type, p.look), "pet");
      }),
    );
  }

  function renderLists(): void {
    const household = store.getState().household;
    const all = [...household.survivors.map((s) => s.id), ...household.pets.map((p) => p.id)];
    if (selectedId === null || !all.includes(selectedId)) selectedId = all[0] ?? null;
    survivorList.replaceChildren(...household.survivors.map(survivorRow));
    if (household.survivors.length === 0) survivorList.append(h("li", { text: t("household.none") }));
    petList.replaceChildren(...household.pets.map(petRow));
    if (household.pets.length === 0) petList.append(h("li", { text: t("household.noPets") }));
    for (const s of household.survivors) drawn.add(s.id);
    for (const p of household.pets) drawn.add(p.id);
    firstDraw = false;
    // Only the selected member's card shows in the HUD panel; the others stay in the page, hidden, with their ids.
    for (const li of [...survivorList.children, ...petList.children]) {
      const id = li.getAttribute("data-survivor") ?? li.getAttribute("data-pet");
      if (id !== null) (li as HTMLElement).hidden = id !== selectedId;
    }
    survivorsHeading.hidden = household.survivors.length > 0 && !household.survivors.some((s) => s.id === selectedId);
    survivorList.hidden = survivorsHeading.hidden;
    petsHeading.hidden = household.pets.length === 0 || !household.pets.some((p) => p.id === selectedId);
    petList.hidden = petsHeading.hidden;
    scene.update(household, wickLine);
    wickBubble.textContent = t(wickLine);
    renderMemberRow();
    placeTags();
    pushScene();
  }

  const survivorsHeading = h("h3", { id: "survivors-title", text: t("household.survivors") });
  const petsHeading = h("h3", { id: "pets-title", text: t("household.pets") });
  const panelBox = h(
    "div",
    { class: "creator__panel hud-panel", "data-testid": "creator-panel" },
    sheetToggle,
    h(
      "div",
      { class: "creator__panel-body", id: "creator-panel-body" },
      h("h2", { id: "household-title", text: t("household.heading") }),
      h("p", { class: "creator__intro", text: t("household.intro") }),
      survivorsHeading,
      survivorList,
      petsHeading,
      petList,
      h("h3", { class: "creator__add-title", text: t("creator.hud.addTitle") }),
      survivorForm,
      petForm,
      status,
      h("button", { type: "button", class: "primary creator__next", text: t("nav.next", { screen: t("nav.hunt") }), onclick: goNext }),
    ),
  );
  const root = h(
    "section",
    { class: "screen creator creator--game", "aria-labelledby": "household-title" },
    sceneBox,
    tagLayer,
    wickHud,
    panelBox,

    h("div", { class: "creator__bar" }, memberRow, h("div", { class: "member-row__adds" }, addSurvivorButton, addPetButton)),
    view.mirror,
  );

  // The screen leaves the page when its root is removed: give the camera and the figures back.
  let seenConnected = false;
  const leaveWatch = new MutationObserver(() => {
    if (root.isConnected) seenConnected = true;
    else if (seenConnected) {
      leftScreen = true;
      leaveWatch.disconnect();
      if (stageRetry !== null) clearTimeout(stageRetry);
      stageRetry = null;
      disposeStage();
    }
  });
  leaveWatch.observe(document.body, { childList: true, subtree: true });
  const stopChange = view.onChange(() => syncStage());
  void view.requestThree().then(syncStage);
  renderLists();
  syncStage();
  void stopChange;
  return { element: root, update: () => keepFocus(renderLists) };
}
