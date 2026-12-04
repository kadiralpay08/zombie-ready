import { describe, expect, it } from "vitest";
import { LOADING_MAX_MS, LOADING_TIP_KEYS, loadingDone } from "../../../src/ui/components/loading-screen.ts";
import { STRINGS } from "../../../src/i18n/index.ts";

type View = Parameters<typeof loadingDone>[0];
const view = (wanted: "3d" | "simple", active: "3d" | "simple", frames: number): View =>
  ({ wantedRenderer: () => wanted, activeRenderer: () => active, mirror: { getAttribute: () => String(frames) } }) as unknown as View;

describe("Loading_Screen", () => {
  it("ends at once when Simple is wanted (setting, no WebGL or a failed chunk)", () => {
    expect(loadingDone(view("simple", "simple", 0))).toBe(true);
  });
  it("waits while 3D is wanted but has not drawn", () => {
    expect(loadingDone(view("3d", "simple", 0))).toBe(false);
    expect(loadingDone(view("3d", "3d", 0))).toBe(false);
  });
  it("ends after the first 3D frame", () => {
    expect(loadingDone(view("3d", "3d", 1))).toBe(true);
  });
  it("lasts 8 seconds at most and its tips are existing en.json strings", () => {
    expect(LOADING_MAX_MS).toBe(8000);
    for (const key of LOADING_TIP_KEYS) expect(STRINGS[key], key).toBeTruthy();
  });
});
