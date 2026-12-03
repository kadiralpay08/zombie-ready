# Implementation Plan: Game-feel

## Overview

The design uses TypeScript, so all tasks use TypeScript (strict mode, Vite, Vitest, fast-check, Playwright). Tasks follow Requirement 21: shared foundation first, then the biggest visual and fun wins (Night_Stage, Family_Avatars, Ghost_Guide, Courage_Candle, Decision_Moments), then the Flashlight_Moment and Go_Bag_Game, then Star_Rating, Badges, Share_Card and Sound_Effects.

Rules that apply to every task:

- Keep `npm run build`, `npm test` and `npm run test:e2e` green after each task. Existing tests and the playtest fixes in `tests/e2e/playtest.spec.ts` must keep passing unchanged, except where a criterion explicitly changed (Requirement 20.7, 20.8).
- Keep the Event_Card markers (`card`, h3, `data-event`, `data-outcome`, test ids `outcome` and `card-verdict`) and the Night screen ids (`next-hour`, `skip-night`, `start-night`, `cards`, `see-result`) (Requirement 20.9).
- Pure logic goes in `src/model`, `src/sim`, `src/data`. DOM, canvas, audio and scene code goes only in `src/ui`. Every user-facing string goes in `src/i18n/en.json`. Safety advice traces to `docs/official-guidance.md` with its source URL.
- **Review_Pass (every UI task, Requirement 19, 21.6):** take Playwright screenshots of every changed screen state at 1280 px and 390 px wide, store them in the git-ignored `.playwright-mcp/` folder, compare them with `.kiro/steering/art-direction.md`, and fix differences, layout, contrast or overflow problems in up to two refinement passes. If a difference remains after two passes, record it in `docs/blockers.md` and continue. Record the pass count and result in `docs/progress-log.md`.

## Tasks

- [x] 1. Shared foundation
  - [x] 1.1 Write the art-direction steering file and update `product.md`
    - Create `.kiro/steering/art-direction.md`: palette (ghost greens and purples on deep night blues, warm candle and flashlight light), rounded shape language, squash-and-stretch durations (600 ms or less), fog and light treatment, Display_Font and body-font rules, Ghost_Guide "Wick" name and description, Display_Font selection criterion (a friendly face with no dripping, melting or blood-like letterforms, to honor the no-gore rule; Griffy first, Mystery Quest as fallback), Family_Avatar style, originality rules, dark-scene accessibility rules, and the Review_Pass process (widths 1280 and 390, maximum two refinement passes, screenshots stored in `.playwright-mcp/`)
    - Change the "Visual identity" line of `.kiro/steering/product.md` to point to the art-direction file and drop the field-manual wording
    - Confirm `.gitignore` excludes `.playwright-mcp/`
    - _Requirements: 4.10, 15.1, 15.2, 19.5, 19.6_

  - [x] 1.2 Add the new Design_Tokens and the self-hosted Display_Font
    - Extend `src/ui/styles/tokens.css` with the new palette, type scale (including the Display_Font), spacing, radii, shadows and motion durations
    - Add **Griffy** (SIL Open Font License 1.1) as the Display_Font, self-hosted as WOFF2 in `public/fonts/` with its license file, wire it in `fonts.css`, and use it for headings and Stamped_Labels; keep Atkinson Hyperlegible for body text
    - Griffy must read as a friendly, hand-cut face with no dripping, melting or blood-like letterforms (no-gore rule). If it proves too hard to read at Stamped_Label sizes, use **Mystery Quest** (also OFL) as the fallback with the same criterion and record the switch in `docs/progress-log.md`
    - Remove Special Elite (font file, license file, references) and update `tests/unit/fonts.test.ts` for the Griffy font file (or the Mystery Quest fallback), its license file, same-origin loading and the retired font
    - Credit the font and its license in `README.md` and the Asset_Record
    - _Requirements: 15.3, 15.4, 15.5, 15.6, 15.8_

  - [x] 1.3 Add `@axe-core/playwright`, the Asset_Record and credits
    - Install `@axe-core/playwright` as a devDependency only (never imported from `src/`); read its license from the installed package metadata
    - Create the Asset_Record (`docs/assets.md`) listing each shipped font, image and sound with name, author, license and source URL; list the Display_Font and Atkinson Hyperlegible
    - Record what the library is and why it was added in `docs/progress-log.md`; credit it with its license in `README.md`
    - _Requirements: 15.8, 18.6, 18.8, 18.9, 20.2_

  - [x] 1.4 Update the main spec documents
    - Reword in place in `.kiro/specs/zombie-ready/requirements.md`: Requirement 12 (haunted-house look replaces the field-manual identity; Scene_Elements allowed, decorative ones hidden from screen readers and motionless under reduced motion; OFL, CC0 and CC-BY assets allowed), criterion 13.18 (README lists every library, font, image, sound and data source with its license), and Requirement 4 criterion 8 (skipping gives the result with every Decision_Slot unanswered)
    - Add new criteria at the end without shifting numbers: 12.14 (Family_Avatars and Ghost_Guide may appear inside functional components) and 4.15 (the Night screen is the Night_Stage of the game-feel spec; Decision_Answers belong to that spec)
    - Update `.kiro/specs/zombie-ready/design.md` to describe the haunted-house look and the Night_Stage in place of the field-manual identity
    - Run `validate_spec_format` on the edited spec documents
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6_

  - [x] 1.5 Update the contrast test for the new palette
    - Extend the `PAIRS` table in `tests/unit/contrast.test.ts` with every new text and background pair (Courage_Candle text, Timeline node text, Speech_Bubble text, countdown text, dark-scene panel text, focus indicator at 3:1), using the existing helpers
    - Change existing pairs only where the palette changed
    - _Requirements: 17.3, 20.7_

