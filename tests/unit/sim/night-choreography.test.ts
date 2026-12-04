import { describe, expect, it } from "vitest";
import { bundledCatalogs } from "../../../src/data/catalogs.ts";
import { STAGE_ROOM_IDS } from "../../../src/data/loaders/room-map.loader.ts";
import { THREAT_IDS } from "../../../src/model/threat.ts";
import { BASE_YAW_DEG } from "../../../src/sim/camera.ts";
import { ANTICIPATION_MS, REACTION_IDS, REACTION_MS, REST_POSE, heldPose, poseAt } from "../../../src/sim/animation.ts";
import {
  ACTION_PROP,
  DECISION_ANSWERS,
  DECISION_CHOREO,
  EVENT_CHOREO,
  EVENT_OUTCOMES,
  FORMATIONS,
  MAX_MOVE_MS,
  MIN_SLOT_GAP,
  MOODS,
  NIGHT_ACTIONS,
  PROP_IDS,
  THREAT_DECISION_FALLBACK,
  actionPose,
  assignSlots,
  choreographyFor,
  formationSlots,
  planMove,
  sampleMove,
} from "../../../src/sim/night-choreography.ts";
import { NAV_GRID, levelOfRoom, stageMarkOf } from "../../../src/sim/navigation.ts";
import { strings } from "../../helpers/sim-fixtures.ts";

const catalogs = bundledCatalogs(strings);

describe("Night_Choreography: every card is covered (Requirement 20.1, 20.2, 20.6)", () => {
  it("maps every bundled Event with every outcome to its Room_Map room and valid parts", () => {
    expect(catalogs.events.length).toBeGreaterThan(0);
    for (const event of catalogs.events) {
      for (const outcome of EVENT_OUTCOMES) {
        const c = choreographyFor({ kind: "event", id: event.id, outcome }, catalogs);
        const label = `${event.id}/${outcome}`;
        expect(c.room, label).toBe(catalogs.roomMap[event.id]);
        expect(FORMATIONS, label).toContain(c.formation);
        expect(NIGHT_ACTIONS, label).toContain(c.action);
        expect(MOODS, label).toContain(c.mood);
        expect(REACTION_IDS, label).toContain(c.reaction);
        expect(c.prop, label).toBe(ACTION_PROP[c.action]);
      }
      expect(EVENT_CHOREO[event.id], `${event.id} has an entry`).toBeDefined();
    }
  });

  it("maps every bundled Decision_Question with every answer to its room and valid parts", () => {
    expect(catalogs.decisions.length).toBeGreaterThanOrEqual(24);
    for (const q of catalogs.decisions) {
      for (const answer of DECISION_ANSWERS) {
        const c = choreographyFor({ kind: "decision", id: q.id, answer }, catalogs);
        const label = `${q.id}/${answer}`;
        expect(c.room, label).toBe(q.room);
        expect(FORMATIONS, label).toContain(c.formation);
        expect(NIGHT_ACTIONS, label).toContain(c.action);
        expect(MOODS, label).toContain(c.mood);
      }
      expect(DECISION_CHOREO[q.id], `${q.id} has an entry`).toBeDefined();
    }
  });

  it("has no table entry for an id the catalogs do not know", () => {
    const eventIds = new Set(catalogs.events.map((e) => e.id));
    for (const id of Object.keys(EVENT_CHOREO)) expect(eventIds.has(id), id).toBe(true);
    const questionIds = new Set(catalogs.decisions.map((q) => q.id));
    for (const id of Object.keys(DECISION_CHOREO)) expect(questionIds.has(id), id).toBe(true);
  });

  it("is zombified and silly whenever the family is zombified", () => {
    for (const event of catalogs.events) {
      const c = choreographyFor({ kind: "event", id: event.id, outcome: "zombified" }, catalogs);
      expect(c).toMatchObject({ action: "zombieShuffle", mood: "silly", formation: "scatter", reaction: "zombified", prop: null });
    }
  });

  it("fits the card: the examples of Requirement 20.3", () => {
    const e = (id: string, outcome: "pass" | "fail"): ReturnType<typeof choreographyFor> => choreographyFor({ kind: "event", id, outcome }, catalogs);
    expect(e("the-warning", "pass")).toMatchObject({ action: "checkRadio", prop: "radio", mood: "happy" });
    expect(e("lights-out", "pass")).toMatchObject({ action: "shineFlashlights", prop: "flashlight" });
    expect(e("the-taps-run-dry", "pass")).toMatchObject({ action: "carryWater", prop: "waterJug" });
    expect(e("the-cold-night", "pass")).toMatchObject({ action: "huddleBlankets", prop: "blanket" });
    expect(e("dawn", "pass")).toMatchObject({ action: "celebrate", reaction: "celebrate" });
    expect(e("the-warning", "fail").mood).toBe("worried");
    for (const id of ["earthquake-drop-cover", "earthquake-in-bed", "tornado-safe-location", "tornado-best-room", "tornado-protect-body"]) {
      expect(choreographyFor({ kind: "decision", id, answer: "correct" }, catalogs).action, id).toBe("crouchCover");
    }
  });

  it("acts a wrong answer as a worried slump and an unanswered question as a worried shrug", () => {
    for (const q of catalogs.decisions) {
      expect(choreographyFor({ kind: "decision", id: q.id, answer: "wrong" }, catalogs)).toMatchObject({ action: "slump", mood: "worried" });
      expect(choreographyFor({ kind: "decision", id: q.id, answer: "unanswered" }, catalogs)).toMatchObject({ action: "shrug", mood: "worried" });
      expect(choreographyFor({ kind: "decision", id: q.id, answer: "correct" }, catalogs).mood).toBe("happy");
    }
  });

  it("falls back for unknown cards, by threat for questions, and does not hug a pet that is not there", () => {
    const unknown = choreographyFor({ kind: "event", id: "no-such-event", outcome: "pass" }, catalogs);
    expect(unknown).toMatchObject({ room: "livingRoom", action: "lookAround" });
    const fake = { roomMap: catalogs.roomMap, decisions: [{ id: "x", threat: "tornado" as const, room: "basement" as const }, { id: "heat-closed-car", threat: "heatWave" as const, room: "yard" as const }] };
    expect(choreographyFor({ kind: "decision", id: "x", answer: "correct" }, fake)).toMatchObject({ room: "basement", action: THREAT_DECISION_FALLBACK.tornado });
    for (const threat of THREAT_IDS) expect(NIGHT_ACTIONS).toContain(THREAT_DECISION_FALLBACK[threat]);
    expect(choreographyFor({ kind: "decision", id: "heat-closed-car", answer: "correct" }, fake).action).toBe("holdPet");
    expect(choreographyFor({ kind: "decision", id: "heat-closed-car", answer: "correct" }, fake, { hasPet: false }).action).toBe("gatherClose");
    expect(choreographyFor({ kind: "decision", id: "nothing", answer: "correct" }, fake).room).toBe("livingRoom");
  });

  it("is deterministic", () => {
    const card = { kind: "event", id: "scattered", outcome: "fail" } as const;
    expect(choreographyFor(card, catalogs)).toEqual(choreographyFor(card, catalogs));
  });

  it("uses props only from the fixed list", () => {
    for (const p of Object.values(ACTION_PROP)) if (p !== null) expect(PROP_IDS).toContain(p);
    expect(new Set(Object.values(ACTION_PROP).filter((p) => p !== null)).size).toBe(PROP_IDS.length);
  });
});

