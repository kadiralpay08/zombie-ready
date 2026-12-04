// Dev-only character lineup at /?playground=characters (third-person spec, Review_Pass of the
// characters). It shows the Survivor_Types, the hair styles, the accessories and mobility aids, the
// pets with their coat patterns, and Wick, on a small rounded stage, with reaction buttons and a
// walk-in-place toggle. Query options for screenshots: set=family|hair|aids|pets, reaction=<id>,
// walk=1, t=<ms> (freeze the clock at that time). Loaded only by dynamic import() in development.
import { Color, DirectionalLight, Group, HemisphereLight, PerspectiveCamera, PointLight, Scene } from "three";
import { t } from "../../../i18n/index.ts";
import type { PetType, SurvivorType } from "../../../model/household.ts";
import { COAT_PATTERNS, HAIR_COLORS, HAIR_STYLES, OUTFIT_COLORS, SKIN_TONES } from "../../../model/look.ts";
import type { Accessory, CoatColor, MobilityAid, PetLook, SurvivorLook } from "../../../model/look.ts";
import { REACTION_IDS } from "../../../sim/animation.ts";
import type { ReactionId } from "../../../sim/animation.ts";
import { h } from "../../dom.ts";
import type { PlaygroundShell } from "../../playground-entry.ts";
import { MaterialCache } from "../materials.ts";
import { PartSet, cylinder } from "../primitives.ts";
import type { Kit } from "../primitives.ts";
import { createRenderer } from "../renderer.ts";
import { createPalette, cssTokenSource } from "../tokens.ts";
import { FigureAnimator } from "./animator.ts";
import { COSTUMES, PET_COSTUMES } from "./costumes.ts";
import type { CostumeId, PetCostumeId } from "./costumes.ts";
import { buildGhost } from "./ghost.ts";
import { buildPet } from "./pet.ts";
import { buildCharacter } from "./survivor.ts";

type SetId = "family" | "hair" | "aids" | "pets" | "costumes" | "pet-costumes";
const SETS: readonly SetId[] = ["family", "hair", "aids", "pets", "costumes", "pet-costumes"];

interface Slot {
  readonly make: (kit: Kit, name: string) => FigureAnimator;
}

const look = (i: number, over: Partial<SurvivorLook> = {}): SurvivorLook => ({
  skinTone: SKIN_TONES[(i * 3) % SKIN_TONES.length] ?? "skin-1",
  hairStyle: HAIR_STYLES[i % HAIR_STYLES.length] ?? "curly",
  hairColor: HAIR_COLORS[(i * 2) % HAIR_COLORS.length] ?? "black",
  outfitColor: OUTFIT_COLORS[i % OUTFIT_COLORS.length] ?? "outfit-1",
  accessory: "none",
  mobilityAid: "none",
  ...over,
});
const person = (l: SurvivorLook, type: SurvivorType = "adult", costume?: CostumeId): Slot => ({ make: (kit, name) => new FigureAnimator({ kind: "survivor", figure: buildCharacter(l, kit, { name, type, costume }) }, name.length * 977 + (costume?.length ?? 0)) });
const pet = (type: PetType, p: PetLook, costume?: PetCostumeId): Slot => ({ make: (kit, name) => new FigureAnimator({ kind: "pet", figure: buildPet(type, p, kit, name, costume) }, name.length * 131) });
const ghost: Slot = { make: (kit, name) => new FigureAnimator({ kind: "ghost", figure: buildGhost(kit, name) }, 5) };