- [x] 2. Night_Stage and Timeline
  - [x] 2.1 Add the Room_Map data and loader
    - Create `src/data/room-map.json`, `src/data/loaders/room-map.loader.ts` with `STAGE_ROOM_IDS` and `StageRoomId`, assigning every Event one room (kitchen for "Hiss in the kitchen", garage for "The generator in the garage")
    - Fail loudly with an error naming the Room_Map and the entry if an Event is missing or a room is unknown
    - Extend `src/data/catalogs.ts` to load it; add room-name strings to `en.json`
    - _Requirements: 1.3, 1.4_

  - [x]* 2.2 Write unit tests for the Room_Map loader
    - Test missing Event, unknown room, and the kitchen and garage assignments; errors name the catalog and entry
    - _Requirements: 1.3, 1.4, 22.10_

  - [x] 2.3 Build the Night_Stage shell and Timeline
    - Create `src/ui/components/stage.ts` and extend `src/ui/screens/night.ts` to host it: full-viewport home cross-section as decorative inline SVG (empty text alternative), one focused Stage_Room with a slide of 600 ms or less (instant cut under reduced motion), one centered card mount that shows only the current card
    - Reuse the existing `eventCard()` renderer unchanged; keep Next and skip in a fixed position; move focus to the card heading; Enter or Space on the heading or stage advances once (ignore auto-repeat), and leave Enter or Space to other focused controls
    - Timeline `<ol>` with Timeline_Nodes: PASS or FAIL text and icon, `aria-current="step"` with a non-color marker, accessible name with hour, title and outcome, `data-event` and `data-outcome` on Event nodes, "Hour N of 72", "Zombified" node with nothing after it, fitting 390 px with nodes at least 12 px wide
    - Keep the same cards, order and outcomes as today; add all strings to `en.json`; add styles using Design_Tokens only
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 1.1, 1.2, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 2.1, 2.2, 2.4, 2.5, 2.6, 2.7, 2.8, 15.3, 15.13, 17.9, 17.10, 19.1, 19.2, 19.3, 19.4_

  - [x]* 2.4 Write e2e tests for the Night_Stage and Timeline
    - Test stage fills the viewport, one card at a time, key handling, focus on heading, no horizontal scroll at 390 px and 320 px, Timeline text and attributes
    - _Requirements: 1.1, 1.5, 1.6, 1.7, 1.9, 2.2, 2.5, 2.8, 17.10_

