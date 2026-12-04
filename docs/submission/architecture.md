# Architecture

Zombie-Ready is a static Vite and TypeScript app with no backend. Its logic is split into layers, and the split is enforced by tests. The rules are in `.kiro/steering/structure.md` and `.kiro/steering/tech.md`.

## Layers

```mermaid
flowchart TD
  ui["ui<br/>all DOM code: screens, components, styles, i18n strings"]
  three["ui/three<br/>three.js house, loaded as the Three_Chunk"]
  audio["audio<br/>sound effects, music (in progress)"]
  sim["sim<br/>engine, scoring, decisions, hunt, timeline, quality (pure)"]
  data["data<br/>JSON catalogs and their loaders (pure)"]
  model["model<br/>household, inventory, plan, look (pure)"]
  services["services<br/>app state, persistence, export and import, network (no DOM)"]

  ui --> sim
  ui --> data
  ui --> model
  ui --> services
  ui -. "dynamic import()" .-> three
  three --> sim
  three --> data
  three --> model
  audio -. "lives under ui" .-> ui
  sim --> data
  sim --> model
  data --> model
  services --> model
  services --> sim

  classDef pure fill:#1b2a4a,stroke:#7fe0a0,color:#eef;
  classDef dom fill:#2a1f4a,stroke:#c9a7ff,color:#eef;
  classDef lazy fill:#2a1f4a,stroke:#c9a7ff,color:#eef,stroke-dasharray: 4 3;
  class model,sim,data pure;
  class services pure;
  class ui,audio dom;
  class three lazy;
```

The solid arrows are static imports. The dashed arrow is the one place a dynamic import crosses into `three`: `src/ui/proof-entry.ts` loads `src/ui/three/proof.ts` with `import()` only when WebGL2 is available. `audio` is not a separate folder yet. Its sound effects sit in `src/ui/components/` (`sound.ts`, `sound-plan.ts`). The background-music work is on branch `lane-f` and is not merged.

## The dependency rule

- `model` imports nothing from `ui`, `sim` or `services`.
- `sim` imports `model` and `data`.
- `data` loaders validate JSON content against the model's id lists, and fail loudly on bad content.
- `model`, `sim`, `data` and `services` never touch the DOM. Only `ui` does.
- `ui` may import from the other layers.
- three.js (`three`) is imported only under `src/ui/three/`, and it reaches the page only as the Three_Chunk through dynamic `import()`.

The rule is checked by `tests/unit/layers.test.ts`. It scans `src/` for DOM words in the pure folders and for `three` imports outside `src/ui/three/`. The build also has a Three_Chunk check, `scripts/check-three-chunk.mjs`, which fails if three.js code lands in the main entry chunk.

I measured the import edges across `src/` on `main`, and they match the rule. Two edges are worth a note:

- `services/app-state.ts` imports the badge ids from `sim/badges.ts`. The rule does not forbid it, and it keeps the saved state's badge list typed.
- The `ui/three` folder imports from its parent `ui` folder. That is allowed, because `ui/three` is inside the DOM layer.

## Data flow

1. A screen in `ui` reads the store (`src/ui/store.ts`), which holds the household, the inventory, the plan and the settings.
2. Pure functions in `sim` take the household, the answers and a seed, and return the night: the events, the hour of zombification, the autopsy and the fixes.
3. The night's result goes back to `ui`, which draws the cards and the clock. A `services` module saves the state to local storage.
4. On the 3D track, `sim` decides the room, the lights and the weather, and `ui/three` draws them.

No state lives in the 3D scene. The scene reads what `sim` tells it.

## Main modules

### `src/model`: the household, pure data types

- `household.ts`: survivors, pets and their needs.
- `inventory.ts`: what the family has, with counts and water in gallons.
- `plan.ts`: the meeting place, the out-of-state contact and the other plan answers.
- `threat.ts`, `applicability.ts`: the hazards, and which items and events apply to a household.
- `look.ts`: the option lists for a Survivor's look (skin tones, hair, outfits). Colors are token names, never hex values.

### `src/sim`: the simulation, pure and deterministic

- `engine.ts`, `scoring.ts`, `fixes.ts`, `autopsy.ts`, `night.ts`: the 72-hour run. Each unmet requirement subtracts its damage, multiplied by the threat modifier. The autopsy lists each cause of death with its fix.
- `selection.ts`, `seed.ts`, `decisions.ts`: the seeded choice of decision questions and option order. The same seed gives the same night.
- `flashlight.ts`, `badges.ts`, `rating.ts`, `go-bag.ts`, `minigames.ts`: the game-feel rules for the flashlight moment, badges, stars and the go-bag game.
- `house-layout.ts`, `room-props.ts`, `camera.ts`: the 3D house as boxes. `cutawayFor` lifts the rooms above a room in focus, so the camera can see inside.
- `render-scheduler.ts`, `renderer-choice.ts`, `weather.ts`: when to draw a frame, which renderer to use, and the particle and lightning budgets.
- `quality.ts` (branch `lane-b`, not merged): the adaptive quality steps. It is the only module allowed to measure frames.
- `hunt.ts`, `wicks-house.ts`, `timeline.ts` (branch `lane-c`, not merged): the supplies hunt, Wick's house and the timeline lanes.
- `navigation.ts`, `animation.ts` (branch `lane-e`, not merged): the walk grid and the pose functions.

### `src/data`: JSON content and its loaders

- `events.json`, `threats.json`, `items.json`: the scenario content. Each entry carries its source URL from `docs/official-guidance.md`.
- `decisions.json`, `decision-schedule.json`: the decision questions. A loader rejects any question whose option lengths differ by more than a 1.2 ratio.
- `room-map.json`, `go-bag-items.json`, `guidance-index.json`: the room map, the go-bag pool and the guidance index.
- `search-spots.json` (branch `lane-c`): the 16 search spots and the 23 physical items.
- `loaders/*.loader.ts` and `validate.ts`: each loader validates its file and throws with the catalog name and the entry when the content is wrong.
- `catalogs.ts`: loads every catalog once and exposes the lookups.

### `src/services`: state and I/O

- `app-state.ts`: the versioned saved state, with the settings and the household.
- `persistence.ts`: saves through a storage object that `ui` passes in. In the app that object is the browser's local storage, so nothing leaves the device.
- `export-import.ts`: exporting a plan to a file, and importing it back.
- `fema-nri.ts`, `nws.ts`: planned, not in the build yet.

### `src/ui`: the DOM

- `app.ts`, `context.ts`: the router, the step navigation and the header with the unofficial notice.
- `screens/`: household, threat, supplies, night, result, manual, and the proof page entry.
- `components/`: the Night_Stage, the decision card, the candle, Wick, the avatars, the share card, the settings panel, the sound controls, and the flashlight.
- `styles/tokens.css`: every color, size, radius, shadow and duration, defined once as CSS custom properties.
- `i18n/en.json`: every user-facing string, under stable keys.
- `three/`: the House_3D (`house3d.ts`), the scene graph (`scene-graph.ts`), the lights, the materials and the renderer (`renderer.ts`). `proof.ts` is the preview page. Everything here is loaded lazily.

## Testing layers

| Layer | Tooling | Where |
|---|---|---|
| Pure logic, unit | Vitest | `tests/unit/` |
| Pure logic, properties | fast-check, 100 to 500 runs each | `tests/property/` |
| User flows and the 3D proof | Playwright, plus axe-core for accessibility | `tests/e2e/`, with the 3D project in `tests/e2e/3d/` |

Each test folder mirrors the source folder. The pinning tests check the scenario content against the scenario brief, and the balance targets are pinned there.
