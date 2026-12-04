// The dev-only Night_Playground at /?playground=night (third-person Requirement 22.3): House_3D with a
// family of two adults, a child and a dog plus Wick, a scripted night of cards with their visible
// titles and outcomes, Next and Previous buttons, and the Choreo_Player acting each card out. Query
// options: card=<start index>, costume=<Costume id> (dresses the three Survivors),
// petcostume=<Pet_Costume id> (dresses the dog), survivors=<0 to 3> and dog=0 (a smaller family, for\n// measuring the draw calls). Loaded only by dynamic import() from
// src/ui/playground-entry.ts in development builds. It stands in for the Night_Stage until the
// Choreo_Player is wired into it.
import { bundledCatalogs } from "../../../data/catalogs.ts";
import { STRINGS, t } from "../../../i18n/index.ts";
import type { SurvivorLook } from "../../../model/look.ts";
import type { NightCard } from "../../../sim/night-choreography.ts";
import { h } from "../../dom.ts";
import type { PlaygroundShell } from "../../playground-entry.ts";
import { buildCharacter, buildPet } from "../avatar3d.ts";
import { isCostumeId, isPetCostumeId } from "../characters/costumes.ts";
import type { CostumeId, PetCostumeId } from "../characters/costumes.ts";
import { createHouse3D } from "../house3d.ts";
import type { House3DCounters } from "../house3d.ts";
import { createNightChoreography } from "./night-choreo.ts";
import type { NightMember } from "./night-choreo.ts";

/** A short scripted night: rooms on every floor, passes, fails, two decisions, zombified and dawn. */
export const NIGHT_SCRIPT: readonly NightCard[] = [
  { kind: "event", id: "the-warning", outcome: "pass" },
  { kind: "event", id: "lights-out", outcome: "pass" },
  { kind: "event", id: "the-taps-run-dry", outcome: "pass" },
  { kind: "event", id: "dinner-in-the-dark", outcome: "fail" },
  { kind: "decision", id: "earthquake-drop-cover", answer: "correct" },
  { kind: "event", id: "the-cold-night", outcome: "pass" },
  { kind: "event", id: "hiss-in-the-kitchen", outcome: "fail" },
  { kind: "decision", id: "tornado-best-room", answer: "wrong" },
  { kind: "event", id: "signal-the-rescuers", outcome: "pass" },
  { kind: "event", id: "lights-out", outcome: "zombified" },
  { kind: "event", id: "dawn", outcome: "pass" },
];

const looks: readonly SurvivorLook[] = [
  { skinTone: "skin-5", hairStyle: "ponytail", hairColor: "dark-brown", outfitColor: "outfit-2", accessory: "none", mobilityAid: "none" },
  { skinTone: "skin-2", hairStyle: "short-crop", hairColor: "brown", outfitColor: "outfit-4", accessory: "glasses", mobilityAid: "none" },
  { skinTone: "skin-7", hairStyle: "curly", hairColor: "black", outfitColor: "outfit-3", accessory: "bow", mobilityAid: "none" },
];

export function mountNightPlayground(shell: PlaygroundShell, onUnavailable: () => void): void {
  const { mirror, controls, params } = shell;
  const catalogs = bundledCatalogs(STRINGS);
  const costumeParam = params.get("costume") ?? "none";
  const costume: CostumeId = isCostumeId(costumeParam) ? costumeParam : "none";
  const petParam = params.get("petcostume") ?? "none";
  const petCostume: PetCostumeId = isPetCostumeId(petParam) ? petParam : "none";
  const startIndex = Math.max(0, Math.min(NIGHT_SCRIPT.length - 1, Number(params.get("card") ?? 0) || 0));

  const writeCounters = (c: House3DCounters): void => {
    mirror.dataset["frames"] = String(c.frames);
    mirror.dataset["drawCalls"] = String(c.drawCalls);
    mirror.dataset["triangles"] = String(c.triangles);
    mirror.dataset["particles"] = String(c.particles);
    mirror.dataset["dpr"] = String(c.dpr);
  };
  const first = NIGHT_SCRIPT[startIndex];
  const startRoom = first ? (first.kind === "event" ? catalogs.roomMap[first.id] : catalogs.decisions.find((q) => q.id === first.id)?.room) ?? "livingRoom" : "livingRoom";
  const house = createHouse3D(shell.scenePanel, {
    look: looks[0] as SurvivorLook,
    room: startRoom,
    onFrame: (c) => writeCounters(c),
    onContextLost: () => {
      night.dispose();
      house.dispose();
      onUnavailable();
    },
  });
  mirror.dataset["renderer"] = "3d";
  mirror.dataset["contextLost"] = "false";
  mirror.dataset["motion"] = house.reducedMotion ? "reduced" : "full";

  // The family: the house's own avatar is hidden, and two adults, a child and a dog take over.
  const walkHost = house.walkHost();
  const view = walkHost.view;
  view.avatar.group.visible = false;
  const types = ["adult", "adult", "child"] as const;
  const names = ["mum", "dad", "kid"];
  const survivors = Math.max(0, Math.min(looks.length, Number(params.get("survivors") ?? looks.length)));
  const members: NightMember[] = looks.slice(0, survivors).map((look, i) => {
    const figure = buildCharacter(look, view.kit, { name: names[i] ?? "member", type: types[i] ?? "adult", costume });
    view.scene.add(figure.group);
    return { kind: "survivor", figure };
  });
  const withDog = params.get("dog") !== "0";
  const dog = buildPet("dog", { coatColor: "brown", coatPattern: "patches", collarColor: "collar-2" }, view.kit, "dog", petCostume);
  if (withDog) {
    view.scene.add(dog.group);
    members.push({ kind: "pet", figure: dog });
  }
  const night = createNightChoreography(walkHost, members, { mirror, hasPet: true });

  const titleLine = h("p", { id: "night-card-title" });
  const outcomeLine = h("p", { id: "night-card-outcome" });
  const roomLine = h("p", { id: "night-card-room" });
  let index = startIndex;

  const cardTitle = (card: NightCard): string => {
    if (card.kind === "event") return t(`event.${card.id}.title`);
    const q = catalogs.decisions.find((d) => d.id === card.id);
    return q ? t(q.promptKey) : card.id;
  };
  const show = (): void => {
    const card = NIGHT_SCRIPT[index];
    if (!card) return;
    const choreo = night.play(card);
    house.setRoom(choreo.room);
    titleLine.textContent = t("walk.night.card", { n: index + 1, total: NIGHT_SCRIPT.length, title: cardTitle(card) });
    outcomeLine.textContent = card.kind === "event" ? t(`walk.night.outcome.${card.outcome}`) : t(`walk.night.answer.${card.answer}`);
    roomLine.textContent = t("walk.night.room", { room: t(`stage.room.${choreo.room}`) });
    prev.disabled = index === 0;
    next.disabled = index === NIGHT_SCRIPT.length - 1;
  };
  const next = h("button", { type: "button", id: "night-next", text: t("walk.night.next"), onclick: () => {
    if (index < NIGHT_SCRIPT.length - 1) {
      index += 1;
      show();
    }
  } });
  const prev = h("button", { type: "button", id: "night-prev", text: t("walk.night.previous"), onclick: () => {
    if (index > 0) {
      index -= 1;
      show();
    }
  } });
  controls.replaceChildren(
    h("h2", { text: t("walk.night.cards") }),
    h("div", { class: "playground__buttons" }, prev, next),
    h("div", { class: "playground__status" }, titleLine, outcomeLine, roomLine),
  );
  controls.hidden = false;
  show();
}