- [x] 3. Family_Avatars
  - [x] 3.1 Draw and wire the Family_Avatars
    - Extend `src/ui/svg/art.ts` with original inline SVG avatars: distinct silhouettes for adult, teen, child, infant, older adult, dog, cat and other pet; reaction states idle, cheer, wince, shrug, zombified (silly, no gore) and celebrate with a rising sun; zombie variants
    - Create `src/ui/components/avatars.ts` (render once, patch on update): show at most 8 with "+N more", visible name or label under each, `aria-hidden="true"`, reactions on Event pass or fail (and, later, on Decision answers) read from the session's `currentRun` (the latest run), squash-and-stretch of 600 ms or less with a gentle idle bob, no motion under reduced motion
    - Integrate into the Night_Stage and the Result screen; add labels to `en.json`
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 15.14, 17.5, 19.1, 19.2, 19.3, 19.4_

  - [x]* 3.2 Write unit tests for avatars
    - Test one avatar per member, "+N more" over 8, `aria-hidden`, visible labels, distinct SVG per type, no reaction motion class under reduced motion
    - _Requirements: 3.1, 3.2, 3.3, 3.9, 3.10, 3.11_

- [x] 4. Ghost_Guide
  - [x] 4.1 Draw the Ghost_Guide and its Speech_Bubble
    - Add an original lantern-ghost "Wick" SVG to `src/ui/svg/art.ts`; create `src/ui/components/ghost-guide.ts` with expressions for cheer, wince and neutral, `aria-hidden="true"`, real-text Speech_Bubble of 1 to 120 characters
    - Add outcome-specific line lists (pass, fail, zombified, and decision correct, wrong, unanswered) to `en.json`; any hint or advice comes only from the Guidance_Doc and shows a link to every source section
    - Announce the bubble together with the card announcement as one message in the polite live region; no motion under reduced motion
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 4.1, 4.2, 4.3, 4.5, 4.6, 4.7, 4.8, 4.9, 15.14, 17.2, 17.9, 18.1, 19.1, 19.2, 19.3, 19.4_

  - [x]* 4.2 Write unit tests for the Ghost_Guide
    - Test bubble length bounds for every line in `en.json`, outcome line selection, `aria-hidden`, single combined announcement
    - _Requirements: 4.2, 4.7, 4.8_

- [x] 5. Courage_Candle
  - [x] 5.1 Build the Courage_Candle
    - Create `src/ui/components/candle.ts`: height proportional to the Survival_Meter, always-visible text "Courage N of 100" as accessible name, "-N" for about 2.5 s on damage, "+N" on restored points, flicker and "Low" at 30 or below and above 0, "Out" at 0, no animation or flicker under reduced motion
    - Mount in the Night_Stage next to the Timeline; read the meter from the `meterAfter` of the card shown in the session's `currentRun` (the latest run, never a cached Baseline_Run value); add strings to `en.json`
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 17.5, 19.1, 19.2, 19.3, 19.4_

  - [x]* 5.2 Write unit tests for the Courage_Candle
    - Test height ratio at 0, 30, 31 and 100, text forms, "Low" and "Out" conditions, reduced-motion behavior
    - _Requirements: 5.1, 5.2, 5.5, 5.6, 5.7_

- [x] 6. Restyle the whole app
  - [x] 6.1 Apply the haunted-house look to the remaining screens
    - Restyle the Household, Threat, Supplies and Plan, Result with Autopsy and Field Manual screens with the new tokens, Display_Font and Scene_Elements; keep the Survival_Clock, Stamped_Labels, torn-page and duct-tape accents where they fit; keep the Autopsy and Field Manual readable
    - Make the Field Manual print black on white with no Scene_Element, Family_Avatar or Ghost_Guide; keep the Unofficial_Notice visible without scrolling where required
    - Run the Review_Pass at 1280 px and 390 px for every restyled screen and record it
    - _Requirements: 15.9, 15.10, 15.11, 15.13, 18.3, 19.1, 19.2, 19.3, 19.4_

  - [x] 6.2 Update existing e2e tests only where a criterion changed
    - Run `tests/e2e/flows.spec.ts`, `accessibility.spec.ts` and `playtest.spec.ts`; adjust `flows.spec.ts` and `accessibility.spec.ts` only for changed behavior (stage markup, skip-night result, Timeline); leave `playtest.spec.ts` passing without change
    - _Requirements: 20.7, 20.8, 20.9_

