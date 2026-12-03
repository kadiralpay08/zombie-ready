# Design Document

## Overview

Game-feel turns the existing 72-hour simulation (the `zombie-ready` spec) into a cozy-spooky animated game without touching its evaluation rules. The Simulation_Engine keeps computing pass/fail and damage exactly as it does today; this spec adds one optional extra input, the Decision_Answers, and a presentation layer on top: a full-screen Night_Stage with a Timeline, Family_Avatars, a Ghost_Guide mascot, a Courage_Candle, timed Decision_Moments, a Flashlight_Moment, a Go_Bag_Game, Star_Ratings, Badges, a Share_Card and optional Sound_Effects. A new art direction (`.kiro/steering/art-direction.md`) replaces the field-manual look described in `product.md` today.

The design keeps the existing one-way dependency graph unchanged (`ui` → `model`, `sim`, `data`, `services`, `i18n`; pure code never imports `ui`). Every new pure concept — Decision scoring, seeded selection, Star_Rating, Badge evaluation — lives in `src/sim`, `src/model` or `src/data`, exactly where the equivalent existing concepts already live (`src/sim/engine.ts`, `src/sim/scoring.ts`, `src/sim/seed.ts`, `src/data/catalogs.ts`). Every new DOM concept — the stage, avatars, candle, countdown rings, canvas, audio — lives in `src/ui`, next to `src/ui/screens/night.ts`, which this spec extends rather than replaces.

All facts about the existing engine, catalogs and UI below come from reading `src/sim/engine.ts`, `src/sim/scoring.ts`, `src/sim/seed.ts`, `src/data/catalogs.ts`, `src/data/loaders/events.loader.ts`, `src/ui/screens/night.ts`, `src/ui/app.ts`, `src/ui/store.ts`, `tests/property/simulation.test.ts` and `tests/unit/layers.test.ts`, not assumed.

## Architecture

### Module layout (additions only; existing files are unchanged unless noted)

```
src/
  model/
    (unchanged: household.ts, inventory.ts, plan.ts, threat.ts, units.ts, validation.ts)
  sim/
    engine.ts           EXTENDED: optional decisionAnswers input, Decision_Bonus application
    decisions.ts         NEW: pure Decision_Answers scoring helpers, Quick_Thinking_Gain
    selection.ts          NEW: seeded, no-repeat selection shared by Decision_Questions and
                          Go_Bag_Items/Decoy_Items (generalizes seed.ts's variantIndex)
    rating.ts             NEW: starRating(finalMeter, outcome)
    badges.ts             NEW: pure Badge evaluation from a result + mini-game records
    (unchanged: scoring.ts, autopsy.ts, fixes.ts, seed.ts)
  data/
    decisions.json        NEW: Decision_Catalog
    decision-schedule.json NEW: Decision_Schedule (hours per Threat)
    go-bag-items.json     NEW: Go_Bag_Item and Decoy_Item pools
    room-map.json         NEW: Room_Map (Event id / Decision_Question id -> Stage_Room)
    loaders/
      decisions.loader.ts     NEW
      decision-schedule.loader.ts NEW
      go-bag.loader.ts        NEW
      room-map.loader.ts      NEW
    catalogs.ts            EXTENDED: loads the four new catalogs alongside items/events/threats
  services/
    app-state.ts           EXTENDED: Badges + settings (Sound_Toggle, Timer_Setting) in AppState
  ui/
    screens/
      night.ts             EXTENDED: hosts the Night_Stage instead of a plain card list
      result.ts             EXTENDED: Star_Rating, Badge_Shelf, Quick_Thinking_Gain, Share_Card control
    components/
      stage.ts               NEW: Night_Stage shell, Stage_Room focus/slide, Timeline
      avatars.ts              NEW: Family_Avatar SVGs and Avatar_Reaction state
      ghost-guide.ts           NEW: Ghost_Guide + Speech_Bubble
      candle.ts                NEW: Courage_Candle
      decision-card.ts         NEW: Decision_Card, countdown
      flashlight.ts            NEW: Flashlight_Moment
      go-bag.ts                 NEW: Go_Bag_Game
      share-card.ts             NEW: canvas Share_Card drawing
      sound.ts                  NEW: Sound_Effect playback, Sound_Toggle
      settings-panel.ts          NEW: Timer_Setting + Sound_Toggle panel
    svg/
      art.ts                 EXTENDED: Family_Avatar, Ghost_Guide, zombie-variant, sun SVGs
    styles/
      tokens.css              EXTENDED: new palette/type-scale tokens (Resolved decisions)
  i18n/
    en.json                 EXTENDED: every new string (Speech_Bubbles, Decision_Questions, labels)
tests/
  unit/        decisions, selection, rating, badges, loaders, app-state round trip
  property/    see Correctness Properties
  e2e/         Night_Stage, Decision_Moment, Flashlight_Moment, Go_Bag_Game, Share_Card, settings
scripts/     (unchanged)
```

This mirrors `structure.md`: new pure logic goes in `model`/`sim`/`data`, new DOM code goes only in `src/ui`, every new catalog is JSON plus a validating loader, and `tests/unit/layers.test.ts` (already in the repo, scans every file under `src`) continues to enforce the boundary with no changes needed to the test itself — it already fails if a new `sim`/`data`/`model` file matches a DOM pattern or imports `ui`.

### Decision_Answers as a separate, optional engine input

```mermaid
graph LR
  Baseline[Household, Inventory, Plan, Threat] --> Engine[sim/engine.ts runSimulation]
  Decisions[Decision_Answers optional] --> Engine
  Seed[Seed] --> Engine
  Engine --> Result[SimulationResult]
```

`runSimulation`'s signature becomes `runSimulation(input: SimInput, catalogs, seed?, decisionAnswers?: DecisionAnswers): SimulationResult`. When `decisionAnswers` is omitted, the function body takes exactly its current path — no new branch is reachable — so Requirement 8.2's "no Decision_Answers" case and the "every slot unanswered or wrong" case are implemented as the *same* code path with an all-unanswered map, not two separate implementations that could drift apart. This is the mechanism behind Property 1 below.

### Where the Decision_Bonus is applied

