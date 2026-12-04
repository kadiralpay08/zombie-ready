// Figure detail steps (third-person Requirement 21.4, Showtime Requirement 47.1): when a scene with
// several figures would pass the draw call budget, each figure can give up detail in two steps. Step
// 1 stops it casting a shadow into the shadow map (a figure costs about 6 draw calls in the shadow
// pass); step 2 also hides its outline shells (about 4 meshes). Step 0 restores everything.
import { Mesh } from "three";
import type { Group } from "three";

export type FigureDetail = 0 | 1 | 2;
export const FIGURE_DETAIL_STEPS: readonly FigureDetail[] = [0, 1, 2];

interface Original {
  readonly castShadow: boolean;
  readonly visible: boolean;
}
const originals = new WeakMap<Mesh, Original>();

export function setFigureDetail(group: Group, detail: FigureDetail): void {
  group.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    let original = originals.get(o);
    if (!original) {
      original = { castShadow: o.castShadow, visible: o.visible };
      originals.set(o, original);
    }
    o.castShadow = detail >= 1 ? false : original.castShadow;
    o.visible = detail >= 2 && o.name.endsWith(":outline") ? false : original.visible;
  });
}