- [x] 7. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Decision logic, data and engine scoring
  - [x] 8.1 Add pure Decision helpers and seeded selection
    - Create `src/sim/decisions.ts` (`DecisionOutcome`, `DecisionAnswers`, `DECISION_BONUS`, `decisionBonus`, `RunSummary`, `quickThinkingGain`) and `src/sim/selection.ts` (`seededSample` built on the existing `seed.ts` primitives, `decisionSlotsFor`, `chooseDecisionQuestions`, `chooseGoBagItems`)
    - _Requirements: 7.2, 8.3, 8.4, 8.12, 10.3_

  - [x] 8.2 Add the Decision_Catalog and Decision_Schedule loaders
    - Create `src/data/loaders/decisions.loader.ts` and `decision-schedule.loader.ts` with validation per the design (unique ids, three options, `correctOptionId`, i18n keys exist, Stage_Room, non-empty distinct Guidance_URL list, at least 3 per Threat and 3 general; 3 or 4 ascending hours from 2 to 70 with no collision with Event hours); whole catalog rejected with an error naming the catalog and entry; no DOM, no network
    - Extend `src/data/catalogs.ts`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.10, 6.12_

  - [x] 8.3 Author the decision content
    - Create `src/data/decisions.json` (at least 3 questions for each of the eight Threats and 3 general, covering generator use, flood water and gas smell) and `src/data/decision-schedule.json` (fixed hours for each Threat, the same for every Seed)
    - Add all prompts, options and explanations to `en.json`; every correct option and explanation traces to `docs/official-guidance.md`, includes the Threat_Section_Map section URL, invents no quantity or procedure, refers medication and device questions to a doctor, pharmacist or medical provider, and keeps wrong options from reading as advice; cartoon-spooky and safe for ages 8 and up
    - _Requirements: 6.5, 6.6, 6.7, 6.8, 6.9, 6.11, 15.14, 17.9, 18.1, 18.2_

  - [x] 8.4 Extend the Simulation_Engine with Decision_Answers
    - Extend `src/sim/engine.ts` `runSimulation` with the optional `decisionAnswers` argument and `decisionOutcomes` in the result; apply the Decision_Bonus after the Events of a slot's hour and before later hours, never when the meter is 0, capped at 100; omitted answers take the same path as an all-unanswered map; do not pass answers to `scoring.ts`
    - Make the engine safe to call repeatedly during a night: it stays pure and cheap, and for two answer maps that differ only at hour H, every Event and Decision_Slot before H is identical (Property 6)
    - Make the Survival_Clock on the Supplies_Screen use the Baseline_Run (the all-unanswered run); keep existing callers and tests working
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.9, 8.11, 8.15_

  - [x]* 8.5 Write unit tests for decision helpers and selection
    - Test `decisionBonus` at the 100 cap and 0 floor, `quickThinkingGain` for hours, meter and none, `seededSample` determinism and no repeats, no repeated question in one night
    - _Requirements: 7.2, 8.12, 22.12_

  - [x]* 8.6 Write unit tests for the decision loaders
    - Test each broken Decision_Catalog and Decision_Schedule entry fails with an error naming the catalog and entry; test 3 or 4 ascending hours for every Threat
    - _Requirements: 6.3, 6.4, 6.10, 22.10_

  - [x]* 8.7 Write unit tests for the Threat_Section_Map
    - For each Threat, every Decision_Question includes a Guidance_URL of a mapped section; general questions cover generator, flood water and gas
    - _Requirements: 6.6, 6.7, 22.11_

  - [x]* 8.8 Write property test for no-answers equivalence
    - **Property 1: No-answers equivalence**
    - **Validates: Requirements 8.2, 22.5**

  - [x]* 8.9 Write property test that decisions never change pass/fail or damage
    - **Property 2: Decisions never change pass/fail or damage**
    - **Validates: Requirements 8.5, 22.4**

  - [x]* 8.10 Write property test for Decision_Bonus and the zero floor
    - **Property 3: Decision_Bonus application and the zero floor**
    - **Validates: Requirements 8.3, 8.4, 8.9, 22.6**

  - [x]* 8.11 Write property test for monotonicity in decisions
    - **Property 4: More correct answers never hurt**
    - **Validates: Requirements 8.8, 22.1**

  - [x]* 8.12 Write property test for seed invariance with Decision_Answers
    - **Property 5: Seed invariance extends to Decision_Answers**
    - **Validates: Requirements 8.6, 8.15, 22.3**

  - [x]* 8.13 Write property test that one slot change leaves earlier hours unchanged
    - **Property 6: Changing one slot leaves earlier hours unchanged**
    - **Validates: Requirements 8.7, 22.7**

  - [x]* 8.14 Write property test that existing engine properties hold for every answer map
    - **Property 7: Existing engine properties hold for every fixed answer map**
    - **Validates: Requirements 8.10, 22.4, 22.6**

  - [x]* 8.15 Write property test that every shown source URL is in the guidance document
    - **Property 8: Every shown source URL is in the guidance document**
    - **Validates: Requirements 6.6, 18.1, 22.2**

  - [x]* 8.16 Write property test for seeded selection
    - **Property 9: Seeded selection is deterministic and repeat-free**
    - **Validates: Requirements 7.2, 10.3, 22.3**

  - [x]* 8.17 Write property test that presented cards match the final-answers run
    - **Property 12: Presented cards match the final-answers run**
    - Generate a random sequence of per-slot answers and drive a small in-memory model of the incremental re-run loop (one `runSimulation` call per answer, replacing `currentRun`, as the Night_Stage does); collect the cards it would present (events in order with hours, outcomes and meter, plus decision outcomes) and assert they equal `cardEvents` and `decisionOutcomes` of the single run made with the night's final answers; at least 100 cases
    - **Validates: Requirements 1.11, 8.2, 8.7, 8.8, 8.16, 8.17, 8.19, 22.7, 22.17**

