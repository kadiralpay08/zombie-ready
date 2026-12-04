import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ARENA,
  BEAM_RADIUS,
  BEAM_START,
  BEAM_STEP,
  KIT_SPOTS,
  clampBeam,
  coversKit,
  foundKit,
  hasEnoughFlashlights,
  kitSpotFor,
  momentStep,
  stepBeam,
} from "../../../src/sim/flashlight.ts";
import { emptyMiniGames } from "../../../src/sim/minigames.ts";

describe("Flashlight_Moment pure helpers", () => {
  it("moves the beam by one fixed step per arrow key", () => {
    expect(stepBeam(BEAM_START, "ArrowRight")).toEqual({ x: BEAM_START.x + BEAM_STEP, y: BEAM_START.y });
    expect(stepBeam(BEAM_START, "ArrowUp")).toEqual({ x: BEAM_START.x, y: BEAM_START.y - BEAM_STEP });
  });

  it("keeps the beam inside the arena", () => {
    expect(stepBeam({ x: 0, y: 0 }, "ArrowLeft")).toEqual({ x: 0, y: 0 });
    expect(clampBeam({ x: 500, y: -4 })).toEqual({ x: ARENA.width, y: 0 });
    expect(clampBeam({ x: Number.NaN, y: 10 })).toEqual({ x: BEAM_START.x, y: 10 });
  });

  it("covers the kit only when it lies fully inside the beam", () => {
    const kit = { x: 20, y: 20 };
    expect(coversKit(kit, kit)).toBe(true);
    expect(coversKit({ x: 20 + BEAM_RADIUS, y: 20 }, kit)).toBe(false);
  });

  it("every kit spot is hidden at the start and reachable by arrow keys", () => {
    for (const spot of KIT_SPOTS) {
      expect(coversKit(BEAM_START, spot.at)).toBe(false);
      let beam = BEAM_START;
      for (let i = 0; i < 30 && !coversKit(beam, spot.at); i++) {
        const dx = spot.at.x - beam.x;
        const dy = spot.at.y - beam.y;
        beam = Math.abs(dx) >= Math.abs(dy) ? stepBeam(beam, dx > 0 ? "ArrowRight" : "ArrowLeft") : stepBeam(beam, dy > 0 ? "ArrowDown" : "ArrowUp");
      }
      expect(coversKit(beam, spot.at), spot.id).toBe(true);
    }
  });

  it("hides the kit the same way for the same seed", () => {
    fc.assert(fc.property(fc.integer(), (seed) => kitSpotFor(seed) === kitSpotFor(seed)));
    expect(kitSpotFor(undefined)).toBe(KIT_SPOTS[0]);
  });

  it("needs at least one flashlight per Survivor", () => {
    expect(hasEnoughFlashlights(2, 2)).toBe(true);
    expect(hasEnoughFlashlights(1, 2)).toBe(false);
  });

  it("the clock stops while hidden and never jumps more than one capped step", () => {
    expect(momentStep(8000, 100, true)).toBe(8000);
    expect(momentStep(8000, 100, false)).toBe(7900);
    expect(momentStep(8000, 60_000, false)).toBe(7500);
    expect(momentStep(100, 100, false)).toBe(0);
  });

  it("only a found kit counts for the Beam_Finder record", () => {
    expect(foundKit("found")).toBe(true);
    // Showtime Requirement 21.3: the Still_Kit_Choice also finds the kit.
    expect(foundKit("picked")).toBe(true);
    for (const end of ["timeout", "skipped", "continued"] as const) expect(foundKit(end)).toBe(false);
    expect(emptyMiniGames().flashlightFound).toBeNull();
  });
});
