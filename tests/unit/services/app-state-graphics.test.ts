import { describe, expect, it } from "vitest";
import { checkState, emptyState } from "../../../src/services/app-state.ts";
import { exportState, importState } from "../../../src/services/export-import.ts";
import { shownChoice } from "../../../src/ui/components/graphics-setting.ts";

describe("settings.graphics (showtime task 3.14)", () => {
  const withGraphics = (graphics: unknown): unknown => ({ ...emptyState(), settings: { soundOn: false, noTimer: false, graphics } });

  it("accepts a missing value, 3d and simple", () => {
    expect(checkState(emptyState()).ok).toBe(true);
    for (const g of ["3d", "simple"]) {
      const r = checkState(withGraphics(g));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.state.settings.graphics).toBe(g);
    }
  });

  it("writes nothing when the value is missing", () => {
    const r = checkState(emptyState());
    expect(r.ok && "graphics" in r.state.settings).toBe(false);
  });

  it("reports any other value as range at settings.graphics", () => {
    for (const g of ["2d", "", 3, null, true]) {
      expect(checkState(withGraphics(g))).toMatchObject({ ok: false, problem: { code: "range", path: "settings.graphics" } });
    }
  });

  it("survives export and import", () => {
    const state = checkState(withGraphics("simple"));
    expect(state.ok).toBe(true);
    if (!state.ok) return;
    const back = importState(exportState(state.state));
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.state.settings.graphics).toBe("simple");
  });
});

describe("shownChoice", () => {
  it("uses the saved choice, 3D by default, and Simple without WebGL2", () => {
    expect(shownChoice(undefined, true)).toBe("3d");
    expect(shownChoice("simple", true)).toBe("simple");
    expect(shownChoice("3d", true)).toBe("3d");
    expect(shownChoice(undefined, false)).toBe("simple");
    expect(shownChoice("3d", false)).toBe("simple");
  });
});