function slots(set: SetId, row: number): readonly Slot[] {
  switch (set) {
    case "family":
      return [
        person(look(0, { hairStyle: "short-crop", skinTone: "skin-2" }), "adult"),
        person(look(1, { hairStyle: "coily", skinTone: "skin-7", accessory: "headphones" }), "teen"),
        person(look(2, { hairStyle: "ponytail", skinTone: "skin-4", accessory: "bow" }), "child"),
        person(look(3, { hairStyle: "curly", skinTone: "skin-5", hairColor: "auburn" }), "infant"),
        person(look(4, { hairStyle: "bun", skinTone: "skin-3", hairColor: "gray", accessory: "glasses", mobilityAid: "cane" }), "olderAdult"),
        person(look(5, { hairStyle: "curly", skinTone: "skin-6", hairColor: "black", outfitColor: "outfit-3", accessory: "glasses", mobilityAid: "wheelchair" }), "adult"),
        pet("dog", { coatColor: "brown", coatPattern: "patches", collarColor: "collar-1" }),
        pet("cat", { coatColor: "orange", coatPattern: "stripes", collarColor: "collar-2" }),
        pet("other", { coatColor: "cream", coatPattern: "spots", collarColor: "collar-5" }),
        ghost,
      ];
    case "hair":
      return HAIR_STYLES.map((hairStyle, i) => person(look(i, { hairStyle })));
    case "aids": {
      const acc: readonly Accessory[] = ["none", "glasses", "hat", "headphones", "bow"];
      const aids: readonly [MobilityAid, SurvivorType, number][] = [["cane", "adult", 1], ["cane", "olderAdult", 7], ["wheelchair", "adult", 2], ["wheelchair", "child", 5], ["wheelchair", "olderAdult", 0]];
      return [...acc.map((accessory, i) => person(look(i + 3, { accessory }))), ...aids.map(([mobilityAid, type, i]) => person(look(i, { mobilityAid }), type))];
    }
    case "costumes": {
      // Three rows of every Costume: adults with different hair and skin, then the other Survivor_Types,
      // then accessories and both mobility aids (the cane and the wheelchair).
      const types: readonly SurvivorType[] = ["child", "teen", "olderAdult", "infant", "adult"];
      const accessories: readonly Accessory[] = ["glasses", "hat", "headphones", "bow", "none"];
      const rows: readonly (readonly Slot[])[] = [
        COSTUMES.map((c, i) => person(look(i, { hairStyle: HAIR_STYLES[(i * 3 + 1) % HAIR_STYLES.length] ?? "curly", skinTone: SKIN_TONES[(i * 2 + 1) % SKIN_TONES.length] }), "adult", c)),
        COSTUMES.map((c, i) => person(look(i + 2, { hairStyle: HAIR_STYLES[(i * 5 + 2) % HAIR_STYLES.length] ?? "curly", skinTone: SKIN_TONES[(i * 3 + 4) % SKIN_TONES.length], accessory: accessories[i % accessories.length] }), types[i % types.length], c)),
        COSTUMES.map((c, i) => person(look(i + 4, { hairStyle: HAIR_STYLES[(i + 5) % HAIR_STYLES.length] ?? "curly", skinTone: SKIN_TONES[(i * 5 + 2) % SKIN_TONES.length], accessory: i % 3 === 0 ? "glasses" : "none", mobilityAid: i % 2 === 0 ? "wheelchair" : "cane" }), i % 4 === 3 ? "olderAdult" : "adult", c)),
      ];
      // Five figures at a time (query `row=0..5`, or the next-costumes button), so they stay big enough to judge.
      const pages = rows.flatMap((r) => [r.slice(0, 5), r.slice(5)]);
      return pages[row % pages.length] ?? [];
    }
    case "pet-costumes": {
      // Every Pet_Costume on each pet type, with a different coat each.
      const coats: readonly CoatColor[] = ["brown", "orange", "cream", "gray", "black", "white"];
      return (["dog", "cat", "other"] as const).flatMap((type, j) =>
        PET_COSTUMES.map((c, i) => pet(type, { coatColor: coats[(i * 2 + j) % coats.length] ?? "brown", coatPattern: COAT_PATTERNS[(i + j * 2) % COAT_PATTERNS.length] ?? "solid", collarColor: `collar-${((i + j) % 6) + 1}` as PetLook["collarColor"] }, c)),
      );
    }
    case "pets": {
      const coats: readonly CoatColor[] = ["brown", "black", "cream", "gray", "orange", "white"];
      return (["dog", "cat", "other"] as const).flatMap((type, j) => COAT_PATTERNS.map((coatPattern, i) => pet(type, { coatColor: coats[(i + j) % coats.length] ?? "brown", coatPattern, collarColor: `collar-${(i % 6) + 1}` as PetLook["collarColor"] })));
    }
  }
}

