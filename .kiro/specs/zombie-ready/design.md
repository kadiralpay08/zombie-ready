# Design Document

## Overview

Zombie-Ready is a static, framework-free (Vite + vanilla TypeScript) browser app. It plays a 72-hour zombie-outbreak simulation against a household's real supplies and plan, turns every failure into a sourced fix from `docs/official-guidance.md`, and lets the user fix-and-replay toward a "Dawn" result. Phase 1 delivers the full offline simulation loop, local persistence and a printable field manual, all in a cartoon haunted-house look. Phase 2 adds a real-world threat lookup (FEMA National Risk Index), live weather alerts (National Weather Service), link/QR sharing and offline (PWA) support. Phase 3 adds final accessibility/visual polish and an optional practice-timer feature ("Outbreak drill").

The design keeps a strict one-way dependency graph (`ui` → everything; pure code never imports `ui`) so the simulation, catalogs and network clients stay unit-testable without a DOM, per `.kiro/steering/structure.md` and `tech.md`.

All facts asserted below about external services and libraries were verified live during design (dates noted inline) rather than assumed, because `docs/official-guidance.md` and `docs/scenario-brief.md` only specify *content*, not wire formats or library behavior.

## Architecture

### Module layout

```
src/
  model/        household.ts, inventory.ts, plan.ts, threat.ts, units.ts   (pure, no DOM)
  sim/          engine.ts, scoring.ts, autopsy.ts, seed.ts                  (pure, no DOM)
  data/         events.json, items.json, threats.json, us-cities.json
                loaders/events.loader.ts, items.loader.ts, threats.loader.ts,
                cities.loader.ts, validate.ts                               (pure, no DOM)
  services/     fema-nri.ts, nws.ts, geolocation.ts, location-service.ts,
                share-codec.ts, persistence.ts, export-import.ts           (no DOM; persistence.ts
                                                                              wraps localStorage only,
                                                                              no document/window UI access)
  ui/           app.ts (shell/router), screens/*, components/*,
                live-region.ts, focus.ts, print.css, tokens.css, svg/*.ts
  i18n/         en.json
scripts/      build-us-cities.ts (one-time data prep, Node; not shipped)
tests/
  unit/         Vitest (model, sim, data loaders, services with mocks)
  property/     fast-check (sim properties, share codec round-trip)
  e2e/          Playwright (+ @axe-core/playwright in Phase 3)
```

This mirrors `structure.md` exactly. `persistence.ts` and `export-import.ts` live in `src/services` because they are not DOM code (they touch `localStorage`/`Blob`/`File`, not `document`); they contain **no** `document`/`window` UI references, satisfying Requirement 13 criterion 3's pure/DOM split ("code that does not reference `document`, `window` or any DOM type"). `localStorage` and `File`/`Blob` are Web APIs but not DOM types, so this placement is consistent with the rule as literally stated; this placement is confirmed under Resolved decisions (item 2). `scripts/` holds one-time data-prep code that may use Node APIs; it is not part of the shipped app and nothing under `src/` imports it.

### Pure/DOM boundary

- **Pure** (`model`, `sim`, `data`, `services`): deterministic, no `document`/`window`/DOM types, unit-testable in Node. `services` makes `fetch` calls (network, not DOM) and reads/writes `localStorage`.
- **DOM** (`ui`): the only place that touches `document`, renders HTML/SVG, manages focus, live regions, event listeners, and the service-worker registration call (`registerSW` from `virtual:pwa-register`, invoked from `src/ui/app.ts`).

### One-way dependency graph

```
ui  ──depends on──> model, sim, data, services, i18n
sim ──depends on──> model, data
services ──depends on──> model (for shaping payloads), data (none required)
data ──depends on──> model (for types only)
model ──depends on──> (nothing in src)
```

`model` is the dependency root. No pure module ever imports from `ui`.

```mermaid
graph TD
  UI[src/ui] --> MODEL[src/model]
  UI --> SIM[src/sim]
  UI --> DATA[src/data]
  UI --> SERVICES[src/services]
  UI --> I18N[src/i18n]
  SIM --> MODEL
  SIM --> DATA
  DATA --> MODEL
  SERVICES --> MODEL
```

### Runtime flow (Phase 1)

```mermaid
sequenceDiagram
  participant User
  participant UI as src/ui
  participant Persist as services/persistence
  participant Sim as sim/engine
  participant Data as data (catalogs)

  User->>UI: edit household, then choose threat, then edit inventory/plan
  UI->>Persist: save(state) (debounced, within 1s)
  UI->>Sim: run(household, inventory, plan, threat, seed)
  Sim->>Data: read events.json, items.json, threats.json (validated once at startup)
  Sim-->>UI: SimulationResult
  UI->>UI: render Survival_Clock / Event_Cards / Autopsy
  User->>UI: mark Fix done
  UI->>UI: apply fix to Inventory/Plan
  UI->>Sim: run(...) [Replay]
  Sim-->>UI: SimulationResult
  UI->>Persist: save(state)
```

### Runtime flow (Phase 2 location lookup)

```mermaid
sequenceDiagram
  participant UI
  participant LS as services/location-service
  participant FEMA as services/fema-nri
  participant NWS as services/nws

  Note over UI: Threat screen (city search or share-location)
  UI->>LS: lookup(lat, lon)
  LS->>FEMA: queryCounty(lat, lon)
  alt county found
    FEMA-->>LS: CountyResult (ratings)
    LS->>NWS: getActiveAlerts(lat, lon)
    NWS-->>LS: AlertsResult
    LS-->>UI: { county, threat, alerts }
  else no county / error
    FEMA-->>LS: NoCounty | FemaError
    LS-->>UI: { county: null, threat: null, alerts: not-fetched }
  end
```

## Components and Interfaces

### `src/model`

- `household.ts`: `Survivor`, `Pet`, `Household`, label-generation for unnamed survivors (`"<type> <n>"`, numbering unique per type among unnamed survivors), flag-coupling helper (`setMedicationRefrigerated` forces `takesMedication`).
- `inventory.ts`: `Inventory` keyed by item id, `WaterAmountGallons` branded type (full-precision number, never rounded in storage), count/boolean item helpers.
- `plan.ts`: `Plan` record with the 7 fixed boolean fields from Requirement 2 criterion 3.
- `threat.ts`: `ThreatId` union of the 8 threats.
- `units.ts`: `GALLONS_PER_LITER = 3.785411784`; `toDisplayWater(gallons, unit)` rounds only for display (nearest 0.1); `fromDisplayWater` parses user input back into gallons without inventing precision beyond what whole-number/0.1 input allows.

### `src/sim`