describe("action poses (Requirements 20.3, 21.2)", () => {
  it("gives every action and mood a still pose and a reaction", () => {
    for (const action of NIGHT_ACTIONS) {
      for (const mood of MOODS) {
        for (const seated of [false, true]) {
          const { pose, reaction } = actionPose(action, mood, seated);
          expect(REACTION_IDS, `${action}/${mood}`).toContain(reaction);
          for (const v of [pose.lift, pose.squash, pose.lean, pose.headYaw, pose.armLeft.swing, pose.armRight.raise]) expect(Number.isFinite(v)).toBe(true);
        }
      }
    }
  });

  it("shows each mood on the face and keeps zombie shuffles silly", () => {
    expect(actionPose("checkRadio", "happy", false).pose.mouth).toBe("smile");
    const worried = actionPose("checkRadio", "worried", false).pose;
    expect(worried.mouth).toBe("worried");
    expect(worried.browTilt).toBeGreaterThan(0.5);
    expect(actionPose("zombieShuffle", "silly", false).pose.mouth).toBe("silly");
    expect(actionPose("crouchCover", "happy", false).pose.squash).toBeLessThan(0.9);
    expect(actionPose("crouchCover", "happy", true).pose.squash).toBeGreaterThan(actionPose("crouchCover", "happy", false).pose.squash);
  });

  it("holds the action pose as the settled pose, with the reaction's anticipation, and still under reduced motion", () => {
    const { pose, reaction } = actionPose("carryWater", "happy", false);
    const input = { timeMs: 0, seed: 1, reaction, walkPhase: 0, walkAmount: 0, seated: false, held: pose };
    expect(poseAt({ ...input, reduced: true, reactionMs: 0 })).toEqual(pose);
    expect(poseAt({ ...input, reduced: true, reactionMs: 5000 })).toEqual(pose);
    const settled = poseAt({ ...input, reduced: false, reactionMs: Infinity });
    expect(settled.armLeft.swing).toBeCloseTo(pose.armLeft.swing, 1);
    expect(settled.armRight.raise).toBeCloseTo(pose.armRight.raise, 1);
    // The anticipation squashes; after REACTION_MS the transient is gone.
    expect(poseAt({ ...input, reduced: false, reactionMs: ANTICIPATION_MS / 2 }).squash).toBeLessThan(poseAt({ ...input, reduced: false, reactionMs: REACTION_MS }).squash);
    // Without `held` the poses are those of round 1.
    expect(poseAt({ ...input, held: undefined, reduced: true, reactionMs: 0 })).toEqual(heldPose(reaction));
    expect(REST_POSE.mouth).toBe("smile");
  });
});