export function mountLineup(shell: PlaygroundShell): void {
  const palette = createPalette(cssTokenSource());
  const kit: Kit = { palette, materials: new MaterialCache(palette) };
  const handle = createRenderer(shell.scenePanel);
  const { renderer } = handle;
  const scene = new Scene();
  scene.background = new Color().copy(palette.color("scene-sky-night"));
  scene.add(new HemisphereLight(palette.color("scene-hemi-sky").clone(), palette.color("scene-hemi-ground").clone(), 1.4));
  const moon = new DirectionalLight(palette.color("scene-moonlight").clone(), 1.6);
  moon.position.set(4, 8, 7);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  const cam = moon.shadow.camera;
  cam.left = -9;
  cam.right = 9;
  cam.top = 6;
  cam.bottom = -6;
  scene.add(moon, moon.target);
  const warm = new PointLight(palette.color("candle-amber").clone(), 6, 10, 2);
  warm.position.set(-3, 2.5, 3);
  scene.add(warm);
  const floor = new PartSet().add(cylinder(9.5, 9.5, 0.3, 40), "room-living-room-floor", { at: [0, -0.15, 0], scale: [1, 1, 0.42] });
  scene.add(floor.build(kit, "stage", { receiveShadow: true }));
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);

  let set: SetId = SETS.includes(shell.params.get("set") as SetId) ? (shell.params.get("set") as SetId) : "family";
  let figures: FigureAnimator[] = [];
  const cast = new Group();
  cast.rotation.y = ((Number(shell.params.get("yaw") ?? 0) || 0) * Math.PI) / 180;
  scene.add(cast);
  let row = Number(shell.params.get("row") ?? 0) || 0;
  let walking = shell.params.get("walk") === "1";
  const frozen = shell.params.has("t") ? Number(shell.params.get("t")) : null;
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf: number | null = null;
  const clock = (): number => frozen ?? performance.now();

  function layout(): void {
    cast.clear();
    figures = slots(set, row).map((s, i) => s.make(kit, `${set}-${i}`));
    const perRow = set === "pets" ? 6 : set === "costumes" ? 5 : set === "pet-costumes" ? 4 : figures.length;
    const rows = Math.ceil(figures.length / perRow);
    const gap = set === "pets" ? 1.1 : set === "costumes" ? 1.45 : 1.25;
    figures.forEach((f, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const g = f.target.figure.group;
      const holder = new Group();
      holder.position.set((col - (perRow - 1) / 2) * gap, 0, (row - (rows - 1) / 2) * -1.6);
      if (f.target.kind === "ghost") g.position.y = 0.55;
      holder.add(g);
      cast.add(holder);
    });
    // Re-read the Wick float height after placing it.
    figures = figures.map((f) => (f.target.kind === "ghost" ? new FigureAnimator(f.target, 5) : f));
    for (const f of figures) f.lasting = true;
    const width = perRow * gap + 0.4;
    const aspect = Math.max(0.3, camera.aspect);
    const focus = shell.params.has("focus") ? Number(shell.params.get("focus")) : null;
    const holder = focus === null ? null : cast.children[focus];
    if (holder) {
      // A close-up of one figure, slightly from the right like the house camera.
      const p = holder.position;
      camera.position.set(p.x + 1.4, 2.1, p.z + 4.4);
      camera.lookAt(p.x, 0.85, p.z);
    } else {
      const fit = (width / 2 / Math.tan((30 * Math.PI) / 360)) / aspect;
      const dist = Math.max(fit, rows * 2.6) * 0.98;
      camera.position.set(0, 0.9 + dist * (rows > 1 ? 0.5 : 0.28), dist);
      camera.lookAt(0, 0.55, rows > 1 ? -0.3 : 0);
    }
    const reaction = shell.params.get("reaction");
    if (reaction && (REACTION_IDS as readonly string[]).includes(reaction)) for (const f of figures) f.react(reaction as ReactionId, -10_000);
  }

  function draw(): void {
    const now = clock();
    const reduced = reducedQuery.matches;
    for (const f of figures) f.update(now, { distance: walking && !reduced ? now / 1000 * 1.4 : 0, walkAmount: walking && !reduced ? 1 : 0, reduced });
    renderer.render(scene, camera);
  }
  function loop(): void {
    raf = null;
    draw();
    if (frozen === null && !reducedQuery.matches) raf = requestAnimationFrame(loop);
  }
  function kick(): void {
    if (raf === null) raf = requestAnimationFrame(loop);
  }
  function fit(): void {
    const { width, height } = handle.fit();
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    layout();
    kick();
  }
  new ResizeObserver(fit).observe(shell.scenePanel);
  reducedQuery.addEventListener("change", kick);

  const setButtons = SETS.map((id) =>
    h("button", { type: "button", id: `lineup-set-${id}`, "aria-pressed": String(id === set), text: t(`character.lineup.set.${id}`), onclick: () => {
      set = id;
      for (const b of setButtons) b.setAttribute("aria-pressed", String(b.id === `lineup-set-${id}`));
      layout();
      kick();
    } }),
  );
  const reactionButtons = REACTION_IDS.map((id) =>
    h("button", { type: "button", id: `lineup-react-${id}`, text: t(`walk.playground.reaction.${id}`), onclick: () => {
      for (const f of figures) f.react(id, clock());
      kick();
    } }),
  );
  const walkButton = h("button", { type: "button", id: "lineup-walk", "aria-pressed": String(walking), text: t(walking ? "character.lineup.stop" : "character.lineup.walk"), onclick: () => {
    walking = !walking;
    walkButton.setAttribute("aria-pressed", String(walking));
    walkButton.textContent = t(walking ? "character.lineup.stop" : "character.lineup.walk");
    kick();
  } });
  const pageButton = h("button", { type: "button", id: "lineup-next-page", text: t("character.lineup.nextPage"), onclick: () => {
    row += 1;
    layout();
    kick();
  } });
  shell.controls.replaceChildren(
    h("h2", { text: t("character.lineup.sets") }),
    h("div", { class: "playground__buttons" }, ...setButtons, pageButton),
    h("h2", { text: t("walk.playground.reactions") }),
    h("div", { class: "playground__buttons" }, ...reactionButtons, walkButton),
  );
  shell.controls.hidden = false;
  shell.mirror.dataset["renderer"] = "3d";
  fit();
}