- [x] 9. Decision_Moments and settings
  - [x] 9.1 Extend app state with Badges and settings
    - Extend `src/services/app-state.ts` with `badges` (set of BadgeId, stored as a sorted array) and `settings` (`soundOn`, `noTimer`); treat missing fields as no Badges, sound off and timer off without reporting unreadable data; include them in State_Export; delete-all-data removes them
    - Keep the live-run session state on `Session.run` in `src/ui/context.ts`: `decisionAnswers`, `baselineRun` (set once at night start with the all-unanswered map, immutable for the night) and `currentRun` (replaced, never merged, by a fresh `runSimulation` call after every Decision_Answer). None of these is persisted or exported; they are rebuilt from household, inventory, plan, threat, seed and answers on reload. Starting a new night or changing the Threat clears all three
    - _Requirements: 8.14, 12.9, 12.10, 12.11_

  - [x]* 9.2 Write unit tests for the extended app state
    - Test defaults for older saves, round trip with Badges and settings, delete-all, and that Decision_Answers are never exported
    - _Requirements: 8.14, 12.9, 12.10, 12.11_

  - [x] 9.3 Build the settings panel
    - Create `src/ui/components/settings-panel.ts`: Timer_Setting and Sound_Toggle slot, reachable by keyboard from every screen, accessible names, state as text, Escape closes and returns focus to the opener; under reduced motion the Timer_Setting shows as on and unchangeable with an explanation; turning it on removes countdowns within 1 second and saves to Storage
    - Add strings to `en.json`
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 7.12, 17.1, 17.8, 19.1, 19.2, 19.3, 19.4_

  - [x] 9.4 Build the Decision_Card and Decision_Moments in the Night_Stage
    - Create `src/ui/components/decision-card.ts` and extend `night.ts`/`stage.ts`: after the Events of each slot hour show a `card` with an h3 and no `data-event`, the prompt, three option buttons, the room, a 10-second ring and text countdown; keys 1, 2, 3; reveal with correct action, explanation, every source link and outcome text and icon; "+5" restore shown as text; Next on a pending card and skipping the night record unanswered; no card after the meter reached 0; Decision_Timeline nodes with "Right", "Wrong" or "No answer"
    - Pause the countdown while the document is hidden; no countdown when Timer_Setting is on or reduced motion is set; announce prompt and reveal but no ticks; avatars cheer or shrug and Ghost_Guide speaks the matching line
    - Live re-run: at night start run the engine once with the all-unanswered map and store it as `baselineRun` and as the first `currentRun`. After every Decision_Answer (option, countdown end, or Next on a pending card) record it, call `runSimulation` again, and replace `currentRun` before the next card is looked up. Every later Event_Card, Decision_Card, Courage_Candle value, avatar reaction, Ghost_Guide line and Timeline node reads `currentRun`, including the "Zombified" node and the later slots skipped because the meter is 0; a Zombified node that `currentRun` no longer predicts is removed and the Night keeps presenting cards past the baseline death hour. Cards already presented are never re-rendered or corrected (Property 6)
    - At night end (Dawn, Zombified or skip, where skipping first records every remaining slot as unanswered and re-runs once) `currentRun` becomes the Final_Run for the Result screen; no other end-of-night engine call is needed
    - Run the Review_Pass for the card before and after the answer at 1280 px and 390 px and record it
    - _Requirements: 2.3, 3.5, 4.4, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 7.12, 7.13, 7.14, 7.15, 7.16, 7.17, 8.16, 8.17, 8.18, 8.19, 8.20, 20.10, 19.1, 19.2, 19.3, 19.4_

  - [x] 9.5 Show Quick_Thinking_Gain and apply answers to Replay
    - Update `src/ui/screens/result.ts` to read the Final_Run (the night's last `currentRun`) for the final meter including the bonus, the Autopsy's "would have got you later" labels, the stars and the Badges; show the Quick_Thinking_Gain as "+N hours", "+N meter at dawn" or "+0 hours", comparing the Final_Run with `baselineRun`
    - Replay starts a new night: new `baselineRun` and `currentRun`, cleared answers on a Threat change or a new night; Replay's change is computed on the Final_Run
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 8.12, 8.13, 8.14, 8.21, 8.22, 19.1, 19.2, 19.3, 19.4_

  - [x]* 9.6 Write e2e tests for decisions and the Timer_Setting
    - Play a night with a correct, a wrong, a timed-out and an unanswered Decision_Card; test keys 1 to 3, Timer_Setting, reduced motion, skip night, and that existing Event-count helpers do not count decisions
    - _Requirements: 7.4, 7.8, 7.9, 7.10, 7.11, 7.12, 7.16, 22.13_

  - [x]* 9.7 Write e2e tests for the live re-run
    - Play two nights with the same household, inventory, plan, Threat and Seed that differ at one Decision_Card (correct in one, wrong or skipped in the other): the next Event_Card and the Courage_Candle show a meter 5 points higher in the correct run, and every other value on that card (title, PASS or FAIL, damage) is identical
    - Use a household and Threat from the balance fixtures that the Baseline_Run zombifies at a known hour; answer the earlier slots correctly so the bonus keeps the family alive past that hour, and assert the Night keeps presenting cards with no premature "Zombified" Timeline node or Result screen, and that the Result matches the `currentRun` outcome
    - Put the tests in their own spec file so they do not collide with task 9.6
    - _Requirements: 1.11, 7.15, 8.3, 8.7, 8.8, 8.16, 8.17, 8.20, 22.13, 22.18, 22.19_

- [x] 10. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Flashlight_Moment
  - [x] 11.1 Build the Flashlight_Moment
    - Create `src/ui/components/flashlight.ts` and hook it into `night.ts` at "Lights out": with at least as many flashlights as Survivors, the stage goes dark, a Kit_Beam follows the pointer and moves by a fixed step per arrow key, ends when the kit is covered or after 8 seconds, with a keyboard-operable skip; focus moves to its heading; announce start and end; with too few flashlights keep the scene nearly black, no beam, no interlude
    - Static lit-kit version under reduced motion with no timer; no more than 3 flashes per second; text, Timeline and candle stay at AA contrast in the dark; change no Inventory, Plan, meter or hours; record a found-kit result for the Beam_Finder Badge
    - Run the Review_Pass for each state at 1280 px and 390 px and record it
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 17.1, 17.6, 19.1, 19.2, 19.3, 19.4_

  - [x]* 11.2 Write e2e tests for the Flashlight_Moment
    - Test with and without enough flashlights, keyboard movement, skip, timeout, reduced motion, and an unchanged "Lights out" result
    - _Requirements: 9.1, 9.3, 9.6, 9.7, 9.8, 9.9, 22.13_

- [x] 12. Go_Bag_Game
  - [x] 12.1 Add the Go_Bag data and loader
    - Create `src/data/go-bag-items.json` (at least 10 kit items from the Guidance_Doc Kit section with the Kit URL, at least 4 decoys including a rubber chicken, a disco ball and a lava lamp) and `src/data/loaders/go-bag.loader.ts`; extend `catalogs.ts`; add labels to `en.json`
    - _Requirements: 10.2, 10.3, 10.13, 17.9_

  - [x]* 12.2 Write unit tests for the Go_Bag loader
    - Test pool sizes, Kit URL on every kit item, required decoys, and seeded choice of 8 items and 4 decoys
    - _Requirements: 10.1, 10.2, 10.3_

  - [x] 12.3 Build the Go_Bag_Game and report
    - Create `src/ui/components/go-bag.ts`: starts when the user advances from "Evacuation order", 8 items and 4 decoys scattered, every item a keyboard button with an accessible name, silly decoy reaction, 20-second countdown, done and skip controls, report with packed or missed text and icon, decoy count, the question "Do you actually have these at home?", and a link per item with an Item_Catalog entry that opens Supplies with focus on that control and returns to the same card
    - No countdown and still items when Timer_Setting is on or reduced motion is set; announce the packed and missed counts; change no Inventory, Plan, meter or hours; no more than 3 flashes per second; record the result for the Full_Go_Bag Badge
    - Run the Review_Pass for the game and the report at 1280 px and 390 px and record it
    - _Requirements: 10.1, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 10.14, 10.15, 17.1, 19.1, 19.2, 19.3, 19.4_

  - [x]* 12.4 Write e2e tests for the Go_Bag_Game
    - Play by keyboard, check the report, the Supplies link with focus and resume, skip, and no-timer mode
    - _Requirements: 10.6, 10.8, 10.9, 10.12, 10.14, 22.13_

- [x] 13. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Star_Rating and Badges
  - [x] 14.1 Add the pure Star_Rating function
    - Create `src/sim/rating.ts` with `starRating(finalMeter, outcome)` per the thresholds
    - _Requirements: 11.2, 11.3, 11.5_

  - [x]* 14.2 Write property test for Star_Rating thresholds
    - **Property 10: Star_Rating thresholds**
    - **Validates: Requirements 11.2, 11.3, 22.8**

  - [x] 14.3 Add the pure Badge evaluation
    - Create `src/sim/badges.ts` with `BadgeId`, `MiniGameRecord` and `evaluateBadges` for First_Dawn, Three_Stars, Quick_Thinker, Full_Go_Bag and Beam_Finder
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

  - [x]* 14.4 Write unit tests for Badge evaluation
    - Table-driven test of all five rules and already-earned handling
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 22.12_

  - [x] 14.5 Show stars and the Badge_Shelf on the Result screen
    - Update `result.ts`: filled and empty stars with "N of 3 stars", encouraging text at 0, Quick_Thinking_Gain next to the stars, new-Badge notice and announcement, Badge_Shelf of five Badges with name, description, "Earned" or "Locked" and an icon; save earned Badges; announce a changed rating after Replay
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 11.1, 11.4, 11.6, 11.7, 12.7, 12.8, 12.9, 17.2, 19.1, 19.2, 19.3, 19.4_

  - [x]* 14.6 Write property test for the extended export/import round trip
    - **Property 11: Extended export/import round trip**
    - **Validates: Requirements 12.9, 22.9**

  - [x]* 14.7 Write e2e tests for the Result screen
    - Test stars, Quick_Thinking_Gain, Badge_Shelf text, and the Badge notice
    - _Requirements: 11.4, 11.7, 12.7, 12.8, 22.13_

- [x] 15. Share_Card
  - [x] 15.1 Build the Share_Card
    - Create `src/ui/components/share-card.ts`: draw a 1200 by 630 PNG with canvas within 2 seconds after fonts load, showing avatars (at most 8 with "+N more"), hours or Dawn, stars, Threat name and the short Unofficial_Notice; no names, coordinates, city or logos; keyboard-operable control with accessible name, preview text alternative, creation announced, text error message if the image cannot be created; no network calls
    - Add the control to `result.ts` and strings to `en.json`
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 18.4, 18.5, 19.1, 19.2, 19.3, 19.4_

  - [x]* 15.2 Write e2e tests for the Share_Card
    - Test the PNG download size, keyboard use, text alternative, and zero non-own-origin requests
    - _Requirements: 13.1, 13.4, 13.5, 13.6, 22.13_

- [x] 16. Sound_Effects
  - [x] 16.1 Build Sound_Effects and the Sound_Toggle
    - Create `src/ui/components/sound.ts`: thunder at night start, creak on room change, ghost giggle on pass or correct answer, candle puff at 0, dawn chime at Dawn, each 2 seconds or less at a fixed moderate volume, made with Web Audio or CC0 own-origin files; no audio before the user turns sound on; AudioContext created in the toggle's click handler; saved in Storage
    - Show the always-visible Sound_Toggle on every screen with `aria-pressed` and "Sound on" or "Sound off"; show "Sound unavailable" without error if audio cannot start; no meaning conveyed by sound alone; add any shipped file to `public/sounds/` and the Asset_Record
    - Run the Review_Pass at 1280 px and 390 px and record it
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 15.8, 19.1, 19.2, 19.3, 19.4_

  - [x]* 16.2 Write unit tests for sound
    - Test off by default, no AudioContext before the toggle, "Sound unavailable" fallback, same-origin sound files and duration cap
    - _Requirements: 14.1, 14.3, 14.5, 14.6, 14.8, 14.10_

- [x] 17. Final quality gates
  - [x] 17.1 Add the axe accessibility scans
    - Extend `tests/e2e/accessibility.spec.ts` with `@axe-core/playwright` WCAG 2.1 AA scans (zero violations) of the Night_Stage in each state (Event_Card, Decision_Card before and after answer, Flashlight_Moment, Go_Bag_Game and report), the Result screen and the settings panel
    - _Requirements: 17.7, 22.15_

  - [x] 17.2 Add reduced-motion, network and scroll-width e2e checks
    - Verify the reduced-motion behavior of Requirement 17.5 (no shake, beam animation, flicker, slide, squash, idle bob or countdown), that a full night plus mini-games and Share_Card make only own-origin static requests using the existing `watchOutbound` helper, that the Sound_Toggle is off by default, and no horizontal scroll from 320 to 1920 px on new states
    - _Requirements: 14.10, 17.5, 17.10, 18.4, 22.13, 22.14, 22.15_

  - [x] 17.3 Finish precache, README and logs
    - Confirm the Service_Worker precaches the Display_Font and every new static asset and the app works offline; confirm README credits every library, font, image, sound and data source with its license, and the Asset_Record is complete; update `docs/progress-log.md` and `docs/blockers.md`
    - Run `npm run build`, `npm test` and `npm run test:e2e` and confirm exit code 0 with no failed or skipped tests
    - _Requirements: 14.10, 15.8, 15.12, 18.6, 20.2, 22.16_

- [x] 18. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP. Tasks that update existing tests so they keep passing (1.5, 6.2) are not optional.
- Each task references specific requirements for traceability. Property tests (8.8 to 8.17, 14.2, 14.6) cover Properties 1 to 12 of the design, each with at least 100 generated cases.
- Checkpoints ensure incremental validation.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.4"] },
    { "id": 1, "tasks": ["1.3", "1.5"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2", "2.3"] },
    { "id": 4, "tasks": ["2.4", "3.1"] },
    { "id": 5, "tasks": ["3.2", "4.1"] },
    { "id": 6, "tasks": ["4.2", "5.1"] },
    { "id": 7, "tasks": ["5.2", "6.1"] },
    { "id": 8, "tasks": ["6.2"] },
    { "id": 9, "tasks": ["8.1", "8.2"] },
    { "id": 10, "tasks": ["8.3", "8.5", "8.6"] },
    { "id": 11, "tasks": ["8.4", "8.7"] },
    { "id": 12, "tasks": ["8.8", "8.9", "8.10", "8.11", "8.12", "8.13", "8.14", "8.15", "8.16", "8.17", "9.1"] },
    { "id": 13, "tasks": ["9.2", "9.3"] },
    { "id": 14, "tasks": ["9.4"] },
    { "id": 15, "tasks": ["9.5"] },
    { "id": 16, "tasks": ["9.6", "9.7", "11.1"] },
    { "id": 17, "tasks": ["11.2", "12.1"] },
    { "id": 18, "tasks": ["12.2", "12.3"] },
    { "id": 19, "tasks": ["12.4", "14.1", "14.3"] },
    { "id": 20, "tasks": ["14.2", "14.4", "14.5"] },
    { "id": 21, "tasks": ["14.6", "14.7", "15.1"] },
    { "id": 22, "tasks": ["15.2", "16.1"] },
    { "id": 23, "tasks": ["16.2", "17.1"] },
    { "id": 24, "tasks": ["17.2", "17.3"] }
  ]
}
```