- `engine.ts`: `runSimulation(household, inventory, plan, threat, seed?) -> SimulationResult`. Pure function, no I/O.
- `scoring.ts`: per-event damage computation (tiered rules, proportional water rule, evacuation per-item rule), rounding (`roundHalfUp`).
- `autopsy.ts`: builds `AutopsyEntry[]` from `SimulationResult.allEvents`, sorts by damage desc / hour asc / catalog-order asc, and for each entry lists only the Missing_Parts of its fix (`missingParts` in `fixes.ts`) with tailored quantities from household size and the 3-day scenario (water via `Water_Need`, flashlights and blankets one per survivor, food 3 days).
- `seed.ts`: deterministic PRNG (xorshift32 seeded from a string/number) used only to index into each event's `storyVariants` array; never read by `scoring.ts`.

#### Evaluation order and rules

1. `Survival_Meter` starts at 100. `Hours_Survived` is undefined until death or hour 72.
2. Events are evaluated in ascending `hour`, and in `Event_Catalog` array order for ties (Requirement 8.6).
3. For each event where `appliesWhen(household, threat)` holds:
   - Evaluate `passes(household, inventory, plan)`. If true: damage = 0, outcome = pass.
   - If false: compute `rawDamage` per the event's `damageRule` (flat, tiered, proportional-water, or per-missing-item-evacuation), multiply by `threatModifier(threat, event.id)` (a multiplier) or substitute the threat's fixed override damage when the Threat_Catalog specifies one for that event (e.g. wildfire's Bad-air becomes a fixed 25, not 10×multiplier), then round half-up to the nearest integer (`Math.floor(x + 0.5)` for non-negative x, which matches "halves round up").
   - If the meter is still above 0 *before* this event: this is a **live event**. Subtract `min(roundedDamage, meter)` is not needed — floor is enforced separately (see below); `Survival_Meter = max(0, Survival_Meter - roundedDamage)`. If the result is 0, record `Hours_Survived = event.hour`, flip to `Zombified`, and every event considered from this point on is a `Post_Death_Event`.
   - If the meter was already 0 before this event (i.e., we are past the death hour): this is a `Post_Death_Event`. Its pass/fail and rounded damage are still computed and recorded (for the Autopsy), but `Survival_Meter`, `Hours_Survived`, and the `Event_Cards` list are **not** touched.
4. If the meter is still above 0 after the hour-72 event, result is `Dawn`, `Hours_Survived = 72`.
5. `SimulationResult.cardEvents` = the ordered sub-list of applicable events up to and including the death event (or all applicable events, if Dawn). `SimulationResult.allEvents` = every applicable event with its computed outcome, used for the Autopsy (includes Post_Death_Events).
6. `Seed` only selects a story variant from `event.passStoryKeys` (passed hour) or `event.storyKeys` (failed hour); it is never consulted by `scoring.ts`, so outcomes are seed-invariant (Requirement 8.5, 4.12).

#### Tiered and proportional damage

- "Lights out" (flashlights): tiers evaluated highest-damage-first per Requirement 8.9 — `10` if zero flashlights, else `5` if `flashlights < survivors OR !extraBatteries`, else `0`.
- "Dinner in the dark": `20` if `daysOfFood < 3`, else `10` if `!canOpener`, else `0`.
- "The taps run dry": `damage = 35 * (1 - min(have, need) / need)` before threat modifier/rounding, `need = Water_Need`, `have = inventory.waterGallons`. When `have >= need`, damage is exactly 0 (not just rounds to 0).
- "Evacuation order": count missing among {go-bag, local maps, cash, important documents, `plan.carHalfFull`} plus, when `household.pets.length > 0`, {`plan.petFriendlyDestination`, item `pet-food-water`}. `damage = min(25, 5 * missingCount)`, then threat modifier, then rounding.

`Water_Need = survivors.length * 1 gallon * 3`. Pets never add to `Water_Need` (guidance gives no pet water quantity, so the app invents none — Requirement 2's glossary and Requirement 10.4).

#### Why applying every Autopsy fix reaches Dawn

Every event's `passes()` predicate is monotonic in the inputs the matching Fix changes: a Fix only ever increases a count, flips a boolean to true, or (for medication/device fixes) records a confirmation that the predicate treats as "satisfied." No Fix decreases any other item's value. Because `scoring.ts` computes `rawDamage` as a non-increasing function of `passes()` becoming true (flat rules drop to 0; tiered rules drop to their lowest tier or 0; the water rule drops to 0 once `have >= need`; the evacuation rule drops by 5 per item fixed), applying every listed Fix drives every event's damage to 0. Zero total damage across all 72 hours leaves the meter at 100, which is `> 0` at hour 72, i.e. Dawn (Requirement 8.15). This is also the basis for the monotonicity property (Requirement 13.4) and the "every fix ⇒ Dawn" property (Requirement 13.7).

### `src/data`

Each catalog is a JSON file plus a loader that validates shape and cross-references at load time (Requirement 8.16, 8.18):

- `items.json` → `ItemCatalogEntry[]`: `{ id, labelKey, kind: "count" | "boolean", sourceUrl, guidanceSection }`. Loader checks: `id` unique, `labelKey` exists in `en.json`, `sourceUrl` is one of the source URLs extracted from `docs/official-guidance.md`'s section headers (`## Kit (url)`, `## Plan (url)`, etc. — the loader parses these headers from the guidance file at build/test time via a small guidance-index generator script, or, to avoid a runtime dependency on markdown parsing, the index is hand-maintained as `src/data/guidance-index.json` and checked by a Vitest test that re-derives it from the `.md` file and diffs). The chosen mechanism is the hand-maintained index plus the diff test (Resolved decisions, item 3).
- `events.json` → `EventDefinition[]`: `{ id, hour, appliesWhen, requirement, damageRule, threatModifiers, storyKeys: string[] /* failed hour */, passStoryKeys: string[] /* passed hour */, realLifeLineKey, realLifeSourceUrls: string[], fix: { textKey, sourceUrls: string[], actions } }`. `appliesWhen` and `requirement`/`damageRule` are not raw code in JSON; they are tagged union discriminants (e.g. `{ "kind": "flat", "amount": 10 }`, `{ "kind": "tiered", "tiers": [...] }`, `{ "kind": "proportionalWater" }`, `{ "kind": "evacuationItems" }`) that `scoring.ts` interprets, keeping `data` declarative and `sim` the only place with evaluation logic.
- `threats.json` → `ThreatCatalogEntry[]`: per-threat list of `{ eventId, multiplier }` or `{ eventId, fixedDamage }` overrides, plus the two threat-specific applicability flags (earthquake/hurricane/tornado/flood/power-outage enable "Hiss in the kitchen"; wildfire/earthquake/power-outage enable "Bad air") and the flood-specific extra real-life sentence appended to the evacuation card.
- `us-cities.json` (Phase 2) → compact city file, built only from the 2020 Census Gazetteer national places file. It holds every incorporated place and CDP of the 50 states and DC (about 31,000 rows). There is no population field and no ranking. It is generated once by `scripts/build-us-cities.ts` and the output is committed; the script itself is not shipped. No loader validation beyond a Vitest schema check, since it is build-time data, not user input.
  - **Source (verified live):** `2020_Gaz_place_national.zip` (about 1.2 MB) at `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2020_Gazetteer/`. It holds one tab-delimited text file with columns `USPS, GEOID, ANSICODE, NAME, LSAD, FUNCSTAT, ALAND, AWATER, ALAND_SQMI, AWATER_SQMI, INTPTLAT, INTPTLONG` and lists incorporated places and CDPs alike (for example `Ahuimanu CDP`, `LSAD 57`). The Gazetteer is the only source: the P.L. 94-171 state files (about 2 GB in total) and the Census Data API (it needs a key) are not used, because the list is no longer ranked by population.
  - **Hawaii check (done during design):** the Hawaii Gazetteer file contains `Urban Honolulu CDP` (GEOID `1571550`) and `East Honolulu CDP` (`1506290`), so both are in the list. A Vitest test asserts that Urban Honolulu (HI, `1571550`) is present.
  - **Scope:** 50 states and DC. Rows are kept when `USPS` is one of the 51 codes (AL, AK, AZ, ..., WY, DC). Puerto Rico and other territories are excluded.
  - **Build step:** run with plain Node (`node scripts/build-us-cities.ts`). Node 26 runs TypeScript directly, so there is no `tsx`. The script uses erasable TypeScript syntax only (no enums, namespaces or parameter properties) and explicit `.ts` import extensions. It (1) downloads the zip into a git-ignored cache folder (`.cache/`) unless the cached file exists, (2) reads the single text entry with a minimal zip reader built on `node:zlib`, (3) parses the rows, (4) keeps rows whose `USPS` is one of the 51 codes, (5) maps each row to a compact entry with the legal-area suffix (for example "city", "CDP") removed from the display name, (6) sorts by name, then state, then GEOID (all ascending, case-insensitive for name) so the output is stable, and (7) writes `src/data/us-cities.json`. The parse, filter, map and zip-reading steps are pure functions exported from the script's module, so Vitest tests them on small fixtures.
  - **Compact format and size:** one object `{ "v": 1, "fields": ["name","state","lat","lon","geoid"], "rows": [["Urban Honolulu","HI",21.3318,-157.8454,"1571550"], ...] }`. Rows are arrays (no repeated keys), latitude and longitude are rounded to 4 decimals (the NWS request uses 4 decimals too) and GEOID stays a string to keep its leading zero. At about 52 bytes per row, 31,000 rows come to roughly 1.6 MB raw and roughly 0.4 to 0.5 MB gzipped. The loader turns rows into `CityEntry` objects after loading.
  - **Loading and offline decision:** the file is not part of the critical path. `cities.loader.ts` loads it with a dynamic `import()` (its own chunk, Vite parses large JSON with `JSON.parse`) the first time the Threat screen shows the city search, so the first screen never waits for it. The Service_Worker precaches that chunk with the other static assets so the city search works offline. Workbox precaches files up to 2 MiB by default, so the PWA config sets `maximumFileSizeToCacheInBytes` to 4 MiB to keep a margin if the file grows.
  - **Search order:** `searchCities(text)` is case-insensitive and returns at most 10 entries in three groups: names equal to the text, then names that start with the text, then other names that contain it. Each group is sorted by name, then state, then GEOID. A linear scan over about 31,000 rows fits the 200 ms budget.
- `validate.ts`: shared `assertCatalog(name, entries, predicate)` that throws `CatalogValidationError(catalogName, entryId, reason)` on first failure; the app-level loader wraps all three catalog loads and surfaces one combined "could not load game data" screen with the specific error in the console/test output, satisfying "reject the whole catalog... fail with an error that names the invalid catalog and entry" (Requirement 8.16).

### `src/services`

#### FEMA client (`fema-nri.ts`)

Verified live against the production endpoint on the day of this design (see citation):

- Endpoint: `https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/National_Risk_Index_Counties/FeatureServer/0/query`.
- Request params exactly as Requirement 15.1 specifies: `geometry={lon},{lat}`, `geometryType=esriGeometryPoint`, `inSR=4326`, `spatialRel=esriSpatialRelIntersects`, `returnGeometry=false`, `f=json`, plus `outFields=COUNTY,STATE,HRCN_RISKR,TRND_RISKR,IFLD_RISKR,CFLD_RISKR,WFIR_RISKR,ERQK_RISKR,WNTW_RISKR,CWAV_RISKR,ISTM_RISKR,HWAV_RISKR` (Requirement 15.2; `COUNTY`/`STATE` added for display per 15.9). A live query for a Travis County, TX point returned `{"COUNTY":"Travis","STATE":"Texas","HRCN_RISKR":"Relatively Low","TRND_RISKR":"Very High","IFLD_RISKR":"Relatively High","CFLD_RISKR":"Not Applicable", ...}` confirming field names and that unrated hazards come back as strings like `"Not Applicable"`, not null, for this layer (loader must still treat null/missing defensively per 15.6).
- A query for a point in the UK (`51.5, -0.12`) returned `"features":[]` with HTTP 200 — this is the "no county" case (not an HTTP error), confirming Requirement 15.10's "no county feature" path is a normal empty-features response, not a request failure.
- Field mapping (Requirement 15.3, as written): `hurricane→[HRCN_RISKR]`, `tornado→[TRND_RISKR]`, `flood→[IFLD_RISKR, CFLD_RISKR]`, `wildfire→[WFIR_RISKR]`, `earthquake→[ERQK_RISKR]`, `winterStorm→[WNTW_RISKR, CWAV_RISKR, ISTM_RISKR]`, `heatWave→[HWAV_RISKR]`. A threat that maps to several fields uses the highest rating among them (Requirement 15.4).
- Rating rank (highest→lowest): `"Very High" > "Relatively High" > "Relatively Moderate" > "Relatively Low" > "Very Low"`; `"No Rating"`, `"Not Applicable"`, `"Insufficient Data"`, `null`, and missing are all "not rated" and excluded (15.5, 15.6).
- Tie-break order when multiple threats share the top rating: `hurricane, tornado, flood, wildfire, earthquake, winterStorm, heatWave` (15.8) — note this list has 7 entries; `powerOutage` is never returned by FEMA lookup and is reachable only via manual selection (consistent with the brief, which gives power outage "no changes" and no FEMA field).
- Typed error union: `type FemaError = { kind: "network" } | { kind: "status", httpStatus: number } | { kind: "parse" } | { kind: "timeout" }`, each with a `message`. 8-second timeout via `AbortController` (15.11).
- `queryCounty(lat, lon): Promise<FemaResult>` where `FemaResult = { county: CountyRatings } | { county: null } | { error: FemaError }`.

#### NWS client (`nws.ts`)

Verified live on the day of this design:

- Endpoint: `https://api.weather.gov/alerts/active?point={lat},{lon}` (lat/lon rounded to ≤4 decimals per Requirement 16.1). A live call for `30.2672,-97.7431` returned HTTP 200, `Content-Type: application/geo+json`, with an empty `features` array at call time (no active Austin-area alerts at that moment) — confirming the response shape is GeoJSON `FeatureCollection` with `properties.event`, `properties.headline`, `properties.effective`, `properties.onset`, `properties.ends`/`properties.expires`.
- The request is a plain `GET` made with `fetch(url, { signal })` and **no custom headers at all**. Browsers do not let page code set `User-Agent`, and any custom header would turn the request into a CORS preflight that the NWS API may not answer. The NWS API needs no API key. The client sends only the URL (latitude and longitude, per Requirement 19.2) and the browser's default headers.
- Event mapping: `{ event: string, headline: string, effectiveStart: string /* ISO */, effectiveEnd: string | null }[]`, capped/display-capped at 50 in the UI layer (16.2) while the client itself returns the full parsed list (UI decides the "Showing 50 of N" text).
- Typed error union mirrors FEMA's: `network | status | parse | timeout`, 8-second timeout (16.4).
- `getActiveAlerts(lat, lon): Promise<NwsResult>` where `NwsResult = { alerts: Alert[] } | { error: NwsError }`.

#### Location service (`location-service.ts`)

Implements the FEMA-first-then-NWS sequencing (14.6, 15.10, 16.1, 16.5–16.7, 20.3):

```
async function lookup(lat, lon): Promise<LocationLookupResult> {
  const fema = await femaClient.queryCounty(lat, lon)
  if ('error' in fema) return { fema: { error: fema.error }, nws: 'not-called' }
  if (fema.county === null) return { fema: { county: null }, nws: 'not-called' }
  const nws = await nwsClient.getActiveAlerts(lat, lon)
  return { fema: { county: fema.county }, nws }
}
```

`nws: 'not-called'` is a distinct tag (not just omission) so the UI/tests can assert zero NWS calls (Requirement 14.6, 14.7, 20.3). Geolocation itself (`geolocation.ts`) wraps `navigator.geolocation.getCurrentPosition` with a 10-second timeout, translating permission-denied, timeout and unsupported into the text-message states required by 14.8/14.9; it is the one file under `services` that references a browser Web API (`navigator`) rather than a DOM type, which is consistent with `structure.md`'s "no DOM access" rule (navigator is not part of the DOM tree).

#### Share codec (`share-codec.ts`)

- `encodeShare(plan: Plan): string` — serializes a versioned payload `{ v: 1, plan }` (Plan only, no Inventory per 17.1/17.3) to JSON, then to a URL-fragment-safe string via `encodeURIComponent` of a base64url encoding (not raw JSON, to stay within URL-fragment-safe characters and to keep the 2,000-character budget tight). Throws/returns an error result if the encoded length exceeds 2,000 characters (17.1).
- `decodeShare(fragment: string): Plan | DecodeError` — reverses the encoding, validates the `v` field, rejects fragments over 2,000 characters or that fail to parse/validate (17.5), round-trips exactly for any valid Plan whose encoded form fits the budget (17.6, Requirement 20.4's fast-check property).
- The `v` field future-proofs format changes; `decodeShare` only accepts `v === 1` in Phase 2.

#### Persistence & export/import (`persistence.ts`, `export-import.ts`)

- `AppState` (see Data Models) is saved as one JSON blob under a single `localStorage` key, versioned (`{ v: 1, ... }`), written within 1 second of any change via a debounced writer (9.1). Read failures (parse error, schema validation failure) return a `RestoreError` so the UI can show "saved data could not be read" without touching the stored bytes (9.4); absence of the key is a distinct, silent "empty state" case (9.3).
- `exportState(state): Blob` / `importState(file): Promise<AppState | ImportError>`, with `ImportError` naming the first problem found (not parseable, wrong shape, out-of-range value, or >5 MB) per 9.8. Round-trip equality (9.9) follows directly from both functions sharing the same schema/validator as `persistence.ts`.

### `src/ui`

Framework-free state management: a single mutable `AppState` object held in `app.ts`, with a minimal pub/sub (`subscribe(listener)`, `notify()`) so screens re-render on state change. No virtual DOM; each screen module exposes `render(container, state)` and `update(state)` functions that patch only the DOM nodes that depend on changed fields (survival clock, event card list, autopsy list), keeping re-renders fast enough for the 100 ms clock-update budget (2.8) without a framework.

**Screens / navigation** (single-page, hash-free internal router to keep Share_Link fragments free for the Plan payload):
1. Household (Survivors/Pets) → 2. Threat (manual picker in Phase 1; in Phase 2 the city search, share-location and Zombie Radio live on this same screen) → 3. Supplies & Plan (with live Survival_Clock) → 4. The Night (Event_Card player) → 5. Result + Autopsy → 6. Field Manual (print view). The Threat screen comes before Supplies & Plan because the Survival_Clock needs a chosen Threat to apply its modifiers. Phase 2 adds a Zombie Radio panel on the Threat screen and a Share panel reachable from Result/Field-Manual.

```mermaid
graph LR
  H[1. Household] --> T[2. Threat]
  T --> S[3. Supplies and Plan]
  S --> N[4. The Night]
  N --> R[5. Result and Autopsy]
  R --> F[6. Field Manual]
  R -. Replay after Fix .-> R
```

**Gating**: the Supplies & Plan screen and the start-night action both need a chosen Threat (3.3, 3.4). The Supplies & Plan nav item is disabled, with a text message stating that a Threat is required, until a Threat is chosen, so the Survival_Clock never has to show a result without modifiers. The start-night action additionally needs at least one Survivor (1.7). Each disabled state shows its own text message and clears within 1 second of the condition being met. Choosing or changing the Threat re-runs the simulation, so returning to Supplies & Plan shows the clock for the new Threat (3.2). When a saved state is restored with no Threat, the App opens on Household and the Supplies & Plan item stays disabled. Focus moves to the new screen's heading on each navigation step. Phase 3 adds an Outbreak Drill screen reachable from Field Manual, gated as the last nav item.

**Live regions & focus**: one persistent `aria-live="polite"` region (`live-region.ts`) used for Survival_Clock announcements (2.9), Event_Card announcements (4.5), Replay deltas (6.7), Zombie Radio updates (16.9), copy confirmations (17.7/17.8). Validation errors move focus to the message/first invalid field (11.10) via a `focusError(el)` helper that also sets `tabindex="-1"` on non-focusable error containers when needed.

**Event-card player**: iterates `SimulationResult.cardEvents`; each card mounts with a CSS class driven transition that is skipped entirely (duration 0, no `requestAnimationFrame` steps) when `matchMedia('(prefers-reduced-motion: reduce)')` matches (4.7, 21.2). A "Skip" button (reachable by Tab, operates on `click`/`Enter`/`Space`) immediately renders the final `SimulationResult` (identical object already computed — the engine runs once per Household/Inventory/Plan/Threat combination; the player is purely a presentation delay over an already-known result) (4.8).

**Night screen (Night_Stage)**: the Night screen is the Night_Stage of the game-feel spec (4.15). It is a cartoon haunted house at night with the Event_Cards inside it. Scene_Elements (house, fog, Ghost_Guide, Family_Avatars) are decorative, `aria-hidden="true"` and motionless under reduced motion (12.4, 12.11), and may appear inside functional components (12.14). Decision_Answers and their scoring belong to the game-feel spec. Skipping gives the result of a night with every Decision_Slot unanswered (4.8).

**Survival clock**: text + Stamped_Label + Zombie_Illustration (zombified variant while `<72`, dawn variant at `72`), shown on the Supplies & Plan screen (which is reachable only once a Threat is chosen) and recomputed on every Inventory/Plan/Threat change by re-running `runSimulation` (cheap — one pass over ≤19 events) and announced once per change via the live region (2.8, 2.9, 12.5).

**Autopsy**: a checklist (`<ul role="list">` of `<li>` each containing a native checkbox) sorted per 5.7; entries whose source event is after the death hour get the literal label text "would have got you later" (5.10) with no such label on cards that were presented. Checking a Fix toggles the Inventory/Plan field it maps to and triggers Replay (6.1, 6.2); a "DONE" Stamped_Label appears once checked (12.7).

**Replay delta**: `formatChange(previous, next)` on a `RunSummary` (`hoursSurvived`, `outcome`, `finalMeter`, `totalDamage`): always `"+N hours"`/`"-N hours"`/`"+0 hours"`, and when the hours are unchanged also `"+N meter at dawn"` (both runs at Dawn) or `"N less damage overall"` (still zombified), per 6.3–6.5; the Survival_Clock shows the same text for about 2.5 s on every item change, announced via live region (6.7); a failed replay (engine throw — should not happen given pure/validated catalogs, but guarded) keeps the prior result and shows a retry-capable error (6.8).

**Field manual / print**: a dedicated print stylesheet (`print.css`, loaded via `media="print"` or toggled print-only class) hides all interactive controls and decorative SVG (`display: none` in print media) per 7.6, forces black-on-white with ≥10pt body text (7.5), and renders Shopping_List URLs as visible text nodes, not just `href` (7.8).

**Share & QR (Phase 2)**: Share screen calls `encodeShare`, builds `${location.origin}${location.pathname}#${encoded}`, renders a QR code client-side (see Data/Services below) with an `alt`/accessible-name equal to the full link text (17.9), and a copy button using `navigator.clipboard.writeText` with a textarea+manual-select fallback shown as selectable text on failure (17.8).

**Zombie radio (Phase 2)**: pure presentation over `NwsResult`; distinct text states for "offline", "US-only (no county)", "FEMA failed", "NWS failed w/ retry", "0 alerts", "N alerts" exactly per Requirement 16.

**Outbreak drill (Phase 3, optional, last item)**: a timer screen listing the Guidance_Doc Plan-section items (sourced from the same guidance index used by `items.json`'s validation, read as plain strings — not reusing the Plan boolean model, since the drill is about rehearsing, not toggling inventory flags) with per-item "mark practiced" buttons recording elapsed seconds; screen-reader timer announcements throttled to once per 60 seconds via a `setInterval`-gated announcer (22.9).

## Data Models

```ts
// src/model/household.ts
type SurvivorType = "adult" | "teen" | "child" | "infant" | "olderAdult";
type SurvivorFlag =
  | "wearsGlassesOrContacts"
  | "takesMedication"
  | "medicationNeedsRefrigeration"
  | "usesPoweredMedicalDevice";

interface Survivor {
  id: string;
  type: SurvivorType;
  name: string | null; // trimmed, 1–50 chars, or null (no name)
  flags: Record<SurvivorFlag, boolean>;
}

type PetType = "dog" | "cat" | "other";
interface Pet {
  id: string;
  type: PetType;
}

interface Household {
  survivors: Survivor[];
  pets: Pet[];
}

// src/model/inventory.ts
type WaterGallons = number; // full precision, US gallons, never rounded in storage
interface Inventory {
  waterGallons: WaterGallons;
  flashlights: number;
  daysOfFood: number;
  blankets: number;
  // every other catalog item id -> boolean
  [itemId: string]: boolean | number;
}

// src/model/plan.ts
interface Plan {
  familyMeetingPlace: boolean;
  outOfAreaContact: boolean;   // "out-of-state contact in your communication plan"
  emergencyAlertsOn: boolean;
  knowsShutoffs: boolean;      // found and tagged the main water shut-off valve, knows how to turn off the gas at the outside main valve
  carHalfFull: boolean;
  petFriendlyDestination: boolean;
  coDetectorsEveryLevel: boolean;
}

// src/model/threat.ts
type ThreatId =
  | "hurricane" | "tornado" | "flood" | "wildfire"
  | "earthquake" | "winterStorm" | "heatWave" | "powerOutage";

// src/data (catalog shapes)
type DamageRule =
  | { kind: "flat"; amount: number }
  | { kind: "tiered"; tiers: { conditionId: string; amount: number }[] } // highest amount first
  | { kind: "proportionalWater"; maxAmount: 35 }
  | { kind: "evacuationItems"; perItem: 5; cap: 25 };

interface EventDefinition {
  id: string;
  hour: number; // 0..72
  appliesWhenId: string; // resolved by a small predicate registry in sim/engine.ts
  requirementId: string; // resolved by a predicate registry in sim/engine.ts
  damageRule: DamageRule;
  storyKeys: string[];      // failed-hour variants, 1..280 chars each; empty only for Dawn
  passStoryKeys: string[];  // passed-hour variants, so a PASS card never describes a failure
  realLifeLineKey: string;  // i18n key
  realLifeSourceUrls: string[]; // one per Guidance_Doc section the line draws on, distinct
  fix: { textKey: string; sourceUrls: string[]; actions: FixAction[] }; // actions may carry onlyIf: "pets" | "refrigeratedMedication"
}

interface ThreatModifier {
  eventId: string;
  multiplier?: number;
  fixedDamage?: number; // overrides, not multiplies, when present
}
interface ThreatCatalogEntry {
  threatId: ThreatId;
  modifiers: ThreatModifier[];
  enablesEventIds: string[]; // e.g. "hiss-in-the-kitchen", "bad-air"
  extraRealLifeLineKeys?: Record<string, string>; // e.g. flood's evacuation addendum
}

interface ItemCatalogEntry {
  id: string;
  labelKey: string;
  kind: "count" | "boolean";
  sourceUrl: string;
  guidanceSection: "Kit" | "Plan" | "Power outages" | "Safety skills" | "Evacuation";
}

// src/sim/engine.ts (results)
interface EventOutcome {
  eventId: string;
  hour: number;
  passed: boolean;
  roundedDamage: number; // 0..100
  meterAfter: number;    // 0..100, unchanged value for Post_Death_Events
  isPostDeath: boolean;
  storyVariantIndex: number;
}

interface SimulationResult {
  finalMeter: number;          // 0..100
  hoursSurvived: number;       // 0..72
  outcome: "zombified" | "dawn";
  cardEvents: EventOutcome[];  // presented as Event_Cards (excludes Post_Death_Events)
  allEvents: EventOutcome[];   // includes Post_Death_Events, used for Autopsy
}

interface AutopsyEntry {
  eventId: string;
  hour: number;
  roundedDamage: number;
  fixTextKey: string;
  fixSourceUrls: string[];
  missing: MissingPart[]; // only what the household lacks: an item, a plan item, flashlights/blankets per survivor, food days, or Water_Need
  wouldHaveGotYouLater: boolean; // true for Post_Death_Events
  doneViaConfirmation: boolean;  // true for medication/device fixes
}

// Persisted / export state
interface AppState {
  v: 1;
  household: Household;
  inventory: Inventory;
  plan: Plan;
  threat: ThreatId | null;
  unitSystem: "us" | "metric";
  lastResult?: { hoursSurvived: number }; // for Replay delta across reloads
}

// Share payload (Phase 2) — Plan only, no Inventory
interface SharePayload {
  v: 1;
  plan: Plan;
}

// Phase 2 city list: every place (incorporated places and CDPs) of the 50 states and DC from the 2020 Gazetteer,
// generated by scripts/build-us-cities.ts; stored on disk as compact rows, expanded to this shape by the loader
interface CityEntry {
  name: string;      // 1..100 chars, Gazetteer name without the legal-area suffix (e.g. "Urban Honolulu")
  state: string;      // 2-letter USPS code
  lat: number;         // -90..90
  lon: number;         // -180..180
  geoid: string;
}

// Phase 2 FEMA / NWS results
type HazardRating =
  | "Very High" | "Relatively High" | "Relatively Moderate"
  | "Relatively Low" | "Very Low" | "No Rating" | "Not Applicable" | "Insufficient Data";

interface CountyRatings {
  county: string;
  state: string;
  ratingsByThreat: Partial<Record<ThreatId, HazardRating>>; // powerOutage absent (no FEMA field)
}

type FemaError =
  | { kind: "network"; message: string }
  | { kind: "status"; httpStatus: number; message: string }
  | { kind: "parse"; message: string }
  | { kind: "timeout"; message: string };

type FemaResult =
  | { county: CountyRatings }
  | { county: null }
  | { error: FemaError };

interface NwsAlert {
  event: string;
  headline: string;
  effectiveStart: string; // ISO 8601
  effectiveEnd: string | null;
}
type NwsError =
  | { kind: "network"; message: string }
  | { kind: "status"; httpStatus: number; message: string }
  | { kind: "parse"; message: string }
  | { kind: "timeout"; message: string };
type NwsResult = { alerts: NwsAlert[] } | { error: NwsError };
```

## Error Handling

| Area | Failure | Handling |
|---|---|---|
| Catalog load (startup) | invalid/missing field in `events.json`/`items.json`/`threats.json` | `CatalogValidationError(catalogName, entryId, reason)` thrown once at startup; whole catalog rejected (no partial data); app shows one blocking "data failed to load" screen; message includes catalog + entry id for debugging/tests (8.16). |
| Form input (Survivor/Pet/Supplies/Plan) | invalid type/range/length | Value rejected, last valid value retained, inline text message naming field + accepted range, focus moved to the field for AT users (1.9, 2.5, 11.10). |
| Flag coupling | user tries to clear "takes medication" while "needs refrigeration" set | Both flags forced to stay set; inline explanatory message (1.8). |
| Storage read | parse/schema failure | Start empty state, leave stored bytes untouched, show "saved data could not be read" message (9.4). |
| Storage read | key absent | Start empty state silently (9.3). |
| Storage write | quota exceeded / write throws | Keep in-memory state, show "changes were not saved" message (9.5). |
| Import | not parseable / wrong shape / out-of-range / >5 MB | Keep current state, show first-problem message (9.8). |
| Replay | engine throws (defensive only — should not happen with validated catalogs) | Keep Fix marked done, keep previous result, show retryable error (6.8). |
| Navigation | user tries to open Supplies & Plan (or start the night) with no Threat chosen | Nav item/action disabled with a text message that a Threat is required; focus stays put; message clears within 1 second of choosing a Threat (3.3, 3.4). |
| Geolocation | permission denied | Message + manual threat choice + city search remain available (14.8). |
| Geolocation | timeout (>10s) / unavailable | Same fallback, different message (14.9). |
| FEMA | no county (empty `features`) | Manual threat choice offered, "US only" message, NWS not called (14.10/15.10). |
| FEMA | county found, all fields unrated | Manual threat choice offered, "no county rating available" message; NWS *is* still called because a county exists (15.10). |
| FEMA | network / non-2xx / malformed JSON / >8s | Typed error returned; manual threat choice offered; message shown; NWS not called (15.11, 16.6). |
| NWS | network / non-2xx / malformed JSON / >8s | Typed error; Zombie Radio shows "could not load" + retry; previous alert list (if any) retained (16.4). |
| NWS | offline (`navigator.onLine === false` or `fetch` network error consistent with offline) | "needs an internet connection" message; no request sent (16.7; also 18.3 for the broader offline rule). |
| Share decode | fragment malformed or >2000 chars | Fragment ignored, stored Plan unchanged, "link could not be read" message (17.5). |
| Clipboard copy | `navigator.clipboard.writeText` rejects/unavailable | Link shown as selectable text, failure announced in live region (17.8). |
| Service worker | precache fails | SW leaves app in online mode, "offline use unavailable" message (18.6). |
| Service worker | update ready | Non-blocking reload notice via `onNeedRefresh` callback; current version and in-memory input kept until user reloads (18.4). |

## Testing Strategy

- **Vitest unit tests** (`tests/unit`): one suite per pure module — `model` (label generation, flag coupling, unit conversion), `sim` (each damage rule in isolation, Post_Death_Event bookkeeping, meter floor), `data` loaders (valid catalog passes, each kind of invalid entry fails with the right error shape), `services` with `fetch` mocked (FEMA request params/field-mapping/ranking/ties/not-rated/empty/timeout/malformed per 20.1; NWS alerts/empty/non-success/timeout per 20.2; `location-service` call-count assertions per 20.3; a mock-`fetch` test that the NWS request is a plain GET made with no custom headers, asserting the `fetch` init object has no `headers` key and the request carries no `User-Agent`), `scripts/build-us-cities.ts` pure steps (read the zip entry, parse the tab-delimited Gazetteer rows, filter to the 50 states and DC by USPS code, map to compact entries with the suffix removed, sort by name then state then GEOID) against small fixtures that include a CDP row, `share-codec` unit round-trips, `persistence`/`export-import` schema and failure-path tests.
- **fast-check property tests** (`tests/property`), each mapped to a Requirement 13/20 quality gate — see Correctness Properties below; run ≥100 cases each as required.
- **Playwright e2e** (`tests/e2e`): unprepared-family-zombified, fully-prepared-family-dawn, wallet-card count = survivor count, "would have got you later" labelling with no card shown (13.13–13.16); a navigation-order test (Household → Threat → Supplies & Plan → Night → Result → Field Manual; Supplies & Plan and start-night disabled with a text message until a Threat is chosen, and the Survival_Clock on Supplies & Plan reflecting the chosen Threat's modifiers); Phase 2 adds mocked-FEMA/NWS city-selection flow on the Threat screen and an online-then-offline-reload smoke test (20.5, 20.6); Phase 3 adds an `@axe-core/playwright` scan per main screen including the drill screen, and an Outbreak-drill practiced/not-practiced assertion (23.1, 23.2).
- **City-list test** (Phase 2, 14.1, `tests/unit`): loads `src/data/us-cities.json` and asserts the schema version and field list, name 1–100 characters, 2-letter state from the 51 allowed codes, latitude -90..90, longitude -180..180, unique GEOIDs, no population field, and that `Urban Honolulu` (GEOID `1571550`, state `HI`) is present, which is a CDP and so also proves CDPs are included. There is no check for an exact entry count or for population order. A search test covers the three-group ordering (exact, starts with, contains), the sort by name then state, the 10-result cap and the no-match case.
- **README credits** (13.18, 14.12): the data-source list credits one city-list source, "US Census Bureau 2020 Gazetteer, public domain", plus FEMA National Risk Index and National Weather Service data, and lists `scripts/build-us-cities.ts` as the tool that builds the city list.
- **Balance-target tests** (13.12): encode the three Scenario_Brief balance targets as fixed-input Vitest assertions. The fixture household is exactly the brief's: 2 adults and 2 children (4 survivors) plus 1 dog (1 pet), so `Water_Need = 4 × 1 gal × 3 days = 12 gal`. Hand-computed expectations (hurricane; rounding half up; modifiers only on Evacuation and Generator):
  - **Nothing prepared:** meter 100 → 90 (hour 0, The warning, 10) → 75 (hour 1, Scattered, 15) → 65 (hour 3, Lights out, no flashlight, 10) → 55 (hour 6, Phone at 4%, 10) → 35 (hour 10, Dinner in the dark, under 3 days of food, 20) → 0 at hour 14 (The taps run dry, `35 × (1 − 0/12) = 35`). Zombified at **hour 14**, inside the required [13, 15]. The hungry baby does not apply (no infant). Water damage is 35 for any household size when nothing is stored, so the result does not depend on the survivor count.
  - **Every Fix applied:** all damage 0, meter 100, Dawn at hour 72.
  - **Only water, food and flashlights (12 gal, 3 days of food, 4 flashlights, no batteries, no can opener, same household, hurricane):** hour 0 −10, hour 1 −15, hour 3 −5 (flashlights for everyone, no extra batteries), hour 6 −10, hour 10 −10 (enough food, no manual can opener), hour 14 0 (water have 12 ≥ need 12), hour 18 −10, hour 30 −15 (Hiss in the kitchen applies to hurricane), leaving 25 after hour 30. Hour 36 Evacuation: missing go-bag, local maps, cash, documents, car half full, pet-friendly destination and pet food/water = 7 items, `min(25, 5 × 7) = 25`, `25 × 1.3 = 32.5`, rounded half up to 33, so the meter hits 0. Zombified at **hour 36**, inside the required [24, 72]. The test asserts the exact hour and the requirement's range.
- **CI gating**: `npm test`, `npm run test:e2e`, `npm run build` must each exit 0; `npm run build` fails (non-zero, no output) on any `tsc --strict` error (13.1, 13.2).

## Correctness Properties

### Property 1: Monotonicity
For any valid `(household, inventory, plan, threat)` and any single supply/Plan item increased, `hoursSurvived` after is `>=` before.
**Validates: Requirements 8.14, 13.4**

### Property 2: Bounded result
`hoursSurvived` is an integer in `[0, 72]` for any valid input.
**Validates: Requirements 8.13, 13.5**

### Property 3: Seed invariance
For identical inputs, any two seeds produce identical `hoursSurvived`, `allEvents` (pass/fail + damage), `cardEvents`, and `outcome`.
**Validates: Requirements 4.12, 8.5, 13.6**

### Property 4: Full-fix convergence
Applying every Autopsy fix (including every Post_Death_Event's fix) to any outcome yields `hoursSurvived === 72` and `outcome === "dawn"`.
**Validates: Requirements 8.15, 13.7**

### Property 5: Fix traceability
Every failed event in an Autopsy (including Post_Death_Events) has a fix whose `sourceUrl` appears verbatim in `docs/official-guidance.md`.
**Validates: Requirements 8.18, 10.1, 13.8**

### Property 6: Water need invariants
For 1–20 survivors and any pet count, `Water_Need === survivors * 1 * 3` gallons, unaffected by pet count; converting `unitSystem` back and forth any number of times leaves the stored gallons value exactly (bitwise/float-equal) unchanged.
**Validates: Requirements 2.4, 13.9**

### Property 7: Damage/meter bounds
Every event's post-threat-modifier damage is an integer, rounded half-up; the meter is always an integer in `[0, 100]`; Post_Death_Events never change `hoursSurvived`.
**Validates: Requirements 8.7, 8.11, 8.19, 13.10**

### Property 8: Export/import round-trip
For any valid `AppState`, `importState(exportState(state))` deeply equals `state`.
**Validates: Requirements 9.9, 13.11**

### Property 9: Share round-trip
For any valid `Plan` whose encoded form is ≤2000 characters, `decodeShare(encodeShare(plan))` deeply equals the original `Plan`.
**Validates: Requirements 17.6, 20.4**

### Property 10: FEMA rating ranking is a total, tie-broken order
For any set of rated/unrated fields, the chosen highest-rated threat is deterministic and ties resolve by the fixed order `hurricane, tornado, flood, wildfire, earthquake, winterStorm, heatWave`.
**Validates: Requirements 15.5, 15.8, 20.1**

### Property 11: NWS called iff county found
`location-service.lookup` calls the NWS client exactly once when FEMA returns a county, and zero times for no-county, network error, non-success, malformed response, or timeout.
**Validates: Requirements 14.6, 15.10, 16.5, 16.6, 20.3**

## Phase plan

- **Phase 1** (Requirements 1–13): household/supplies/plan forms, manual threat choice, event-card night player, result + autopsy, fix + replay, field manual/print, simulation engine + catalogs, localStorage persistence + export/import, safety/branding copy, accessibility/privacy baseline, haunted-house visual identity, and the Phase 1 test suite (unit, property, e2e, balance targets). Fully usable and deployable standalone — no network calls at all.
- **Phase 2** (Requirements 14–20): adds `scripts/build-us-cities.ts` and its committed output `src/data/us-cities.json` (every place of the 50 states and DC from the 2020 Gazetteer, CDPs included, no population data, lazy-loaded and precached) + city search on the Threat screen, `services/geolocation.ts`, `services/fema-nri.ts`, `services/nws.ts`, `services/location-service.ts`, Zombie Radio UI, `services/share-codec.ts` + Share UI + QR rendering, `vite-plugin-pwa` integration (manifest + service worker + update prompt), and its own test suite layered on top of Phase 1's (Phase 1 tests must still pass, 20.7). Deployable standalone: if FEMA/NWS/geolocation are unavailable or the user never opts in, the app behaves exactly as Phase 1.
- **Phase 3** (Requirements 21–23): axe-clean accessibility pass on every screen, responsive scroll-width check across 320–1920px, print contrast verification, SVG-failure resilience, and the optional Outbreak Drill as the final feature, implemented only after Phase 1 and 2 are complete/tested/deployable and with zero Phase 1/2 requirement depending on it. Its own test suite (e2e drill flow, axe scans) layers on top of Phases 1–2 without weakening them.

Each phase keeps `npm run build`, `npm test`, and `npm run test:e2e` green and Netlify-deployable on its own, per Requirement 13.17/20.7/23.3.

## Playtest fixes (after the Phase 1 checkpoint)

These changes came from using the app through Playwright MCP with four households. No damage value changed.

- **Survival_Clock always visible:** `supplies.ts` places the clock in an `aside` inside a grid. At 64rem and wider it is a sticky panel beside the list; below that it is a fixed compact bar at the bottom (tape and art hidden), with `scroll-padding-bottom` so a focused control is never hidden behind it. `components/clock.ts` shows the change ("Change: +6 hours") for 2.5 s using `formatChange` and announces it.
- **The night:** each revealed card is scrolled into view (smooth, or instant under reduced motion) and its heading receives focus. Next and Skip sit in a fixed bottom bar that is hidden when the night ends.
- **Items that cannot apply are hidden:** `src/model/applicability.ts` (`itemApplies`) hides pet items with no pets, infant supplies with no infant, glasses items when nobody wears them, the prescription-supply confirmation with no daily medication, the refrigerated-medicine plan with no refrigerated medication, and the device plan with no powered device. Saved values are untouched. The shopping list uses the same function.
- **Passing stories:** every event has `passStoryKeys`; Dawn has only those. The engine picks the variant from the list that matches the outcome.
- **Capitalized labels:** `fillStory` capitalizes a generated label where `{name}` starts a sentence; `labelOf(..., sentenceStart)` does the same for the household list, wallet cards and the plan page.
- **Only what is missing:** `missingParts(input, event)` returns the fix actions that are not yet satisfied; the autopsy shows them under "Still missing:".
- **Replay change:** see `formatChange` above.
- **Favicon:** `public/favicon.svg`, an original cartoon ghost.
- **Several source links:** real-life lines and fixes carry `sourceUrls` lists; the loader rejects an empty list, a non-guidance URL or a duplicate. Pairs: the warning (Kit, Plan), scattered (Plan, Evacuation), lights out (Power outages, Kit), hiss in the kitchen fix (Safety skills, Kit), evacuation order fix (Evacuation, Kit), medicine check (Kit, Power outages).
- **Wording from the guidance:** "out-of-state contact in your communication plan"; no "spare supply" (the medicine check passes with `medicationPlanConfirmed`, plus `refrigeratedMedicinePlanConfirmed` when medication needs refrigeration, and its fix follows the Power outages medication steps); the shut-off plan item follows Safety skills, and the hiss fix includes that only a qualified professional can turn the gas back on; staying clean asks for soap, hand sanitizer and disinfecting wipes.
- **Older saves:** a yes/no item missing from a saved state is read as unchecked.
- **Tests:** `tests/e2e/playtest.spec.ts` (one test per fix, including that a focused control stays above the narrow clock bar and that Next does not move), `tests/unit/model/applicability.test.ts`, `tests/unit/ui/format.test.ts`, a property that every autopsy entry lists at least one part the household truly lacks, and multiple-source checks in `tests/unit/data/events.test.ts`.

## Resolved decisions

1. **Winter storm and heat wave fields (Requirement 15.3)**: winter storm uses the highest rating among WNTW, CWAV and ISTM; heat wave uses HWAV.
2. **`persistence.ts` and `export-import.ts`** stay in `src/services`. They use `localStorage`/`Blob`/`File`, which are Web APIs and not DOM types.
3. **Guidance-URL cross-reference**: a hand-maintained `src/data/guidance-index.json` (one entry per `## Section (url)` heading) plus a Vitest test that re-derives the index from `docs/official-guidance.md` and diffs it.
4. **Design tokens / palette**: the haunted-house look replaces the earlier field-manual identity. The palette (deep night blues, ghost greens and purples, and candle-amber warm light for helpful things) and the shape, motion and font rules live in `.kiro/steering/art-direction.md`, and the tokens in `src/ui/styles/tokens.css`. The printed field manual stays black on white. Exact hex values may change during implementation only if each text/background pair is re-checked against WCAG 2.1 AA (at least 4.5:1 for normal text) with the same contrast calculation.
5. **Fonts**: a friendly display font (Griffy, with Mystery Quest as fallback) for headings and Stamped_Labels, and Atkinson Hyperlegible (SIL Open Font License 1.1) for body text. All are OFL, self-hosted, listed in `docs/assets.md` and credited in the README with name and license (Requirements 12.2, 12.9, 12.13). Special Elite is retired.
6. **QR library**: `qrcode-generator` (MIT).
7. **`vite-plugin-pwa`**: Node on the development machine is v26, so use the latest `vite-plugin-pwa`; do not pin an older version.
8. **City-list build pipeline**: a committed `scripts/build-us-cities.ts` (one-time data prep, plain `node scripts/build-us-cities.ts` on Node 26, erasable TypeScript syntax only, explicit `.ts` import extensions, not shipped) builds `src/data/us-cities.json` from the 2020 Gazetteer national places file only. The file is a compact array format of roughly 31,000 rows (about 1.6 MB raw, 0.4 to 0.5 MB gzipped), loaded lazily and precached with a raised Workbox size limit. `scripts/` is added to `.kiro/steering/structure.md`.
9. **CDPs are included** in the city list because the Gazetteer lists them next to incorporated places, so places such as Urban Honolulu, HI (GEOID 1571550) are covered. There is no population ranking and no population data.
10. **Screen order**: Household → Threat → Supplies & Plan → The Night → Result + Autopsy → Field Manual. The manual Threat picker is in Phase 1; the Phase 2 city/location lookup lives on the same Threat screen.
11. **NWS request**: a plain GET with no custom headers (no `User-Agent`), so there is no CORS preflight.
12. **Territories are out of the city list**: the City_List covers the 50 states and DC only, filtered by USPS state code. Puerto Rico and other territories are excluded.
13. **Supplies & Plan is gated on a chosen Threat**: the nav item stays disabled with a text message that a Threat is required, so the live Survival_Clock always has modifiers to apply. Requirements 2.10 and 3.3 to 3.7 state this.
14. **Partly-prepared balance test uses hurricane**: the water/food/flashlights family is tested in a hurricane (Zombified at hour 36).

## Open questions

None. The earlier questions are resolved (see Resolved decisions 12 to 14).

