import { describe, expect, it } from "vitest";
import { defaultPetLook, defaultSurvivorLook } from "../../../src/model/look.ts";
import { STATE_VERSION, checkState, emptyState } from "../../../src/services/app-state.ts";
import { exportState, importState } from "../../../src/services/export-import.ts";
import { petWithLook, stateV1, survivorWithLook } from "../../fixtures/state-builders.ts";

describe("App state version 2 (showtime task 4.4)", () => {
  it("is version 2 and accepts version 1 or 2 only", () => {
    expect(STATE_VERSION).toBe(2);
    expect(checkState({ ...stateV1(), v: 3 })).toMatchObject({ ok: false, problem: { code: "version", path: "v" } });
    expect(checkState({ ...stateV1(), v: 0 })).toMatchObject({ ok: false, problem: { code: "version" } });
  });

  it("migrates a version 1 save silently: Default_Look on every member, empty hunt, everything else equal", () => {
    const old = stateV1();
    const check = checkState(old);
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    const { survivors, pets } = check.state.household;
    expect(survivors.map((s) => s.look)).toEqual([defaultSurvivorLook("s1", "adult"), defaultSurvivorLook("s2", "infant")]);
    expect(survivors[1]!.look.mobilityAid).toBe("none");
    expect(pets[0]!.look).toEqual(defaultPetLook("p1", "dog"));
    expect(check.state.hunt).toEqual({});
    expect(check.state.v).toBe(2);
    expect(check.state.threat).toBe("hurricane");
    expect(check.state.plan.notes.meetingPlace).toBe("The oak tree");
    expect(check.state.inventory.waterGallons).toBe(6);
    expect(survivors[0]).toMatchObject({ id: "s1", type: "adult", name: "Ana" });
  });

  it("reports the field path of a bad look in a version 2 state", () => {
    const good = { ...emptyState(), household: { survivors: [survivorWithLook("s1"), survivorWithLook("s2", "teen")], pets: [petWithLook("p1")] } };
    const raw = JSON.parse(JSON.stringify(good)) as { household: { survivors: { look: Record<string, unknown> }[]; pets: { look: Record<string, unknown> }[] } };
    expect(checkState(raw).ok).toBe(true);
    raw.household.survivors[1]!.look["hairStyle"] = "mohawk";
    expect(checkState(raw)).toMatchObject({ ok: false, problem: { path: "household.survivors[1].look.hairStyle" } });
    raw.household.survivors[1]!.look["hairStyle"] = "bun";
    delete raw.household.survivors[0]!.look["skinTone"];
    expect(checkState(raw)).toMatchObject({ ok: false, problem: { path: "household.survivors[0].look.skinTone" } });
    raw.household.survivors[0]!.look["skinTone"] = "skin-2";
    raw.household.pets[0]!.look["coatPattern"] = "plaid";
    expect(checkState(raw)).toMatchObject({ ok: false, problem: { path: "household.pets[0].look.coatPattern" } });
  });

  it("requires a look on every member of a version 2 state", () => {
    const raw = { ...stateV1(), v: 2 };
    expect(checkState(raw)).toMatchObject({ ok: false, problem: { path: "household.survivors[0].look" } });
  });

  it("accepts a missing hunt as empty and rejects an unknown answer", () => {
    const base = JSON.parse(JSON.stringify(emptyState())) as Record<string, unknown>;
    delete base["hunt"];
    expect(checkState(base)).toMatchObject({ ok: true, state: { hunt: {} } });
    expect(checkState({ ...base, hunt: { water: "found", radio: "maybe" } })).toMatchObject({ ok: false, problem: { path: "hunt.radio" } });
  });

  it("exports version 2 with looks and hunt, and imports an equal state", () => {
    const state = {
      ...emptyState(),
      household: { survivors: [survivorWithLook("s1", "adult", "Ana")], pets: [petWithLook("p1", "cat")] },
      hunt: { water: "found" as const, radio: "missing" as const },
    };
    const text = exportState(state);
    const parsed = JSON.parse(text) as { v: number; hunt: unknown; household: { survivors: { look: unknown }[] } };
    expect(parsed.v).toBe(2);
    expect(parsed.hunt).toEqual(state.hunt);
    expect(parsed.household.survivors[0]!.look).toEqual(state.household.survivors[0]!.look);
    const back = importState(text);
    expect(back.ok && JSON.stringify(back.state)).toBe(JSON.stringify(state));
  });
});