describe("formations and moves (Requirements 20.4, 20.5)", () => {
  it("places 3 members in every room and formation on walkable, separate floor in the room", () => {
    for (const room of STAGE_ROOM_IDS) {
      for (const formation of FORMATIONS) {
        const slots = formationSlots(NAV_GRID, room, formation, 3);
        expect(slots).toHaveLength(3);
        for (const s of slots) expect(s.level).toBe(levelOfRoom(room));
        for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
          expect(Math.hypot((slots[i]?.x ?? 0) - (slots[j]?.x ?? 0), (slots[i]?.z ?? 0) - (slots[j]?.z ?? 0)), `${room}/${formation}`).toBeGreaterThanOrEqual(MIN_SLOT_GAP);
        }
      }
    }
  });

  it("turns the faces to the camera (the base yaw): line and huddle face it, the arc turns its ends toward the middle", () => {
    const yaw = (BASE_YAW_DEG * Math.PI) / 180;
    for (const s of formationSlots(NAV_GRID, "livingRoom", "line", 4)) expect(s.heading).toBeCloseTo(yaw, 10);
    const arc = formationSlots(NAV_GRID, "kitchen", "arc", 5);
    expect(arc[0]?.heading ?? 0).toBeGreaterThan(yaw + 0.1);
    expect(arc[4]?.heading ?? 0).toBeLessThan(yaw - 0.1);
    expect(Math.abs((arc[2]?.heading ?? 9) - yaw)).toBeLessThan(1e-9);
    for (const s of formationSlots(NAV_GRID, "garage", "scatter", 6)) expect(Math.abs(s.heading - yaw)).toBeLessThan(0.5);
  });

  it("spreads a line across the screen: members differ along the camera's right axis, not its depth axis", () => {
    const yaw = (BASE_YAW_DEG * Math.PI) / 180;
    const slots = formationSlots(NAV_GRID, "livingRoom", "line", 3);
    const across = slots.map((s) => s.x * Math.cos(yaw) - s.z * Math.sin(yaw));
    const depth = slots.map((s) => s.x * Math.sin(yaw) + s.z * Math.cos(yaw));
    expect(Math.max(...across) - Math.min(...across)).toBeGreaterThan(1.2);
    expect(Math.max(...depth) - Math.min(...depth)).toBeLessThan(0.3);
  });
  it("assigns members to slots left to right", () => {
    expect(assignSlots([{ x: 5, z: 0 }, { x: 1, z: 0 }, { x: 3, z: 0 }], [{ x: 10, z: 0 }, { x: 20, z: 0 }, { x: 15, z: 0 }])).toEqual([1, 0, 2]);
  });

  it("walks within the same floor and ends at the slot, in at most 2 seconds", () => {
    const slot = formationSlots(NAV_GRID, "frontDoor", "line", 1)[0];
    if (!slot) throw new Error("no slot");
    const from = { ...stageMarkOf("kitchen") };
    const plan = planMove(NAV_GRID, from, slot, false);
    expect(plan.pop).toBeNull();
    expect(plan.durationMs).toBeGreaterThan(0);
    expect(plan.durationMs).toBeLessThanOrEqual(MAX_MOVE_MS);
    expect(sampleMove(plan, 0)).toMatchObject({ x: from.x, z: from.z });
    expect(sampleMove(plan, 100).walking).toBe(true);
    expect(sampleMove(plan, plan.durationMs)).toMatchObject({ x: slot.x, z: slot.z, heading: slot.heading, walking: false });
  });

  it("pops to the arrival of the last Portal for another Level and for the yard", () => {
    const up = formationSlots(NAV_GRID, "bedroom", "arc", 1)[0];
    const yard = formationSlots(NAV_GRID, "yard", "arc", 1)[0];
    if (!up || !yard) throw new Error("no slot");
    const toBedroom = planMove(NAV_GRID, stageMarkOf("basement"), up, false);
    expect(toBedroom.pop?.level).toBe("upper");
    expect(toBedroom.durationMs).toBeLessThanOrEqual(MAX_MOVE_MS);
    const toYard = planMove(NAV_GRID, stageMarkOf("kitchen"), yard, false, 300);
    expect(toYard.pop).not.toBeNull();
    expect(toYard.delayMs).toBe(300);
    expect(toYard.durationMs).toBeLessThanOrEqual(MAX_MOVE_MS);
    expect(sampleMove(toYard, 100)).toMatchObject({ x: stageMarkOf("kitchen").x, walking: false });
  });

  it("places everyone at once under reduced motion", () => {
    const slot = formationSlots(NAV_GRID, "garage", "huddle", 1)[0];
    if (!slot) throw new Error("no slot");
    const plan = planMove(NAV_GRID, stageMarkOf("bedroom"), slot, true, 500);
    expect(plan.durationMs).toBe(0);
    expect(sampleMove(plan, 0)).toMatchObject({ x: slot.x, z: slot.z, level: slot.level, walking: false });
  });
});