`runSimulation` already loops events in ascending hour order (`src/sim/engine.ts`), mutating `meter` and checking `meter === 0` after each event. The Decision_Schedule's slots are hours (2 to 70) that never coincide with an Event's hour (the Room_Map and Decision_Schedule loaders enforce distinctness from `events.json`'s hours — see Data Models). The loop is extended to also walk the sorted list of Decision_Slots for the chosen Threat: after finishing every Event at a given hour, if a Decision_Slot falls at that hour and the meter is still above 0, apply `+5` capped at 100 if the recorded answer is correct, or nothing otherwise; do nothing if the meter is already 0 (Requirement 8.4). This keeps the bonus strictly between the Event evaluations it is specified to sit between (Requirement 8.3) and keeps `scoring.ts` (which computes `passed`/`rawDamage`) untouched, so Requirement 8.5 — Decision_Answers never change whether an Event passes or what damage it deals — holds by construction: `eventDamage` and the `REQUIREMENTS`/`APPLIES_WHEN` tables never receive `decisionAnswers` as an argument.

### Seeded selection, generalized

`src/sim/seed.ts` already exposes `variantIndex(seed, eventId, count)`, a deterministic index pick with no repeats *needed* (each call is independent). Decision_Question and Go_Bag_Item selection need deterministic selection *without replacement* across several picks in one night (3–4 Decision_Questions per night from the threat's pool, 8 Go_Bag_Items from 10+, 4 Decoy_Items from 4+). `src/sim/selection.ts` adds:

```ts
// Fisher-Yates driven by the existing xorshift32 generator, seeded per (seed, purpose),
// so the same seed and purpose always produce the same order; reuses seed.ts, never
// duplicates its PRNG.
export function seededSample<T extends { id: string }>(seed: Seed | undefined, purpose: string, pool: readonly T[], count: number): T[]
```

`purpose` is a short tag (`"decisions:hurricane"`, `"go-bag"`, `"decoys"`) folded into the same `hashString` call `variantIndex` already uses, so `selection.ts` adds no new hashing primitive. `seededSample` is used for: the 3–4 Decision_Questions of a night (pool = that Threat's + "general" questions, `count` = the Threat's slot count), the 8 Go_Bag_Items (pool = the 10+ item pool, `count = 8`), and the 4 Decoy_Items (pool = the decoy pool, `count = 4`). Because it is one pure function reused by both features, Requirement 7.2's "same Seed and Threat choose the same Decision_Questions" and Requirement 10.3's "same Seed gives the same items" are the same property applied to two call sites (see Property 9).

### Runtime flow: one hour of the Night_Stage

```mermaid
sequenceDiagram
  participant UI as ui/screens/night.ts
  participant Stage as ui/components/stage.ts
  participant Sim as sim/engine.ts (already run once at night start)
  participant Decisions as sim/decisions.ts

  UI->>Stage: reveal next EventOutcome or DecisionSlot at this hour
  Stage->>Stage: focus Stage_Room from Room_Map, slide (or cut if reduced motion)
  Stage->>Stage: render Event_Card or Decision_Card, update Timeline, Courage_Candle, Avatars, Ghost_Guide
  alt Decision_Card
    UI->>UI: wait for option, key 1/2/3, countdown end, or Next (unanswered)
    UI->>Decisions: recordAnswer(slot, correct|wrong|unanswered)
  end
  UI->>Stage: advance to next card
```

### Live re-run: the Night reflects answers as they happen

The simulation is not computed once and then narrated. `runSimulation` is pure and cheap (it is already re-run on every Fix/Replay in `app.ts` today), so the Night_Stage re-runs it every time a Decision_Answer is recorded, and always presents cards from the **latest** result rather than the night-start result:

1. **At night start**, `runSimulation` is called once with the all-unanswered `DecisionAnswers` map (every slot `"unanswered"`). This is the **Baseline_Run**. Its `cardEvents`/`decisionOutcomes` drive the Night_Stage up to (but not past) the first Decision_Slot, and it alone is used for the Supplies_Screen's Survival_Clock (Requirement 8.11) and as the "without" side of Quick_Thinking_Gain (Requirement 8.12).
2. **Each time a Decision_Answer is recorded** (correct, wrong, or unanswered — by option click, countdown end, or Next-while-pending), the session's `decisionAnswers` map gains that one entry, and `runSimulation` is called again with the updated map, producing the **Current_Run**. By Property 6, every Event and Decision_Slot at an hour strictly before the one just answered is byte-identical between the previous run and the Current_Run — so every Timeline_Node, Event_Card and Decision_Card already presented stays correct and is never re-rendered or corrected.
3. **From that point on**, the Night_Stage presents Event_Cards and later Decision_Cards by reading `Current_Run.cardEvents` / `Current_Run.decisionOutcomes` for hours at or after the just-answered slot, not the Baseline_Run. Concretely: `night.ts`/`stage.ts` keep a `currentRun: SimulationResult` field (starting as the Baseline_Run) and replace it, never merge it, on every answer.
4. **Consequences that fall out of step 3, not special-cased**:
   - If a correct answer raises the meter enough that an Event which failed in the Baseline_Run now passes (or vice versa — though Property 2 guarantees pass/fail from supplies/plan never flips; only the *meter value shown* changes, since `scoring.ts` never reads `decisionAnswers`), the Courage_Candle and the meter text on every later card read `Current_Run`'s `meterAfter`, so they always show the right-now number, never a stale Baseline_Run number.
   - If the Decision_Bonus keeps the Household alive past the hour the Baseline_Run was zombified at, `Current_Run.outcome === "dawn"` (or a later zombify hour) is what the Night_Stage continues to present: it keeps revealing cards from `Current_Run.cardEvents` past the old death hour instead of stopping there. The family is never shown as Zombified on screen while the run that matters says otherwise.
   - The Timeline's "Zombified" node (Requirement 2.7) and the count of later Decision_Slots skipped because the meter is 0 (Requirement 7.15) are both computed from `Current_Run`, so a Timeline built while the Household was on track to die, then re-answers its way past that hour, removes the "Zombified" node and resumes showing Decision_Slot nodes, rather than keeping a node that the latest run no longer predicts.
5. **At the end of the night** (Dawn, Zombified, or the user skips), the final `decisionAnswers` map is complete and `Current_Run` already reflects it — no extra "final" `runSimulation` call is needed beyond the one already triggered by the last answer (or, for a skip, by recording every remaining slot as unanswered per Requirement 7.16 and re-running once more). This final `Current_Run` is the **Final_Run**: it feeds the Result screen, the Autopsy's "would have got you later" labels (which already run hypothetical fix combinations against a fixed baseline elsewhere in the main spec — here that baseline is `Final_Run`, not the Baseline_Run), the Star_Rating and Badge evaluation, and the "with" side of Quick_Thinking_Gain.
6. **Replay** re-runs the same way: a Replay starts a new night (new Baseline_Run, cleared `decisionAnswers`, per Requirement 8.14), so it is not a special case of this mechanism, it is the existing per-night reset.

This means two `SimulationResult`s are kept in session state for one night — the immutable Baseline_Run (for the Supplies Survival_Clock and the Quick_Thinking_Gain baseline) and the replaced-on-every-answer Current_Run (for everything the Night_Stage itself shows, becoming the Final_Run when the night ends) — rather than one result computed once and one computed only at the very end. `ctx.applyFixIds`'s existing single re-run on Replay is unchanged; this is a new, separate re-run trigger that fires during a night, not after one.

```mermaid
sequenceDiagram
  participant UI as ui/screens/night.ts
  participant Session as ui/context.ts Session
  participant Sim as sim/engine.ts runSimulation

  UI->>Sim: runSimulation(..., allUnanswered)
  Sim-->>Session: Baseline_Run (kept for Supplies clock + Quick_Thinking_Gain baseline)
  Session->>Session: currentRun = Baseline_Run
  loop each Decision_Answer recorded
    UI->>Session: decisionAnswers[hour] = outcome
    Session->>Sim: runSimulation(..., decisionAnswers so far)
    Sim-->>Session: new currentRun (cards before this hour unchanged, by Property 6)
    Session->>UI: present remaining cards from currentRun
  end
  UI->>Session: night ends (Dawn, Zombified, or skip)
  Session->>Session: finalRun = currentRun
  Session->>UI: Result screen uses finalRun (Star_Rating, Badges, Autopsy, Quick_Thinking_Gain "with" side)
```

## Components and Interfaces

### `src/sim/decisions.ts`

```ts
export type DecisionOutcome = "correct" | "wrong" | "unanswered";
export type DecisionAnswers = Readonly<Record</* slot hour */ number, DecisionOutcome>>;

export const DECISION_BONUS = 5;

/** Applied inside engine.ts's hour loop; exported so engine.ts and its tests share one rule. */
export function decisionBonus(outcome: DecisionOutcome | undefined, meterBefore: number): number {
  if (meterBefore === 0 || outcome !== "correct") return 0;
  return Math.min(DECISION_BONUS, 100 - meterBefore);
}

export interface RunSummary { readonly hoursSurvived: number; readonly outcome: "zombified" | "dawn"; readonly finalMeter: number; }

/** Requirement 8.12: "+N hours", or "+N meter at dawn" when both reach Dawn with equal hours, else "+0 hours". */
export function quickThinkingGain(without: RunSummary, withAnswers: RunSummary): { kind: "hours" | "meter" | "none"; amount: number };
```

`decisionBonus` is a one-line pure function with an explicit unit test and is also called from `engine.ts`'s loop, so the rule exists in exactly one place.

### `src/sim/selection.ts`

As shown above: `seededSample`. Also exports `decisionSlotsFor(threat: ThreatId, schedule: DecisionScheduleEntry[]): number[]` (the ascending hours for one Threat) and `chooseDecisionQuestions(seed, threat, catalog): DecisionQuestion[]` / `chooseGoBagItems(seed, pool): { items: GoBagItem[]; decoys: DecoyItem[] }`, both built from `seededSample` plus the appropriate pool filter (`threat` or `"general"`).

### `src/sim/rating.ts`

```ts
export type StarRating = 0 | 1 | 2 | 3;
/** Pure; Requirement 11.2, 11.3. finalMeter 100 -> 3, 70-99 -> 2, 1-69 -> 1, else (zombified) -> 0. */
export function starRating(finalMeter: number, outcome: "zombified" | "dawn"): StarRating;
```

### `src/sim/badges.ts`

```ts
export type BadgeId = "firstDawn" | "threeStars" | "quickThinker" | "fullGoBag" | "beamFinder";
export interface MiniGameRecord { readonly goBag: { readonly packed: number; readonly total: number; readonly decoyGrabs: number } | null; readonly flashlightFound: boolean | null; }
/** Pure; Requirement 12.1-12.5. Takes the just-finished run's facts, returns the badges it newly earns. */
export function evaluateBadges(result: RunSummary, stars: StarRating, answers: DecisionAnswers, slots: number[], minigames: MiniGameRecord, alreadyEarned: ReadonlySet<BadgeId>): BadgeId[];
```

Each of the five rules (Requirement 12.1–12.5) is a one-line predicate over these inputs; `quickThinker` checks every slot in `slots` is `"correct"` in `answers`; `fullGoBag` checks `minigames.goBag?.packed === minigames.goBag?.total && decoyGrabs === 0`; `beamFinder` checks `minigames.flashlightFound === true`. Table-driven unit tests cover the five rules directly (Requirement 22.12 names this as a unit test, not a property).

### `src/data` additions

Following the existing `items.json`/`events.json`/`threats.json` pattern exactly (JSON + `assertCatalog` + `check`):

- **`decisions.json` → `decisions.loader.ts`**: validates each `DecisionQuestion` per Requirement 6.1–6.9: `id` unique; `threat` is a `ThreatId` or `"general"`; exactly three options with unique `id`s; `correctOptionId` is one of them; `promptKey`/`textKey`/`explanationKey` all exist in `en.json` (reusing the `hasString` pattern from `events.loader.ts`); `room` is a `StageRoomId` (cross-checked against `room-map.json`'s room enum, itself validated against a fixed `STAGE_ROOM_IDS` list); `sourceUrls` is non-empty, distinct, and every URL passes `isGuidanceUrl` (reusing `src/data/guidance.ts`, unchanged). A loader-level count check enforces "at least 3 per Threat and at least 3 `general`" (Requirement 6.5).
- **`decision-schedule.json` → `decision-schedule.loader.ts`**: validates, per Threat, 3 or 4 whole-number hours from 2 to 70 in strictly ascending order (Requirement 6.10), and that no hour collides with an `events.json` hour (cross-checked against the already-loaded `EventDefinition[]`, mirroring how `threats.loader.ts` already takes `events` as a parameter to cross-check `enablesEventIds`).
- **`go-bag-items.json` → `go-bag.loader.ts`**: a `kit` pool (≥10 entries, each with a `labelKey` and a `sourceUrl` that must be the Kit section's URL) and a `decoys` pool (≥4 entries, each with just a `labelKey`), validated the same way `items.json` validates `sourceUrl`.
- **`room-map.json` → `room-map.loader.ts`**: a fixed `STAGE_ROOM_IDS` list (`kitchen, garage, livingRoom, bedroom, bathroom, frontDoor, basement, yard`) and a map from every `EventDefinition.id` (cross-checked against the already-loaded events, Requirement 1.4) to one `StageRoomId`, plus the Decision_Catalog's own `room` field covers Decision_Questions (no separate map needed there, since each Decision_Question already names its room directly per Requirement 6.1).

`src/data/catalogs.ts`'s `Catalogs` interface gains `decisions`, `decisionSchedule`, `goBagPool` and `roomMap`, loaded the same way (`loadCatalogs` grows four more calls; `bundledCatalogs` is otherwise unchanged).

### `src/ui/components/stage.ts` (Night_Stage)

Replaces the flat `<ol class="cards">` of today's `night.ts` with a stage shell: a fixed-position Timeline bar, one focused Stage_Room `<div>` (cross-faded/slid per Requirement 1.10), and a single centered card mount point that always holds exactly one of {Event_Card, Decision_Card, Flashlight_Moment, Go_Bag_Game}. `night.ts`'s existing `eventCard()` function (today's full implementation) is reused unchanged as the Event_Card renderer inside the new mount point — this spec does not rewrite Event_Card markup, it relocates where it is mounted, so the existing `data-event`/`data-outcome`/`card-verdict`/`outcome` test ids (Requirement 20.9) keep working verbatim. The Next/Skip controls keep their existing ids (`next-hour`, `skip-night`) and fixed on-screen position (today's `night-controls` CSS class), satisfying Requirement 1.6's "keep Next and skip in the same position for the whole night" with no new mechanism.

`stage.ts` always reads the card to show next — and the Courage_Candle's and Timeline's values — from `Session.run.currentRun`, never from a cached list computed earlier (see "Live re-run" above): advancing to the next card means indexing into `currentRun.cardEvents`/`currentRun.decisionOutcomes` at the current position, and recording a Decision_Answer triggers the `runSimulation` call that replaces `currentRun` *before* the next card is looked up, so the card shown immediately after an answer is always drawn from the result that already includes that answer.

The Timeline is a `<ol role="list">` with one `<li>` per revealed Event_Card/Decision_Card, each carrying `data-event`/`data-outcome` (Event nodes only, Requirement 21.10 — Decision nodes carry no `data-event`) and an accessible name built from `t()` keys, matching the existing i18n-driven text pattern used throughout `night.ts` and `result.ts`.

### `src/ui/components/avatars.ts`, `ghost-guide.ts`, `candle.ts`

Each is a small render/update module in the same style as `src/ui/components/clock.ts` (today's Survival_Clock): a `render(container, ...)` that builds the DOM once and an `update(...)` that patches text/classes without rebuilding, matching the "patch only changed nodes" rule already stated in the main spec's design (`src/ui/app.ts`'s screen factories call `screen.update()` on every store change). `avatars.ts` draws each `SurvivorType`/`PetType` as inline SVG from `src/ui/svg/art.ts` (extended, following its existing pattern of exporting named SVG-builder functions); `candle.ts` reads `meterAfter` the same way `clock.ts` already reads `SimulationResult.finalMeter` for the Survival_Clock text — specifically `Session.run.currentRun`'s `meterAfter` for the card currently shown, so the candle always matches the latest re-run rather than the Baseline_Run.

### `src/ui/components/decision-card.ts`, `flashlight.ts`, `go-bag.ts`

New interludes, each following the existing `night.ts` focus/announce pattern (`heading.focus()`, `announce()` from `live-region.ts`, `matchMedia("(prefers-reduced-motion: reduce)")` check already used in `night.ts`'s `reduced()` helper). Countdown timers use `setInterval` gated by `document.visibilityState` (Requirement 7.14) and are skipped entirely when `Timer_Setting` is on or reduced motion is set (Requirement 7.11, 7.12), reusing the same boolean-gate style `night.ts` already uses for its enter animation.

### `src/ui/components/share-card.ts`

A pure-render function over already-computed data (`Household`, `RunSummary`, `StarRating`, `ThreatId`) that draws to an off-screen `<canvas>` and calls `canvas.toBlob()`; no new state, no network. Reuses `avatars.ts`'s SVG definitions rasterized via `Image`/`drawImage` from a data URL (an inline SVG string, never a network request), keeping Requirement 13.4's "0 network requests" true by construction — there is no `fetch`/`XMLHttpRequest` call anywhere in this module, which `tests/unit/privacy.test.ts`'s existing network-call scan (unchanged) already enforces for every file outside `src/services`.

### `src/ui/components/sound.ts`

Wraps the Web Audio API (`AudioContext`, created only inside a user-gesture handler per Requirement 14.3) or plays a short CC0 sample via `<audio>` from `/public/sounds/*` (own-origin only, matching the existing `fonts.css` same-origin pattern that `tests/unit/fonts.test.ts` already enforces for fonts — a parallel `tests/unit/sounds.test.ts` adds the same check for `public/sounds/`).

### `src/services/app-state.ts` (extended)

`AppState` gains two fields, validated the same way every other field already is in `checkState` (the `obj`/`bool`/`str`/`wholeNumber` helpers shown in the file are reused, not replaced):

```ts
interface AppState {
  // ...existing fields unchanged...
  readonly badges: ReadonlySet<BadgeId>; // stored as a sorted string[] on disk
  readonly settings: { readonly soundOn: boolean; readonly noTimer: boolean };
}
```

Following the file's own documented pattern for added fields ("a yes/no item missing from an older save... starts unchecked" — see `inventory()`'s handling of `BOOLEAN_ITEM_IDS`), `checkState` treats a missing `badges` or `settings` field as `{ badges: new Set(), settings: { soundOn: false, noTimer: false } }` rather than a validation failure (Requirement 12.10), by applying the same `undefined ? default : validate` pattern already used for `inventory.has`.

## Data Models

```ts
// src/sim/decisions.ts
export type DecisionOutcome = "correct" | "wrong" | "unanswered";
export type DecisionAnswers = Readonly<Record<number, DecisionOutcome>>; // keyed by Decision_Slot hour

// src/data/loaders/decisions.loader.ts
export const STAGE_ROOM_IDS = ["kitchen", "garage", "livingRoom", "bedroom", "bathroom", "frontDoor", "basement", "yard"] as const;
export type StageRoomId = (typeof STAGE_ROOM_IDS)[number];

export interface DecisionOption { readonly id: string; readonly textKey: string; }
export interface DecisionQuestion {
  readonly id: string;
  readonly threat: ThreatId | "general";
  readonly promptKey: string;
  readonly options: readonly [DecisionOption, DecisionOption, DecisionOption];
  readonly correctOptionId: string;
  readonly explanationKey: string;
  readonly room: StageRoomId;
  readonly sourceUrls: readonly string[]; // non-empty, distinct, every url isGuidanceUrl
}

// src/data/loaders/decision-schedule.loader.ts
export interface DecisionScheduleEntry { readonly threat: ThreatId; readonly hours: readonly number[]; } // 3-4 hours, 2..70, ascending

// src/data/loaders/go-bag.loader.ts
export interface GoBagItem { readonly id: string; readonly labelKey: string; readonly sourceUrl: string; } // sourceUrl is the Kit section URL
export interface DecoyItem { readonly id: string; readonly labelKey: string; }
export interface GoBagPool { readonly kit: readonly GoBagItem[]; readonly decoys: readonly DecoyItem[]; }

// src/data/loaders/room-map.loader.ts
export type RoomMap = Readonly<Record</* EventDefinition.id */ string, StageRoomId>>;

// src/sim/engine.ts (extended)
export interface SimulationResult {
  readonly finalMeter: number;
  readonly hoursSurvived: number;
  readonly outcome: "zombified" | "dawn";
  readonly cardEvents: readonly EventOutcome[];
  readonly allEvents: readonly EventOutcome[];
  /** New: every Decision_Slot of the chosen Threat at or before hoursSurvived, in hour order. */
  readonly decisionOutcomes: readonly DecisionSlotOutcome[];
}
export interface DecisionSlotOutcome {
  readonly hour: number;
  readonly questionId: string;
  readonly outcome: DecisionOutcome;
  readonly bonusApplied: number; // 0 or DECISION_BONUS
  readonly meterAfter: number;
}

// src/sim/rating.ts
export type StarRating = 0 | 1 | 2 | 3;

// src/sim/badges.ts
export type BadgeId = "firstDawn" | "threeStars" | "quickThinker" | "fullGoBag" | "beamFinder";

// src/services/app-state.ts (additions)
interface AppState {
  readonly badges: ReadonlySet<BadgeId>;
  readonly settings: { readonly soundOn: boolean; readonly noTimer: boolean };
}
```

`DecisionAnswers` is session-only (Requirement 8.14): it lives on `Session.run` in `src/ui/context.ts` (extended with `decisionAnswers: DecisionAnswers` next to the existing `applied`/`revealed` mutable fields), never passed to `store.setState`/`persistence.ts`, so it is excluded from `AppState` and therefore from `State_Export` by construction — the same reasoning the main spec design already uses for why `Seed` is not persisted as part of results.

`Session.run` also gains the two `SimulationResult`s the live re-run mechanism needs (see "Live re-run" above): `baselineRun: SimulationResult` (set once at night start with the all-unanswered map, immutable for the rest of the night) and `currentRun: SimulationResult` (replaced by a fresh `runSimulation` call every time `decisionAnswers` gains an entry). Neither is persisted — both are rebuilt from `household`/`inventory`/`plan`/`threat`/`seed`/`decisionAnswers` on reload exactly as `SimulationResult` already is today, so no new persisted shape is introduced.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: No-answers equivalence
For any valid `(household, inventory, plan, threat)` and any `DecisionAnswers` map in which every Decision_Slot is `"wrong"` or `"unanswered"`, `runSimulation` with that map produces a result equal in every field (except `storyVariantIndex`) to `runSimulation` called with no `DecisionAnswers` at all.
**Validates: Requirements 8.2, 22.5**

### Property 2: Decisions never change pass/fail or damage
For any valid input and any two `DecisionAnswers` maps, the `passed` and `roundedDamage` of every `EventOutcome` in `allEvents` are identical between the two runs; only `meterAfter` (and `decisionOutcomes`) may differ.
**Validates: Requirements 8.5, 22.4**

### Property 3: Decision_Bonus application and the zero floor
For any valid input and any `DecisionAnswers` map, every `DecisionSlotOutcome.bonusApplied` is `0` when the meter was `0` at that slot or the answer was not `"correct"`, and is otherwise `min(5, 100 - meterBefore)`; the meter is never raised above 100 and a correct answer at meter `0` never raises it off `0`.
**Validates: Requirements 8.3, 8.4, 8.9**

### Property 4: More correct answers never hurt (monotonicity in decisions)
For any valid input and any two `DecisionAnswers` maps `A` and `B` where `B` has `"correct"` at every slot where `A` has `"correct"`, plus possibly more, `runSimulation` with `B` yields `hoursSurvived >= ` and `finalMeter >= ` the result with `A`.
**Validates: Requirements 8.8, 22.1**

### Property 5: Seed invariance extends to Decision_Answers
For any valid input and any fixed `DecisionAnswers` map, any two seeds produce identical `hoursSurvived`, `finalMeter`, `outcome`, `allEvents` (pass/fail + damage) and `decisionOutcomes` (outcome + bonus), differing only in `storyVariantIndex` and in which `questionId` is chosen per slot.
**Validates: Requirements 8.6, 22.3**

### Property 6: Changing one slot leaves earlier hours unchanged
For any valid input and any two `DecisionAnswers` maps that differ at exactly one Decision_Slot hour `H`, every `EventOutcome` and `DecisionSlotOutcome` with an hour strictly less than `H` is identical between the two runs.
**Validates: Requirements 8.7, 22.7**

### Property 7: Existing engine properties hold for every fixed answer map
For any valid input and any fixed, valid `DecisionAnswers` map: `hoursSurvived` is an integer in `[0, 72]`; applying every Autopsy fix from the baseline run reaches `outcome === "dawn"` with every event passed; the Survival_Meter is always an integer in `[0, 100]`; and adding any one supply or Plan item never reduces `hoursSurvived`. (This is Properties 1, 2 and 4 of the main spec's design, each re-run with the answer map held fixed across the "before" and "after" comparison.)
**Validates: Requirements 8.10, 22.2, 22.4, 22.6**

### Property 8: Every shown source URL is in the guidance document
For any valid input, any seed and any `DecisionAnswers` map, every `sourceUrls` entry of every `DecisionQuestion` the night could present, and every `sourceUrls` entry of every reveal (the correct action and explanation shown), appears verbatim in `docs/official-guidance.md`.
**Validates: Requirements 6.6, 18.1, 22.9**

### Property 9: Seeded selection is deterministic and repeat-free
For any seed and any purpose/pool pair (Decision_Questions for a Threat, Go_Bag_Items, Decoy_Items), `seededSample` called twice with the same seed and purpose returns the same sequence of ids in the same order, and that sequence contains no duplicate id.
**Validates: Requirements 7.2, 10.3, 22.3**

### Property 10: Star_Rating thresholds
For any `finalMeter` in `[0, 100]` and any `outcome`, `starRating(finalMeter, outcome)` returns exactly `3` when `outcome === "dawn"` and `finalMeter === 100`; exactly `2` when `outcome === "dawn"` and `finalMeter` is in `[70, 99]`; exactly `1` when `outcome === "dawn"` and `finalMeter` is in `[1, 69]`; and exactly `0` when `outcome === "zombified"`.
**Validates: Requirements 11.2, 11.3, 22.8**

### Property 11: Extended export/import round trip
For any valid `AppState` that includes a `badges` set and `settings`, `importState(exportState(state))` deeply equals `state`, including `badges` and `settings`.
**Validates: Requirements 12.9, 22.9**

### Property 12: Presented cards match the final-answers run
For any valid input and any sequence of Decision_Answers recorded one at a time during a night (each possibly triggering a live re-run, per the "Live re-run" mechanism above), the sequence of cards the Night_Stage actually presents — in order, with the hours, outcomes and meter values shown — equals `cardEvents` (and the corresponding `decisionOutcomes`) of the single `runSimulation` call made with that night's complete, final `DecisionAnswers` map.
**Validates: Requirements 1.11, 8.2, 8.7**

**Property reflection**

Reviewed all eleven properties for redundancy before finalizing:

- Property 1 is a special case of Property 2 restricted to all-wrong/unanswered maps, but it asserts equality of the *entire result* against the no-answers call path (a different code path, not just a different answer map), which Property 2 does not cover. Kept both: Property 1 proves the omitted-argument path and the all-unanswered path coincide; Property 2 proves answers never leak into `scoring.ts`'s decisions regardless of which maps are compared.
- Property 4 (monotonicity across answer maps) and Property 7's monotonicity clause (adding a supply item, main spec Property 1, re-run with answers fixed) are stated over different varying dimensions (answer map vs. supply/plan item) and are not collapsible into one statement without losing clarity on which input is varying; kept separate.
- Property 9 generalizes what would otherwise be two near-identical properties ("Decision_Questions are seed-stable" and "Go_Bag_Items are seed-stable") into one statement about the shared `seededSample` function, per the reflection step's guidance on folding duplicate shapes.
- Property 6 (one-slot change leaves earlier hours alone) is not implied by Property 4 (monotonicity) or Property 2 (no pass/fail leakage): monotonicity only compares aggregate hours/meter, and Property 2 only compares per-event fields across *any* two maps, not specifically maps differing at one later slot. Kept separate as it tests a distinct ordering guarantee.
- Property 12 (presented cards match the final-answers run) is not subsumed by Property 6: Property 6 is a statement purely about `runSimulation`'s outputs for two fixed, complete maps, with no notion of a card sequence being assembled incrementally across several separate calls during a live night. Property 12 is the property that justifies the live re-run mechanism itself — it is the one that would fail if the Night_Stage ever kept presenting cards from a stale `currentRun` instead of re-reading after each answer. It is listed last and numbered 12, after the existing 1–11, to avoid renumbering any already-referenced property.
- No property was found testing the same fact twice; all twelve are kept.

## Error Handling

| Area | Failure | Handling |
|---|---|---|
| Decision/Schedule/Go-bag/Room-map catalog load | invalid/missing field, bad cross-reference (unknown room, unknown event id, hour collision with an Event) | `CatalogValidationError(catalogName, entryId, reason)` thrown once at startup, following the exact pattern of `src/data/loaders/validate.ts`; whole catalog rejected, app shows the existing "data failed to load" screen (Requirement 6.4, 1.4). |
| Decision_Card countdown | tab hidden mid-countdown | Countdown pauses via the `visibilitychange` listener and resumes on return; no answer is recorded while paused (Requirement 7.14). |
| Decision_Card countdown reaches 0 | no answer given | Recorded as `"unanswered"`, Survival_Meter unchanged, correct action revealed (Requirement 7.8). |
| Decision_Card | user activates Next while a card is pending | Recorded as `"unanswered"`; Next stays in its fixed position (Requirement 7.9), reusing the existing `night-controls` sticky-bar CSS. |
| Flashlight_Moment | fewer flashlights than survivors | No interlude is played at all; the scene stays nearly black and the Event_Card presents normally, with every text element kept at AA contrast on an opaque panel (Requirement 9.6, 9.10). |
| Flashlight_Moment / Go_Bag_Game | reduced motion or Timer_Setting on | Static/no-countdown fallback rendered instead of the timed interlude; both leave Inventory/Plan/Survival_Meter/Hours_Survived untouched either way (Requirement 9.8, 9.9, 10.12). |
| Share_Card | canvas/`toBlob` unavailable or throws | Text message shown, Result screen otherwise unchanged, no partial download offered (Requirement 13.7). |
| Sound | no Web Audio support, or `AudioContext` fails to start | Sound_Toggle shows "Sound unavailable" text and stays operable; no sound plays, nothing else breaks (Requirement 14.8). |
| Saved state | `badges` or `settings` missing (older save) | Treated as no Badges earned, sound off, timer on-by-default-off (per Requirement 12.10); not reported as unreadable, following the existing `inventory.has` missing-field precedent in `app-state.ts`. |
| Replay with Decision_Answers | engine throws (defensive only, same guard as the existing Replay error path) | Keeps prior result, shows the existing retryable error from `result.ts`'s `replayFailed` state; no new error path introduced. |

## Testing Strategy

- **Vitest unit tests** (`tests/unit`): one suite per new pure module — `sim/decisions.test.ts` (`decisionBonus` at the 100-cap and 0-floor boundaries, `quickThinkingGain`'s three display cases), `sim/selection.test.ts` (`seededSample` determinism and no-repeat on small fixed pools), `sim/rating.test.ts` (all four star bands plus the zombified case, table-driven), `sim/badges.test.ts` (all five badge rules, table-driven, matching the style already used by `tests/unit/sim/balance.test.ts`), `data/decisions.loader.test.ts` / `decision-schedule.loader.test.ts` / `go-bag.loader.test.ts` / `room-map.loader.test.ts` (each malformed-entry case rejects with the right catalog name and entry id, mirroring `events.loader.ts`'s existing test style), `services/app-state.test.ts` (extended: missing `badges`/`settings` default correctly, round trip with them present), `ui/sounds.test.ts` and an extension of `ui/fonts.test.ts`-style same-origin checks for `public/sounds/` and the new Display_Font (Griffy).
- **fast-check property tests** (`tests/property`), each mapped to a Correctness Property above and run with at least 100 cases (`RUNS = { numRuns: 300 }`, matching the existing `tests/property/simulation.test.ts` convention) — see Correctness Properties. Property 12's test generates a random sequence of per-slot answers, drives a small in-memory model of the live re-run loop (calling `runSimulation` once per answer, exactly as `stage.ts` would), collects the cards it would have presented, and asserts that list equals the single `runSimulation(..., finalAnswers).cardEvents`/`decisionOutcomes` — this exercises the re-run loop itself, not just the end-state engine call.
- **Contrast test** (`tests/unit/contrast.test.ts`, extended): the existing `PAIRS` table (foreground/background/minimum-ratio/usage tuples, checked against `tokens.css` custom properties) gains one row per new text/background pair introduced by the new palette and the Night_Stage's dark scenes (Courage_Candle text, Timeline node text, Ghost_Guide Speech_Bubble text, Decision_Card countdown text, Flashlight_Moment panel text), re-using the same `luminance`/`contrast` helpers already in the file — no new contrast-calculation code is written.
- **`@axe-core/playwright`**: added as a `devDependency` only in `package.json` (never imported from `src/`, matching Requirement 18.8), used from `tests/e2e/accessibility.spec.ts` (extended) to scan the Night_Stage in each state named by Requirement 17.7 (Event_Card, Decision_Card before/after answer, Flashlight_Moment, Go_Bag_Game and its report), the Result screen and the settings panel, asserting zero violations.
- **`tests/e2e/flows.spec.ts` updates**: the existing helpers (`addSurvivor`, `addPet`, `chooseThreat`, `playWholeNight`-style loops) are reused; the night-playing loop is extended to also click through any Decision_Card that appears (choosing an option or letting the countdown lapse, depending on the test), and new assertions cover: a correct/wrong/timed-out/unanswered Decision_Card changing or not changing the meter as expected; the Timer_Setting removing the countdown; the Flashlight_Moment with and without enough flashlights and with keyboard-only movement; the Go_Bag_Game played by keyboard with its report and the Supplies-screen deep link; the Result screen's Star_Rating, Quick_Thinking_Gain and Badge_Shelf; the Share_Card download; and the Sound_Toggle defaulting to off. Every existing assertion in `flows.spec.ts` that does not concern a changed behavior is left untouched, per Requirement 20.7's "update only where a criterion changed."
- **`tests/e2e/flows.spec.ts` live re-run assertions (new)**: two runs are played with the same Household/Inventory/Plan/Threat/Seed, diverging at exactly one Decision_Card — in one run the user answers it correctly, in the other the same card is answered wrong (or left to time out). The test asserts that the very next Event_Card's meter text and the Courage_Candle's "Courage N of 100" text in the correct-answer run read exactly 5 points higher than in the other run, with every other visible value on that next card (title, PASS/FAIL, damage) identical between the two runs — this is Property 3 and Property 12 made visible in the DOM rather than only checked against the engine directly. A second case uses a household and Threat combination (reusing the main spec's balance-target fixtures) where the Baseline_Run is zombified at a known early hour; the test answers the Decision_Slots before that hour correctly so the Decision_Bonus keeps the meter above 0 past the baseline death hour, and asserts the Night_Stage keeps presenting Event_Cards past that hour (no premature "Zombified" Timeline_Node, no premature Result screen) and that the Result screen it eventually reaches matches `Current_Run`'s own outcome, not the Baseline_Run's.
- **`tests/e2e/playtest.spec.ts`**: left passing unchanged (Requirement 20.8) — the Event_Card keeps its `card`/`data-event`/`data-outcome`/`outcome`/`card-verdict` markers and the Night screen keeps `next-hour`/`skip-night`/`start-night`/`cards`/`see-result`, because `stage.ts` mounts the existing `eventCard()` renderer rather than replacing it.
- **Privacy/network checks**: the existing `tests/unit/privacy.test.ts` network-call scan already covers every new `src/ui` file (it scans all of `src` outside `src/services`), so Share_Card, Sound and the Night_Stage are covered with no change to the test; a new assertion in `tests/e2e/privacy.spec.ts` (or an extension of it) verifies, via the existing `watchOutbound` helper in `tests/e2e/helpers.ts`, that playing a full night with Decision_Moments, the Flashlight_Moment and the Go_Bag_Game, and downloading a Share_Card, makes zero requests outside the app's own origin.
- **README / progress-log**: `README.md` gains a credit line for `@axe-core/playwright` (its license, MPL-2.0, read from the installed package metadata) and for every new font/image/sound asset per the Asset_Record; `docs/progress-log.md` records the devDependency addition and each task's Review_Pass count, per Requirement 18.9 and 19.4.

### Review_Pass process (Requirement 19)

Documented fully in `.kiro/steering/art-direction.md` (see Resolved decisions); summarized here for traceability: every task that changes the UI takes Playwright screenshots at 1280 px and 390 px wide for each changed screen state, compares them against the Art_Direction_File, and makes up to two refinement passes; a remaining difference after two passes is recorded in `docs/blockers.md` and the task continues. Screenshots are not committed (the existing `.gitignore` already excludes `.playwright-mcp/`; this spec's screenshots use the same ignored location).

## Phase/delivery plan

Mirrors Requirement 21 exactly, so the tasks document can follow it one-to-one:

1. **Shared foundation**: `.kiro/steering/art-direction.md`; the `product.md` "Visual identity" line change; extended Design_Tokens in `tokens.css`; the self-hosted Display_Font — **Griffy** (SIL Open Font License 1.1, via Google Fonts/`fontsource-griffy`), a wobbly hand-cut serif with spiral curls, playful and Halloween-appropriate with no dripping, melting or blood-like letterforms, satisfying the no-gore rule of Requirement 20.14 at the font-choice level — replacing "Special Elite" (Apache-2.0, retired per Requirement 15.5) with its license file and README credit, following the exact precedent of task 2.2 in the main spec (`fonts.css`, `tests/unit/fonts.test.ts` extended for the new font file); the Asset_Record; the main-spec `requirements.md`/`design.md`/test updates of Requirement 20 (the main spec's Requirement 12 wording already anticipates this — see Resolved decisions 3).
2. **Biggest wins**: Night_Stage + Timeline, Family_Avatars, Ghost_Guide, Courage_Candle, Decision_Catalog + Decision_Moments + engine scoring.
3. **Flashlight_Moment and Go_Bag_Game.**
4. **Star_Rating, Badges, Share_Card, Sound_Effects**, with the settings panel delivered alongside whichever of these needs it first (the Timer_Setting is needed starting with Decision_Moments in step 2, so the settings panel actually ships then, with Sound_Toggle wired in at step 4 — noted here because Requirement 16 does not fix an exact step, only "together with the first feature that needs it").

Each group keeps `npm run build`, `npm test` and `npm run test:e2e` green and Netlify-deployable, per Requirement 21.5, matching the existing phase-gating convention already used for the main spec's Phase 1/2/3 boundaries.

## Resolved decisions

1. **Decision_Bonus timing implementation**: extend the single existing hour-ordered loop in `runSimulation` rather than add a second pass, so Event evaluation order and Post_Death_Event bookkeeping (already covered by the main spec's Property 7) are untouched.
2. **Seeded selection**: one shared `seededSample` in `src/sim/selection.ts` built on the existing `xorshift32`/`hashString` primitives in `seed.ts`, used by both Decision_Question and Go_Bag_Item/Decoy_Item selection, rather than two separate pickers.
3. **Main spec text**: `.kiro/specs/zombie-ready/requirements.md` Requirement 12 already contains the haunted-house wording this spec's Requirement 20 calls for (confirmed by reading the file during design) — so Requirement 20's changes to `requirements.md` are a no-op/verification step, not new prose. `.kiro/specs/zombie-ready/design.md` and `.kiro/steering/product.md`, however, still describe the field-manual identity today and do need the update: `design.md`'s Overview, screen list and "Field manual / print" sections are edited to name the haunted-house identity and the Night_Stage in place of the plain Event_Card list, and `product.md`'s "Visual identity" line is changed to point at `.kiro/steering/art-direction.md`.
4. **Display_Font choice**: **Griffy** (SIL Open Font License 1.1), self-hosted as WOFF2 under `public/fonts/`, following the existing Atkinson Hyperlegible self-hosting precedent. Chosen over display faces that render letters as dripping, melting or blood-like (a recurring look in "spooky" display fonts) because Requirement 20.14 bars gore and graphic injury from all new text and art, and a font whose letterforms themselves read as dripping blood would violate that rule independent of what the letters spell. Griffy's hand-cut wobble and spiral curls read as playful-spooky without that imagery. Mystery Quest (also OFL, a rounded "spooky-cute" face) was considered as a fallback with the same no-gore property, to be used if Griffy proves too hard to read at the Stamped_Label sizes used in the main spec. Either choice keeps the same *license* and *hosting* constraints this design fixes.
5. **`@axe-core/playwright` license**: expected MPL-2.0, to be confirmed from installed package metadata at implementation time and recorded in the README exactly as worded in Requirement 18.9, matching how the main spec design already handles this same uncertainty for `vite-plugin-pwa`.
6. **No new runtime dependency**: every new effect (slides, squash-and-stretch, countdown rings, candle flicker) is built with CSS transitions/animations and the Web Animations API first; the MIT-licensed "motion" library is added only if those prove insufficient, per Requirement 18.6, and would be recorded in `docs/progress-log.md` and the README if used.

## Open questions

None. The exact Sound_Effect source (Web Audio synthesis vs. a specific CC0 pack) is an implementation-time choice within the constraints fixed above, not an open design question. The Display_Font is fixed above as Griffy, with Mystery Quest as a named fallback.
