import { describe, expect, it } from "vitest";
import { walkHostOf } from "../../../src/ui/components/house-view.ts";
import type { ThreeRenderer } from "../../../src/ui/three/house3d-renderer.ts";
import type { WalkHost } from "../../../src/ui/three/player/walk-host.ts";

// Showtime task 3.22: the HouseView lends the 3D house's Walk_Host to the Supplies_Hunt, and nothing under Simple.
describe("walkHostOf", () => {
  const host = { reducedMotion: () => false } as unknown as WalkHost;
  const three = (house: { walkHost(): WalkHost } | null): Pick<ThreeRenderer, "kind"> =>
    ({ kind: "3d", house }) as unknown as Pick<ThreeRenderer, "kind">;

  it("returns the running House_3D's Walk_Host", () => {
    expect(walkHostOf(three({ walkHost: () => host }))).toBe(host);
  });

  it("returns null before House_3D mounts", () => {
    expect(walkHostOf(three(null))).toBeNull();
  });

  it("returns null for the Simple renderer", () => {
    expect(walkHostOf({ kind: "simple" })).toBeNull();
  });
});
