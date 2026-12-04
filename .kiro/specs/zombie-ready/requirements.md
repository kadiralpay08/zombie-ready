# Requirements Document

## Introduction

Zombie-Ready is an unofficial, browser-only web app that answers one question: "Would your family survive 72 hours?" The user describes a household and the supplies and plan items the household really has. The app plays a 72-hour zombie outbreak hour by hour against that inventory. It then converts each failed event into a real, sourced preparedness fix. Applying the fixes and replaying brings the family to dawn on day 3.

The zombie story is the hook. Every piece of safety advice comes only from `docs/official-guidance.md`. Events, damage values, threat modifiers and balance targets come only from `docs/scenario-brief.md`. Product tone, privacy, accessibility and branding rules come from `.kiro/steering/product.md`. Architecture and testing rules come from `.kiro/steering/tech.md` and `.kiro/steering/structure.md`.

The screens appear in this order: Household, Threat, Supplies & Plan, The Night, Result + Autopsy, Field Manual. The Supplies & Plan screen stays disabled until a Threat is chosen, and starting the night also needs at least one Survivor. In Phase 2 the Threat screen also hosts the city search, the share-location control and the Zombie radio.

Delivery is split into three phases. Each phase must build, pass its tests and be deployable on its own.

- **Phase 1 (Requirements 1 to 13):** survivors, supplies and plan, manual threat choice, the night, autopsy, fix and replay, field manual, simulation engine, local storage, safety and branding rules, accessibility and privacy baseline, haunted-house visual identity, and Phase 1 tests.
- **Phase 2 (Requirements 14 to 20):** US city list, location sharing, FEMA National Risk Index lookup, Zombie radio, share link and QR code, offline support, and Phase 2 tests.
- **Phase 3 (Requirements 21 to 23):** extra accessibility and visual polish, the optional Outbreak drill as the final item, and Phase 3 tests.

The app has one language, English. All user-facing strings live in `src/i18n/en.json`.

## Glossary

- **App**: The Zombie-Ready static web application, built with Vite and vanilla TypeScript.
- **Household**: The set of Survivors and Pets the user describes.
- **Survivor**: A person in the Household with a type, an optional name and optional flags.
- **Survivor_Type**: One of adult, teen, child, infant or older adult.
- **Survivor_Flag**: One of wears glasses or contacts, takes daily prescription medication, medication needs refrigeration, or uses a powered medical device.
- **Pet**: An animal in the Household with a type of dog, cat or other.
- **Inventory**: The supplies the Household has, as counts or yes/no values, defined by the items in `src/data/items.json`.
- **Plan**: The Household's plan items: family meeting place, an out-of-state contact in the communication plan, emergency alerts turned on, having found and tagged the main water shut-off valve and knowing how to turn off the gas at the outside main valve, car kept at least half full, pet-friendly destination, and carbon monoxide detectors on every level.
- **Item_Catalog**: The data in `src/data/items.json`, built from `docs/official-guidance.md`.
- **Event_Catalog**: The data in `src/data/events.json`, built from `docs/scenario-brief.md`.
- **Threat**: The scenario hazard, one of hurricane, tornado, flood, wildfire, earthquake, winter storm, heat wave or power outage.
- **Threat_Catalog**: The data in `src/data/threats.json`, holding threat modifiers from `docs/scenario-brief.md`.
- **Event**: One entry of the Event_Catalog, with hour, applies-when conditions, requirement, damage rule, threat modifiers, story variants for a passed hour and for a failed hour, real-life line, fix and the source URLs of every Guidance_Doc section the real-life line and fix draw on.
- **Simulation_Engine**: The pure, deterministic code in `src/sim` that evaluates Events against the Household, Inventory, Plan and Threat.
- **Survival_Meter**: The value that starts at 100 and decreases by the rounded damage of each failed Event, and that never goes below 0.
- **Hours_Survived**: The hour of the first Event at which the Survival_Meter reaches 0, or 72 when the Survival_Meter stays above 0 through hour 72. Events evaluated after the Survival_Meter reached 0 do not change Hours_Survived.
- **Zombified**: The state of a Household whose Survival_Meter has reached 0.
- **Dawn**: The state of a Household whose Survival_Meter is above 0 at hour 72.
- **Post_Death_Event**: An applicable Event that the Simulation_Engine evaluates after the Event at which the Survival_Meter reached 0. A Post_Death_Event never changes the Survival_Meter, Hours_Survived or the Event_Cards presented.
- **Survival_Clock**: The live display of the Hours_Survived the Household would currently achieve.
- **Event_Card**: The UI card that presents one applicable Event with story line, outcome and "In real life:" line. Event_Cards are presented only for Events up to and including the Event at which the Survival_Meter reaches 0.
- **Autopsy**: The list of every failed Event across all 72 hours, including Post_Death_Events, each shown with its fix, the Missing_Parts with their tailored quantities and the source links, sorted by damage.
- **Missing_Part**: One part of a Fix that the Household does not have yet, such as a manual can opener, extra batteries, or a quantity of water, food, flashlights or blankets computed from the Household size and the 3-day scenario.
- **Fix**: The action that satisfies a failed Event's requirement, taken only from `docs/official-guidance.md`.
- **Replay**: A new run of the Simulation_Engine after the Inventory or Plan has changed.
- **Field_Manual**: The printable one-page plan, shopping list and wallet cards.
- **Wallet_Card**: A printable card for one Survivor.
- **Shopping_List**: The list of only the Inventory items that are missing.
- **Seed**: A value that may vary story wording and never changes the outcome.
- **Unit_System**: Either US (gallons) or metric (liters). The App stores every water amount internally in US gallons at full numeric precision and converts only for display, using 3.785411784 liters per gallon.
- **Water_Need**: The water the Household needs for the scenario, equal to the number of Survivors × 1 gallon × 3 days. The Guidance_Doc gives no quantity for Pet water, so Pets do not change Water_Need.
- **Guidance_Doc**: The file `docs/official-guidance.md`.
- **Scenario_Brief**: The file `docs/scenario-brief.md`.
- **Storage**: The browser localStorage used to persist App state.
- **State_Export**: The serialized form of the full App state used for export and import.
- **Census_Gazetteer**: The US Census Bureau 2020 Gazetteer national places file `2020_Gaz_place_national.zip` (public domain), which gives every incorporated place and census designated place (CDP) with name, USPS state code, GEOID, latitude and longitude, and gives no population used by the App.
- **City_List**: The bundled list `src/data/us-cities.json` of every place of the 50 US states and the District of Columbia in the Census_Gazetteer, each with name, state, latitude, longitude and GEOID. The City_List holds no population data and is not ranked by size.
- **Threat_Screen**: The second screen. It hosts the manual Threat choice and, in Phase 2, the city search, the share-location control and the Zombie_Radio.
- **Supplies_Screen**: The third screen, "Supplies & Plan", which shows the Inventory, the Plan and the Survival_Clock.
- **Location_Service**: The code in `src/services` that handles the user-chosen or shared coordinates and calls the FEMA_Client and then the NWS_Client.
- **FEMA_Client**: The client in `src/services/fema-nri.ts` for the FEMA National Risk Index county query.
- **NWS_Client**: The client in `src/services/nws.ts` for National Weather Service active alerts.
- **Hazard_Rating**: A FEMA National Risk Index rating string: "Very High", "Relatively High", "Relatively Moderate", "Relatively Low", "Very Low", "No Rating", "Not Applicable" or "Insufficient Data".
- **Zombie_Radio**: The UI panel that shows active NWS alerts for the chosen location.
- **Share_Link**: A URL whose fragment holds the encoded Plan.
- **Share_Codec**: The pure module exposing `encodeShare` and `decodeShare`.
- **Service_Worker**: The service worker that provides offline support, added through `vite-plugin-pwa`.
- **Outbreak_Drill**: The optional practice timer feature of Phase 3 for rehearsing the Household's Plan.
- **I18n_Catalog**: The translation file `src/i18n/en.json`, which holds every user-facing string.
- **Design_Tokens**: The CSS custom properties that define the single color palette, the single type scale, spacing and border styles.
- **Duct_Tape_Element**: An inline SVG or CSS strip of duct tape that fastens a functional component to the page. It is an optional accent.
- **Scene_Element**: A cartoon part of the haunted-house scene, such as the house, a room, fog, the ghost guide or an avatar.
- **Stamped_Label**: A text label rendered as a rubber stamp, such as "FAIL", "PASS" or "DONE".
- **Zombie_Illustration**: A hand-drawn cartoon zombie rendered as inline SVG.
- **Reduced_Motion_Preference**: The user's `prefers-reduced-motion` setting.
- **Unofficial_Notice**: The UI text stating that the App is unofficial and that people should follow local officials in a real emergency.

---

# PHASE 1: Core simulation, supplies, autopsy, replay and field manual

## Requirements

### Requirement 1: Describe the survivors

**User Story:** As a parent, I want to add the people and pets in my home with their needs, so that the simulation reflects my real household.

#### Acceptance Criteria

1. WHEN the user submits the add-Survivor form of the Character_Creator (the showtime spec's Household screen, which replaces the household form and keeps its controls) with a Survivor_Type, THE App SHALL add one Survivor to the Household with that Survivor_Type, where Survivor_Type is exactly one of adult, teen, child, infant or older adult.
2. WHEN the user submits the add-Survivor form with a name, THE App SHALL store the name as entered after trimming leading and trailing whitespace, where the trimmed name is 1 to 50 characters. An empty or whitespace-only name SHALL be treated as no name (see criterion 6).
3. WHEN the user sets or clears any one of the four Survivor_Flags on a Survivor, THE App SHALL change only that flag and leave the other three Survivor_Flags unchanged. The one exception is criterion 8.
4. WHEN the user submits the add-Pet form with a type, THE App SHALL add one Pet to the Household with that type, where the type is exactly one of dog, cat or other.
5. WHEN the user saves an edit to a Survivor or Pet, or confirms removal of a Survivor or Pet, THE App SHALL update or remove only that entry and keep all other Survivors and Pets unchanged.
6. WHEN the user adds a Survivor without a name, THE App SHALL display that Survivor under a generated label consisting of the Survivor_Type followed by a number. The number is unique among unnamed Survivors of the same Survivor_Type in the Household (for example, "child 1", "child 2").
7. WHILE the Household has no Survivors, THE App SHALL disable the action that starts the night and display a text message stating that at least one Survivor is required. WHEN the Household gains its first Survivor, THE App SHALL enable the action and remove the message.
8. WHEN the user sets "medication needs refrigeration" on a Survivor, THE App SHALL also set "takes daily prescription medication" on that Survivor. IF the user then tries to clear "takes daily prescription medication" while "medication needs refrigeration" is set, THEN THE App SHALL keep both flags set and display a text message explaining that refrigerated medication requires daily prescription medication.
9. IF the user submits the add-Survivor or add-Pet form with no Survivor_Type or Pet type selected, or with a name longer than 50 characters, THEN THE App SHALL not add the entry, SHALL keep the values the user entered, and SHALL display a text message next to the invalid field identifying the problem.
10. THE App SHALL give every form control in the Survivor and Pet forms a programmatically associated text label that a screen reader announces when the control receives focus.
11. WHEN a generated label starts a sentence, a list or a heading (a story line, the Household list, a Wallet_Card or the plan page), THE App SHALL capitalize its first letter (for example "Adult 1"), and SHALL leave it lowercase in the middle of a sentence.

### Requirement 2: Record supplies and plan items

**User Story:** As a parent, I want to check off the supplies and plan items I really have, so that the simulation tests my real situation.

#### Acceptance Criteria

1. WHEN the supplies screen is displayed (the Quick_List of the showtime spec; the Supplies_Hunt is the main way to record supplies, and the Quick_List keeps these controls, ids and validation as the fast path), THE App SHALL generate the supplies checklist from the Item_Catalog, with exactly one input per Item_Catalog entry that applies to the Household and no input for any item absent from the Item_Catalog. An item applies unless it concerns pets with no Pet in the Household, infant supplies with no infant, glasses or contacts when no Survivor wears them, the prescription-supply confirmation when no Survivor takes daily prescription medication, the refrigerated-medicine plan when no Survivor's medication needs refrigeration, or the powered-device plan when no Survivor uses a powered medical device. Hiding an item SHALL NOT change its saved value.
2. WHEN the supplies screen is displayed, THE App SHALL show a numeric count input for each of the items flashlights, water, days of food and blankets, and a yes/no control for every other item, including the single yes/no item "pet food and extra water for your pet", with each count input defaulting to 0 and each yes/no control defaulting to unchecked.
3. WHEN the plan screen is displayed, THE App SHALL show a yes/no control, defaulting to unchecked, for each Plan item that applies to the Household (see criterion 1): family meeting place, out-of-state contact in your communication plan, emergency alerts turned on, has found and tagged the main water shut-off valve and knows how to turn off the gas at the outside main valve, car kept at least half full, pet-friendly destination, and carbon monoxide detectors on every level.
4. WHEN the user chooses a Unit_System, THE App SHALL display water amounts in that Unit_System by converting the stored water value for display only, and SHALL show the converted amount rounded to the nearest 0.1 of that unit. THE App SHALL store the water amount in US gallons at full numeric precision, SHALL NOT round the stored value, and SHALL leave the stored value exactly unchanged after any number of Unit_System switches.
5. IF the user enters a count that is negative, non-numeric, a decimal, or greater than 9999, THEN THE App SHALL reject the value, retain the last valid value, and display a text message adjacent to the field that names the field and states the accepted range of whole numbers from 0 to 9999. This rule applies to values the user types and not to converted water amounts shown after a Unit_System switch.
6. THE Item_Catalog SHALL give each item an identifier, a label key in the I18n_Catalog, a source URL that appears in the Guidance_Doc, and the guidance section it comes from.
7. THE App SHALL show only items whose Item_Catalog entry has a source URL that appears in the Guidance_Doc.
8. WHEN the user changes any Inventory or Plan value, THE App SHALL update the Survival_Clock within 100 milliseconds.
9. WHEN the Survival_Clock value changes, THE App SHALL display the current Hours_Survived as text, expose an accessible name on the Survival_Clock, and announce the new value through a polite live region exactly once per change.
10. WHEN a saved state that contains no Threat is restored, THE App SHALL open on the Title_Screen and then the Household screen (the Character_Creator) with the Supplies_Screen navigation item disabled and a text message stating that a Threat is required (see Requirement 3 criterion 3).
11. WHILE the Supplies_Screen is displayed, THE App SHALL keep the Survival_Clock visible while the user scrolls: as a sticky panel beside the list WHERE the viewport is at least 64rem wide, and as a fixed bar at the bottom of the viewport otherwise. THE App SHALL keep every focused control fully above that bar.
12. WHEN an Inventory or Plan change alters the result, THE Survival_Clock SHALL show the change for about 2.5 seconds in the same form as a Replay change (Requirement 6 criteria 3 to 5, for example "+6 hours") and SHALL announce it in a polite live region.
13. WHEN a saved state or State_Export lacks a yes/no item that a later App version added, THE App SHALL treat that item as unchecked and SHALL NOT report the saved data as unreadable.

### Requirement 3: Choose the threat manually

**User Story:** As a user, I want to choose the hazard my family faces, so that the scenario fits my situation.

#### Acceptance Criteria

1. THE App SHALL let the user choose exactly one Threat from the eight options hurricane, tornado, flood, wildfire, earthquake, winter storm, heat wave and power outage, and SHALL NOT allow zero or more than one Threat to be selected at the same time.
2. WHEN the user changes the Threat, THE App SHALL recalculate the Survival_Clock using the threat modifiers from the Threat_Catalog for the newly chosen Threat only, and SHALL display the updated result within 1 second.
3. WHILE no Threat has been chosen, THE App SHALL disable the Supplies_Screen navigation item and the action that starts the night, and SHALL display a text message stating that a Threat is required.
4. WHEN the user chooses a Threat while those controls are disabled because no Threat was chosen, THE App SHALL enable the Supplies_Screen navigation item, SHALL enable the start action if the Household has at least one Survivor (Requirement 1 criterion 7 keeps the start action disabled otherwise), and SHALL remove the "Threat is required" message within 1 second.
5. THE Threat_Catalog SHALL hold the threat modifiers for all eight Threats exactly as defined in the Threat modifiers table of the Scenario_Brief, including damage multipliers, damage overrides, the Threat-specific event applicability (Hiss in the kitchen and Bad air), and the flood-specific real-life line on the evacuation card.
6. THE App SHALL present its screens in this order: the Title_Screen (outside the navigation), Household (the Character_Creator), the Supplies_Hunt, Threat_Screen, Supplies_Screen (the Quick_List), The Night, Result + Autopsy (after the Finale), Field Manual, as the showtime spec's Requirement 40 states.
7. THE Threat_Screen SHALL host the manual Threat choice and, in Phase 2, the city search, the share-location control and the Zombie_Radio.

### Requirement 4: Play the night as event cards

**User Story:** As a user, I want to watch the 72 hours play out as story cards, so that I learn what each failure means in real life.

#### Acceptance Criteria

1. WHEN the user starts the night, THE App SHALL present one Event_Card for each Event whose applies-when condition holds for the Household and Threat, one at a time, in ascending order of hour from 0 to 72, ending at the Event at which the Survival_Meter reaches 0 or at hour 72, whichever comes first.
2. WHEN an Event_Card is presented, THE Event_Card SHALL show the hour (0 to 72), the event title, a story line of 1 to 280 characters, a pass or fail outcome, the damage applied (the rounded whole number of 0 or more that the Simulation_Engine subtracted), the current Survival_Meter value (a whole number from 0 to 100) and an "In real life:" line.
3. THE Event_Card SHALL show the pass or fail outcome as text and an icon, in addition to any color.
4. WHEN a Survivor has a name, THE Event_Card SHALL use that name in the story line. IF a Survivor has no name, THEN THE Event_Card SHALL refer to that Survivor by a generic label.
5. WHEN an Event_Card is shown, THE App SHALL announce the event title, outcome and Survival_Meter value in a polite live region within 1 second.
6. WHEN the Survival_Meter reaches 0 at an Event, THE App SHALL stop presenting further Event_Cards and, within 1 second, show that the family is Zombified at that Event's hour. THE App SHALL present no Event_Card for any Post_Death_Event, and Post_Death_Events SHALL NOT change the Hours_Survived or the Event_Cards already presented. Post_Death_Events appear only in the Autopsy.
7. WHILE the Reduced_Motion_Preference is set, THE App SHALL present Event_Cards with no animation or transition.
8. WHILE Event_Cards are being presented, THE App SHALL provide a skip control that is reachable and operable by keyboard alone and that, when activated, goes directly to the result (the Finale of the showtime spec, followed by the Result screen and the Autopsy) without presenting the remaining Event_Cards. The result SHALL be the result of a night with every Decision_Slot unanswered.
9. THE "In real life:" line of each Event_Card SHALL trace to a statement in the Guidance_Doc (see Requirement 10 criterion 1) and SHALL include a link to the source URL of every Guidance_Doc section it draws on.
10. WHEN the Threat is flood, THE evacuation Event_Card's "In real life:" line SHALL mention not driving into flooded areas.
11. THE story lines SHALL be cartoon-spooky and SHALL NOT contain depictions of gore, graphic injury or graphic death.
12. WHEN a Seed is supplied, THE App SHALL choose among the story variants for the Event_Card's outcome (passed or failed) using that Seed. Given the same Seed, Household and Threat, THE App SHALL choose the same story variants every time. The pass or fail outcomes, damage and Survival_Meter values SHALL be identical with or without a Seed.
13. THE Event_Card SHALL use a story variant written for its outcome, so that an Event_Card with a pass outcome never describes a failure.
14. WHEN the user reveals the next Event_Card, THE App SHALL scroll it into view, instantly WHILE the Reduced_Motion_Preference is set and smoothly otherwise, SHALL move keyboard focus to its heading, and SHALL keep the next and skip controls in a fixed position on screen until the night ends.
15. THE Night screen SHALL be the Night_Stage of the game-feel spec (.kiro/specs/game-feel), and the Decision_Answers belong to that spec.

### Requirement 5: Show the result and autopsy

**User Story:** As a user, I want to see exactly how my family "died" and what to fix, so that I can build a real checklist.

#### Acceptance Criteria

1. WHEN the Household is Zombified, THE App SHALL display the text "Your family survived N of 72 hours", where N is the Hours_Survived shown as a whole number from 0 to 72.
2. WHEN the Household reaches Dawn, THE App SHALL display the text "You saw dawn on day 3".
3. WHEN a run finishes, THE Autopsy SHALL list every failed Event across all 72 hours, including every failed Post_Death_Event, sorted by damage in descending order, with no failed Event omitted and none listed more than once.
4. WHEN the Autopsy lists a failed Event, THE Autopsy SHALL show for that Event the rounded damage (the damage applied, or for a Post_Death_Event the damage that would have applied), the Fix, the Missing_Parts with their tailored quantities, and a selectable link to the source URL of every Guidance_Doc section the Fix draws on.
5. WHERE a Missing_Part is water, THE Autopsy SHALL compute its quantity as the Water_Need (the number of Survivors times 1 gallon times 3 days, with no extra amount for Pets), shown in the chosen Unit_System and rounded up to the nearest 0.1 of that unit.
6. IF the failed Event concerns prescription medication or a powered medical device, THEN THE Autopsy SHALL state that the Fix is to talk to a doctor, pharmacist or medical provider.
7. IF two failed Events have equal damage, THEN THE Autopsy SHALL order them by ascending hour, with the earlier hour listed first, and SHALL order failed Events with equal damage and equal hour by Event_Catalog order.
8. WHEN a run has zero failed Events across all 72 hours, THE Autopsy SHALL display a text message stating that no causes of death were found and SHALL display no failed Event entries.
9. THE Autopsy SHALL present every Fix as a checklist item that can be reached with the Tab key, toggled between checked and unchecked with the Space key, and shows a visible focus indicator while focused.
10. WHEN the Autopsy lists a Post_Death_Event, THE Autopsy SHALL label that entry with the text "would have got you later", and THE Autopsy SHALL NOT show that label on any Event that was presented as an Event_Card.
11. THE Autopsy SHALL list for each failed Event only the Missing_Parts of its Fix, and SHALL NOT list a part the Household already has (for example only "Manual can opener" when 3 days of food are present, or only "Extra batteries" when every Survivor has a flashlight).

### Requirement 6: Fix and replay

**User Story:** As a user, I want to mark a fix as done and instantly replay, so that I can see how much my family improves.

#### Acceptance Criteria

1. WHEN the user activates the mark-as-done control of a Fix, THE App SHALL update the Inventory or Plan so that the Fix is satisfied and the Fix is shown as done.
2. WHEN the user activates the mark-as-done control of a Fix, THE App SHALL run a Replay using the updated Inventory or Plan and display the Replay result within 2 seconds.
3. WHEN a Replay finishes and a previous run exists, THE App SHALL display the change in Hours_Survived against the previous run as a whole number of hours in the form "+N hours" for N greater than 0, where N is the new Hours_Survived minus the previous Hours_Survived.
4. IF a Replay yields fewer Hours_Survived than the previous run, THEN THE App SHALL display the change in the form "-N hours", where N is the previous Hours_Survived minus the new Hours_Survived.
5. WHEN a Replay yields the same Hours_Survived as the previous run, THE App SHALL display "+0 hours" followed, when both runs reach Dawn and the final Survival_Meter changed, by the meter change in the form "+N meter at dawn" or "-N meter at dawn", or otherwise, when the total damage over all evaluated Events including Post_Death_Events changed, by "N less damage overall" or "N more damage overall" (for example "+0 hours, +15 meter at dawn"), so that every Fix visibly changes the result.
6. WHEN the user marks a Fix as done for a medication or medical device Event, THE App SHALL record only that the user confirmed a plan with a doctor, pharmacist or medical provider, and THE App SHALL NOT change any medical quantity, dosage or schedule in the Inventory or Plan.
7. WHEN a Replay finishes, THE App SHALL announce the change in Hours_Survived (the same text as displayed in criterion 3, 4 or 5) in a polite live region (aria-live="polite").
8. IF a Replay fails to complete, THEN THE App SHALL keep the Fix marked as done, retain the previous Hours_Survived result, and display an error message indicating that the Replay failed and can be retried.

### Requirement 7: Print the field manual

**User Story:** As a parent, I want a printable plan, shopping list and wallet cards, so that my household has a real emergency document.

#### Acceptance Criteria

1. THE Field_Manual SHALL contain a one-page plan that shows each Household member's name or generated label, the meeting place, the out-of-state contact, the medical notes of each Household member, and the Threat, and that fits on a single printed page of A4 or US Letter paper at 100% scale.
2. THE Field_Manual SHALL contain a Shopping_List that lists only Inventory items whose status is missing, each with a quantity calculated from the Household size and the 3-day scenario only. THE Shopping_List SHALL show a water quantity in the chosen Unit_System rounded up to the nearest 0.1 of that unit, and SHALL show every other quantity as a whole number from 1 to 999.
3. THE Field_Manual SHALL contain exactly one Wallet_Card for each Survivor, with no Wallet_Card for any other Household member.
4. THE Wallet_Card SHALL show the Survivor's name or generated label, the meeting place, the out-of-state contact and the Survivor's medical notes, and SHALL show "None recorded" in place of any of these values that is empty.
5. WHEN the user prints, THE App SHALL apply print CSS that renders all Field_Manual text in black on a white background, with a minimum body text size of 10 pt, and with no information conveyed by color alone.
6. WHEN the user prints, THE App SHALL exclude all interactive controls (buttons, inputs, links used for navigation) and all decorative art from the printed output.
7. THE Field_Manual SHALL show the Unofficial_Notice on the printed plan page.
8. THE Field_Manual SHALL show, for each Shopping_List item, the full source URL as visible text, so that the URL is readable on paper.
9. IF every Inventory item is present, THEN THE Shopping_List SHALL display a text message stating that nothing is missing and SHALL list no items.
10. IF the Household has no Survivor, THEN THE Field_Manual SHALL omit Wallet_Cards and SHALL display a text message stating that no wallet cards were generated.

### Requirement 8: Simulation engine rules

**User Story:** As a maintainer, I want a pure and deterministic engine that follows the scenario brief exactly, so that results are trustworthy and testable.

#### Acceptance Criteria

1. THE Simulation_Engine SHALL read Event definitions from the Event_Catalog.
2. THE Event_Catalog SHALL hold, for each Event, the hour (integer 0 to 72), applies-when conditions, requirement, damage rule, threat modifiers, story variants for a passed hour (every Event) and for a failed hour (every Event that can fail), real-life line, Fix, and a non-empty list of distinct source URLs for the real-life line and for the Fix, one per Guidance_Doc section each draws on.
3. THE Event_Catalog SHALL reproduce every hour, applies-when condition, requirement, damage value and threat modifier of the Scenario_Brief, so that a comparison of each of these fields against the Scenario_Brief table finds zero differences.
4. THE Simulation_Engine SHALL compute the outcome from the Household, Inventory, Plan and Threat only.
5. THE Simulation_Engine SHALL return an identical outcome (Hours_Survived, final Survival_Meter, per-Event damage and the ordered list of failed Events including Post_Death_Events) for identical Household, Inventory, Plan and Threat inputs, for any two Seed values.
6. WHEN the simulation starts, THE Simulation_Engine SHALL set the Survival_Meter to 100 and evaluate the Events in ascending hour order, using Event_Catalog order for Events that share the same hour.
7. WHEN an Event applies to the Household and its requirement is unmet, THE Simulation_Engine SHALL compute the Event's damage as the Event's damage multiplied by the Threat's multiplier, or, WHERE the Threat sets the Event's damage to a fixed value, that fixed value, SHALL round the result to the nearest whole number with halves rounding up (for example 22.5 becomes 23 and 32.5 becomes 33), and SHALL subtract the rounded damage from the Survival_Meter.
8. WHEN the Event is "The taps run dry", THE Simulation_Engine SHALL compute damage as 35 × (1 − have/need) before the Threat modifier and rounding, with have capped at need, need equal to the Water_Need (Survivors × 1 gallon × 3 days, with no extra amount for Pets), and damage equal to 0 when have is at least need.
9. WHEN an Event has tiered damage, THE Simulation_Engine SHALL apply exactly one tier, the highest-damage tier whose condition the Inventory meets, as the Scenario_Brief defines.
10. WHEN the Event is "Evacuation order", THE Simulation_Engine SHALL apply 5 damage per missing item, capped at 25 before the Threat modifier and rounding, where the items are the packed go-bag, local maps, cash, important documents, the Plan item "car kept at least half full", and, WHEN the Household has at least one Pet, the Plan item "pet-friendly destination" and the single Item_Catalog item "pet food and extra water for your pet".
11. WHEN the Survival_Meter reaches 0 or below at an Event, THE Simulation_Engine SHALL record that Event's hour as the Hours_Survived, SHALL set the Survival_Meter to 0, and SHALL continue to evaluate every remaining applicable Event as a Post_Death_Event, recording for each its pass or fail result and its rounded damage without changing the Survival_Meter, the Hours_Survived or the list of Events presented as Event_Cards.
12. WHEN the Survival_Meter is above 0 after the hour-72 Event, THE Simulation_Engine SHALL report Dawn and an Hours_Survived of 72.
13. THE Simulation_Engine SHALL return an integer Hours_Survived between 0 and 72 inclusive.
14. WHEN the Household increases the quantity of any Inventory or Plan item with all other inputs unchanged, THE Simulation_Engine SHALL produce total damage, summed over all evaluated Events including Post_Death_Events, less than or equal to the total damage before the increase.
15. WHEN the Household applies every Fix in its Autopsy, including the Fix of every Post_Death_Event, THE Simulation_Engine SHALL report Dawn with zero failed Events.
16. IF the Event_Catalog, Item_Catalog or Threat_Catalog fails validation at load time, THEN THE loader SHALL reject the whole catalog, SHALL load no partial data, and SHALL fail with an error that names the invalid catalog and entry.
17. THE Simulation_Engine SHALL contain no DOM access and no network calls.
18. THE Event_Catalog SHALL give every Event a Fix whose source URLs all appear in the Guidance_Doc.
19. THE Simulation_Engine SHALL keep the Survival_Meter at a whole number from 0 to 100 and SHALL NOT let the Survival_Meter fall below 0, so that a subtraction larger than the remaining Survival_Meter leaves the Survival_Meter at 0.

### Requirement 9: Persist state in the browser

**User Story:** As a user, I want my household saved on my device, so that I can come back without re-entering everything.

#### Acceptance Criteria

1. WHEN the user changes the Household, Inventory, Plan, Threat or Unit_System, THE App SHALL save the full state to Storage within 1 second of the change.
2. WHEN the App loads and Storage contains a saved state that passes validation, THE App SHALL restore the saved state within 2 seconds, so that every Household, Inventory, Plan, Threat and Unit_System value equals the saved value.
3. IF Storage contains no saved state, THEN THE App SHALL start with an empty state and SHALL NOT display a message that saved data could not be read.
4. IF the saved state in Storage fails validation or cannot be read, THEN THE App SHALL start with an empty state, leave the stored data unchanged, and display a text message stating that saved data could not be read.
5. IF saving to Storage fails, THEN THE App SHALL keep the current in-memory state and display a text message stating that the changes were not saved.
6. WHEN the user activates the export control, THE App SHALL produce a State_Export file containing the full current state.
7. WHEN the user selects a file with the import control and the file is a valid State_Export, THE App SHALL replace the current state with the imported state and save it to Storage.
8. IF an imported file is invalid (not parseable, wrong structure, a value outside its allowed range, or larger than 5 MB), THEN THE App SHALL keep the current state unchanged and display a text message naming the first problem found.
9. FOR ALL valid App states, importing the State_Export of a state SHALL produce a state equal to the original (round-trip property).
10. WHEN the user activates the delete-all-data control and confirms the action, THE App SHALL remove all App data from Storage, reset the current state to an empty state, and display a text message confirming the deletion.
11. THE App SHALL keep all user data in the browser during Phase 1 and SHALL NOT send user data to any server.

### Requirement 10: Safety advice, branding and tone

**User Story:** As a user, I want only real, sourced advice and a clear statement of who made this app, so that I can trust it and not confuse it with an agency.

#### Acceptance Criteria

1. THE App SHALL display advice only if the advice traces to a statement in the Guidance_Doc, meaning that its data entry names the Guidance_Doc section it comes from and carries that section's source URL. The advice text need not be a verbatim copy of the Guidance_Doc, and THE App SHALL display zero advice items that trace to no statement in the Guidance_Doc.
2. WHEN the App displays a piece of advice, THE App SHALL display, within the same card or list item as that advice, a link to the source URL of every Guidance_Doc section that advice draws on.
3. IF a piece of advice has no source URL in the Guidance_Doc or traces to no statement in the Guidance_Doc, THEN THE App SHALL omit that advice from every screen.
4. THE App SHALL compute displayed quantities using only values from the Guidance_Doc and the 3-day scenario, and THE App SHALL apply no other multiplier, buffer or rounding-up factor. Rounding SHALL occur only on the final displayed value: water rounded up to the nearest 0.1 of the chosen unit, and every other quantity as a whole number.
5. WHERE advice concerns medication or medical devices, THE App SHALL display, in the same card or list item as that advice, a statement that the user should talk to a doctor, pharmacist or medical provider.
6. WHEN the first screen (the Title_Screen of the showtime spec) loads, THE App SHALL display the Unofficial_Notice in the visible viewport without scrolling and without requiring any user action.
7. THE App SHALL display the Unofficial_Notice in the Field_Manual.
8. THE Unofficial_Notice SHALL state that the App is not affiliated with or endorsed by FEMA, CDC, the Red Cross or any agency.
9. THE Unofficial_Notice SHALL state that in a real emergency people should follow local officials.
10. THE App SHALL display zero logos or seals of FEMA, CDC, NWS, the Red Cross or any other organization.
11. THE App SHALL mention an agency by name only as the source of data or guidance, and THE App SHALL NOT use an agency name in the App title, in a headline or in a description of the App's origin, other than in the Unofficial_Notice.
12. THE App SHALL use a tone that is funny and spooky, contains zero depictions or descriptions of gore, blood, dismemberment or graphic injury, and is suitable for readers aged 8 and older.

### Requirement 11: Accessibility and privacy baseline

**User Story:** As a user with accessibility needs, I want to use the whole app with a keyboard and screen reader, so that everyone in my household can use it.

#### Acceptance Criteria

1. THE App SHALL make every function operable by keyboard alone, using only Tab, Shift+Tab, Enter, Space, Escape and arrow keys, with no keyboard trap and a focus order that follows the visual reading order.
2. THE App SHALL show a visible focus indicator on every focusable element, with a contrast ratio of at least 3:1 against adjacent colors.
3. THE App SHALL provide a non-empty accessible name, exposed to screen readers, for every control and every status text.
4. THE App SHALL meet WCAG 2.1 AA color contrast: at least 4.5:1 for normal text, at least 3:1 for large text (18pt or 14pt bold and above), and at least 3:1 for interactive component boundaries and icons.
5. THE App SHALL convey every status with text or an icon in addition to color, so that the status remains distinguishable when the display is rendered in grayscale.
6. WHILE the Reduced_Motion_Preference is set, THE App SHALL show no animation, and every state change SHALL appear within 100 ms and without movement or transition effects.
7. THE App SHALL send no analytics requests, no tracking requests and no network requests carrying user data during Phase 1, so that a session covering all app functions records zero such outbound requests.
8. THE App SHALL require no account, sign-in or registration to reach any function during Phase 1.
9. THE App SHALL put every user-facing string, including screen-reader labels and error messages, in `src/i18n/en.json` and no hard-coded copy in `src/ui`.
10. IF a keyboard-only or screen-reader user triggers an error or validation failure, THEN THE App SHALL move focus to the error message or the first invalid field and expose the error text to screen readers within 1 second, while retaining all entered data.

### Requirement 12: Haunted-house visual identity

**User Story:** As a user, I want a friendly-spooky cartoon haunted-house look in which every spooky element helps me use the app, so that the app is memorable and its feedback is instant and clear.

#### Acceptance Criteria

1. THE App SHALL render every screen with the haunted-house visual identity defined in `.kiro/steering/art-direction.md`, including at least one Scene_Element and at least one Zombie_Illustration. THE App MAY use Duct_Tape_Elements, torn-page edges and Stamped_Labels as accents where they fit.
2. THE App SHALL render every Zombie_Illustration as hand-drawn cartoon inline SVG, and THE App SHALL include zero stock photographs, zero raster images of zombies, zero third-party logos and zero characters, names or look-alikes from any existing game or film. THE App MAY use fonts, images and sounds that are licensed under OFL, CC0 or CC-BY.
3. THE App SHALL define colors (exactly one palette), font sizes (exactly one type scale), spacing and border styles once as Design_Tokens, and THE App SHALL reference the Design_Tokens for all colors, font sizes, spacing and border styles on every screen, with zero hard-coded values outside the Design_Token definitions.
4. THE App SHALL give each decorative inline SVG, the 3D_Canvas of the showtime spec and each decorative Scene_Element (house, fog, ghost guide, avatars, in SVG or in 3D) an empty text alternative (`alt=""` or `aria-hidden="true"`) and each informative inline SVG an accessible name of 1 to 150 characters.
5. WHEN the Survival_Clock value changes, THE Survival_Clock SHALL show the Hours_Survived on a Stamped_Label together with a Zombie_Illustration in a zombified variant while the Hours_Survived is below 72 and in a dawn variant when the Hours_Survived is 72, so that the change is visible as instant feedback.
6. THE Event_Card SHALL show its pass or fail outcome on a Stamped_Label with the text "PASS" or "FAIL" and an icon, together with a Zombie_Illustration that relates to the Event, so that the visual reinforces the lesson in the "In real life:" line.
7. THE Autopsy SHALL render each Fix as a checklist entry in the haunted-house style with a torn-page accent, and WHEN the user marks a Fix as done, THE Autopsy SHALL show a Stamped_Label with the text "DONE" on that entry.
8. THE App SHALL place every Zombie_Illustration, Stamped_Label and Duct_Tape_Element on or attached to a functional component (the Survival_Clock, an Event_Card, the result screen, an Autopsy entry, the Unofficial_Notice or a form section). Scene_Elements MAY form the background of a screen.
9. THE App SHALL bundle every font, image and sound with the build and load them only from the App's own origin, with zero requests to Google Fonts or any CDN, and THE README SHALL credit each font, image and sound with its name, author and license.
10. THE App SHALL use an original hand-drawn cartoon ghost SVG as its favicon (`public/favicon.svg`), with no third-party logo.
11. WHILE the Reduced_Motion_Preference is set, THE App SHALL render every Scene_Element without motion.
12. THE project SHALL keep the art direction in `.kiro/steering/art-direction.md`, and the "Visual identity" line of `.kiro/steering/product.md` SHALL point to that file.
13. THE App SHALL license every font, image and sound it ships under OFL, CC0 or CC-BY, and the project SHALL keep a record of each file's name, author, license and source URL.
14. THE Family_Avatars and the Ghost_Guide of the game-feel spec SHALL be Scene_Elements that MAY appear inside functional components.

### Requirement 13: Phase 1 quality gates

**User Story:** As a maintainer, I want Phase 1 verified by automated tests, so that it can be deployed with confidence.

#### Acceptance Criteria

1. THE project SHALL provide the npm scripts `dev`, `test`, `test:e2e` and `build`, and each of `test`, `test:e2e` and `build` SHALL exit with code 0 when it succeeds and a non-zero code when it fails.
2. THE project SHALL compile with TypeScript `strict` mode enabled, and IF the TypeScript compiler reports one or more errors, THEN `npm run build` SHALL exit with a non-zero code and produce no build output.
3. THE project SHALL place pure logic (code that does not reference `document`, `window` or any DOM type) only in `src/model`, `src/sim`, `src/data` and `src/services`, and SHALL place DOM code only in `src/ui`.
4. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that adding any one supply or Plan item to any valid input never reduces Hours_Survived.
5. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that Hours_Survived is a whole number from 0 to 72 inclusive for any valid input.
6. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that two simulation runs with identical inputs and any two Seeds produce identical outcomes, including Hours_Survived, the ordered list of Events, the ordered list of failed Events including Post_Death_Events and the Zombified or Dawn result.
7. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that applying every Autopsy Fix, including the Fix of every Post_Death_Event, to any outcome gives Hours_Survived equal to 72 and Dawn.
8. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that every failed Event in an Autopsy, including every Post_Death_Event, has a Fix with at least one source URL, every one of which appears verbatim in the Guidance_Doc, and lists at least one Missing_Part that the Household does not already have.
9. THE test suite SHALL include a fast-check property, run for at least 100 generated cases with Survivors from 1 to 20 and any number of Pets, that the Water_Need equals Survivors × 1 gallon × 3 days with no change when Pets are added, and that switching the Unit_System between US and metric any number of times leaves the stored water value exactly equal to the original.
10. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that every Event's damage after threat modifiers is a whole number rounded to nearest with halves rounding up, that the Survival_Meter is always a whole number from 0 to 100, and that Post_Death_Events leave Hours_Survived unchanged.
11. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that importing the export of any valid state yields a state deeply equal to the original.
12. THE test suite SHALL encode these Scenario_Brief balance targets as tests: a family of 2 adults, 2 children and a dog with nothing prepared in a hurricane is Zombified between hour 13 and hour 15 inclusive; the same family with every Fix applied survives 72 hours; a family with only water, food and flashlights is Zombified between hour 24 and hour 72 inclusive.
13. THE end-to-end tests SHALL verify that an unprepared family reaches a Zombified result with Hours_Survived below 72.
14. THE end-to-end tests SHALL verify that a fully prepared family reaches a Dawn result with Hours_Survived equal to 72.
15. THE end-to-end tests SHALL verify that the print view contains exactly one Wallet_Card for each Survivor, with the number of Wallet_Cards equal to the number of Survivors.
16. THE end-to-end tests SHALL verify that, for a Zombified family, the Autopsy lists failed Events after the hour of death labelled "would have got you later" while no Event_Card is shown for them.
17. WHEN `npm run build` runs, THE project SHALL produce a static build containing no server-side runtime dependency, and SHALL exit with code 0 only if the build output can be served by Netlify as static files.
18. THE README SHALL list every third-party library, font, image, sound and data source used by the project, and SHALL state the license name for each entry.

---

# PHASE 2: Threat lookup, Zombie radio, sharing and offline support

### Requirement 14: Pick a city or share location

**User Story:** As a US user, I want to pick my city or share my location, so that the scenario uses my real local threat.

#### Acceptance Criteria

1. THE App SHALL bundle the City_List built only from the Census_Gazetteer, containing every incorporated place and CDP of the 50 US states and the District of Columbia (territories excluded by USPS state code), each with name (1 to 100 characters), state (2-letter postal abbreviation), latitude (-90 to 90 decimal degrees), longitude (-180 to 180 decimal degrees) and a unique GEOID. THE City_List SHALL contain no population data and SHALL include Urban Honolulu, HI (GEOID 1571550).
2. WHEN the user types into the city search field, THE App SHALL list up to 10 City_List entries whose name contains the typed text, ignoring letter case, within 200 milliseconds of the last keystroke. THE App SHALL order the entries in three groups: names equal to the typed text, then names that start with the typed text, then the remaining names that contain it. Within each group THE App SHALL sort by name and then by state, both ascending and ignoring letter case.
3. WHEN the user presses the Up, Down and Enter keys in the city search results, THE App SHALL move the highlight between entries and select the highlighted city, so that a city can be chosen without a pointing device.
4. IF the typed text is contained in no City_List entry name (criterion 2), THEN THE App SHALL display a text message indicating that no city was found and keep the search field content unchanged.
5. WHEN the user activates the share-location control, THE App SHALL request the browser's geolocation permission.
6. WHEN the user selects a city or the browser grants location, THE Location_Service SHALL pass the latitude and longitude to the FEMA_Client first. WHEN the FEMA_Client returns a county, THE Location_Service SHALL then pass the same latitude and longitude to the NWS_Client. IF the FEMA_Client returns no county or returns an error, THEN THE Location_Service SHALL NOT call the NWS_Client.
7. WHILE the user has not selected a city and has not granted location, THE App SHALL make no network request to FEMA or NWS.
8. IF the user denies location permission, THEN THE App SHALL display a text message indicating that permission was denied, offer the manual Threat choice, and keep the city search available.
9. IF the browser does not return a position within 10 seconds or reports that geolocation is unavailable, THEN THE App SHALL display a text message indicating that location could not be determined, offer the manual Threat choice, and keep the city search available.
10. THE App SHALL treat a location as in the United States only if the FEMA_Client returns a county for its coordinates. IF the FEMA_Client returns no county, THEN THE App SHALL offer the manual Threat choice, display a text message that the lookup covers the US only, and SHALL NOT call the NWS_Client.
11. THE App SHALL send only latitude and longitude to FEMA and NWS and no other user data.
12. THE README SHALL credit the US Census Bureau 2020 Gazetteer, a public domain data source, as the single source of the City_List.

### Requirement 15: Look up the county's real threat

**User Story:** As a US user, I want the scenario to use my county's highest-rated hazard, so that the simulation reflects my real risk.

#### Acceptance Criteria

1. WHEN the FEMA_Client receives coordinates, THE FEMA_Client SHALL query `https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/National_Risk_Index_Counties/FeatureServer/0/query` with `geometry={lon},{lat}`, `geometryType=esriGeometryPoint`, `inSR=4326`, `spatialRel=esriSpatialRelIntersects`, `returnGeometry=false` and `f=json`, where lat is a number from -90 to 90 and lon is a number from -180 to 180.
2. THE FEMA_Client SHALL limit `outFields` to the county name, the state and the rating fields HRCN_RISKR, TRND_RISKR, IFLD_RISKR, CFLD_RISKR, WFIR_RISKR, ERQK_RISKR, WNTW_RISKR, CWAV_RISKR, ISTM_RISKR and HWAV_RISKR.
3. THE FEMA_Client SHALL map hurricane to HRCN, tornado to TRND, flood to IFLD or CFLD, wildfire to WFIR, earthquake to ERQK, winter storm to WNTW, CWAV or ISTM, and heat wave to HWAV.
4. WHEN a Threat maps to several fields, THE FEMA_Client SHALL use the highest Hazard_Rating among those fields.
5. THE FEMA_Client SHALL rank Hazard_Ratings from highest to lowest as "Very High", "Relatively High", "Relatively Moderate", "Relatively Low", "Very Low".
6. THE FEMA_Client SHALL treat "No Rating", "Not Applicable", "Insufficient Data", null and missing field values as not rated and exclude them from the highest-rated choice.
7. WHEN the response contains at least one rated Threat, THE App SHALL use the highest-rated Threat as the scenario Threat.
8. WHEN two or more Threats share the highest Hazard_Rating, THE App SHALL choose the Threat that appears first in this fixed order: hurricane, tornado, flood, wildfire, earthquake, winter storm, heat wave.
9. WHEN the lookup succeeds with a county feature, THE App SHALL display the county name, the state, the Hazard_Rating of each of the 7 Threats (showing "Not rated" for unrated Threats) and the text "National Risk Index, FEMA" as credit.
10. IF the response has a county feature and every Threat is not rated, THEN THE App SHALL offer the manual Threat choice, display a text message stating that no county rating is available for the location, and keep the entered coordinates. The location is in the US because a county was returned, so THE Location_Service SHALL still call the NWS_Client. IF the response has no county feature, THEN THE App SHALL apply Requirement 14 criterion 10.
11. IF the request fails, returns a non-success status, returns malformed JSON or does not complete within 8 seconds, THEN THE FEMA_Client SHALL return a typed error that distinguishes network failure, non-success status, malformed response and timeout, and includes a message, and THE App SHALL offer the manual Threat choice, display that message as text, and SHALL NOT call the NWS_Client.
12. WHEN the user selects a Threat manually, THE App SHALL replace the looked-up Threat with the selected Threat as the scenario Threat, whether or not the lookup succeeded.
13. THE FEMA_Client SHALL contain no DOM access.

### Requirement 16: Zombie radio

**User Story:** As a US user, I want to see real active weather alerts for my location, so that the story connects to what is happening around me.

#### Acceptance Criteria

1. WHEN the FEMA_Client has returned a county for the coordinates, THE NWS_Client SHALL request `https://api.weather.gov/alerts/active?point={lat},{lon}` once per lookup, with latitude and longitude each rounded to at most 4 decimal places.
2. WHEN the NWS_Client returns one or more active alerts, THE Zombie_Radio SHALL list each alert, up to a maximum of 50 alerts, showing its event name, headline and effective period (start and end date-time in the user's local time zone), and SHALL show the text "Showing 50 of N alerts" if more than 50 alerts are returned.
3. WHEN the NWS_Client returns zero active alerts, THE Zombie_Radio SHALL display a text empty state stating that no active alerts exist for the location.
4. IF the NWS request fails to connect, returns a non-success HTTP status, returns malformed JSON, or receives no complete response within 8 seconds, THEN THE NWS_Client SHALL return a typed error identifying the failure category (network, status, parse or timeout), and THE Zombie_Radio SHALL display a text message that alerts could not be loaded, together with a retry control, and SHALL retain any previously displayed alert list.
5. IF the FEMA_Client returned no county for the coordinates, THEN THE Zombie_Radio SHALL display a text message that alerts cover the US only, and THE NWS_Client SHALL NOT send a request.
6. IF the FEMA_Client returned an error (network failure, non-success status, malformed response or timeout) for the coordinates, THEN THE Zombie_Radio SHALL display a text message that alerts are unavailable because the location could not be checked, and THE NWS_Client SHALL NOT send a request.
7. WHILE the device is offline, THE Zombie_Radio SHALL display a text message that alerts need an internet connection, and THE NWS_Client SHALL NOT send a request.
8. THE Zombie_Radio SHALL display the text "National Weather Service" as the data source and SHALL display the Unofficial_Notice whenever alerts, an empty state or an error message is shown.
9. WHEN the Zombie_Radio content changes, THE App SHALL announce the change within 1 second in a region with `aria-live="polite"`.
10. THE NWS_Client SHALL contain no DOM access.
11. THE NWS_Client SHALL send the alerts request as a plain GET with no custom request headers, including no User-Agent header, because browsers do not let page code set User-Agent and any custom header triggers a CORS preflight request.

### Requirement 17: Share the plan by link and QR code

**User Story:** As a parent, I want to share my plan with family by link or QR code, so that they can open the same plan on their phones.

#### Acceptance Criteria

1. WHEN the user activates the share control, THE Share_Codec SHALL encode the Plan, excluding the Inventory, into a string of at most 2,000 characters that is valid in a URL fragment.
2. WHEN the user activates the share control, THE App SHALL show a Share_Link and a QR code for that Share_Link within 1 second.
3. THE Share_Link SHALL hold the Plan only in the URL fragment, so that the Plan is not included in the path or query string of any request sent to a server.
4. WHEN the App opens with a Share_Link whose fragment is well-formed and no longer than 2,000 characters, THE App SHALL decode the fragment and load the Plan within 1 second.
5. IF the fragment is malformed or longer than 2,000 characters, THEN THE App SHALL ignore the fragment, keep any previously stored Plan unchanged, and display a text message stating that the link could not be read.
6. FOR ALL valid Plans whose encoded form is at most 2,000 characters, `decodeShare(encodeShare(plan))` SHALL equal the Plan (round-trip property).
7. WHEN the user activates the copy control, THE App SHALL copy the Share_Link to the clipboard and announce "copied" in a polite live region within 1 second.
8. IF copying the Share_Link to the clipboard fails, THEN THE App SHALL display the Share_Link as selectable text and announce the failure in a polite live region.
9. THE QR code SHALL have a text alternative that contains the full Share_Link.
10. WHEN the App generates the QR code, THE App SHALL generate it in the browser and send 0 network requests for that generation.

### Requirement 18: Work offline

**User Story:** As a user in an emergency, I want the app to keep working without internet, so that I can still use my plan.

#### Acceptance Criteria

1. WHEN the App has finished loading online once, THE Service_Worker SHALL cache all static assets required to start the App, so that the App opens and reaches its start screen within 3 seconds while the device is offline.
2. WHILE the device is offline, THE App SHALL run the full simulation, Autopsy, Replay and Field_Manual using only the cached assets and Storage, with no feature in those four areas showing an error or missing content because of the lack of connectivity.
3. WHILE the device is offline, THE App SHALL display, in place of each FEMA and NWS feature, a text message stating that the feature needs an internet connection and that the rest of the App remains available.
4. WHEN a new App version has been downloaded and is waiting to activate, THE App SHALL display a text notice within 5 seconds offering a reload action, and THE App SHALL keep the current version running and preserve unsaved user input until the user selects the reload action.
5. WHEN the user selects the reload action, THE App SHALL activate the new version and reload, and THE App SHALL retain all data held in Storage before the reload.
6. IF caching of static assets fails, THEN THE Service_Worker SHALL leave the App running in online mode, and THE App SHALL display a text message stating that offline use is unavailable.
7. THE App SHALL provide a web manifest that includes at least one icon of 192x192 pixels and one icon of 512x512 pixels, and none of the icons SHALL contain a third-party logo.
8. THE Service_Worker SHALL cache the City_List file together with the other static assets, so that the city search works while the device is offline.

### Requirement 19: Phase 2 privacy rules

**User Story:** As a privacy-minded user, I want my data to stay in my browser, so that I stay in control.

#### Acceptance Criteria

1. THE App SHALL issue requests to remote hosts only from code in `src/services`, and only to the FEMA and NWS endpoints. Requests to the App's own origin for its static assets and the Service_Worker are the only other requests the App SHALL issue.
2. WHEN the App issues a request to FEMA or NWS, THE App SHALL include only the latitude and longitude of the selected location as user-derived data, and SHALL NOT include any other user-entered text, stored preferences, device identifiers or custom request headers.
3. WHEN the user chooses a Threat manually without selecting a city and without granting location permission, THE App SHALL make 0 network requests other than own-origin requests for the App's static assets and the Service_Worker.
4. THE App SHALL contain no analytics, tracking, or advertising code, and SHALL make 0 network requests to any host other than FEMA, NWS and the App's own origin. Own-origin requests SHALL fetch only the App's static assets and the Service_Worker script and SHALL carry no user data. THE App SHALL load fonts only from the App's own origin and SHALL make 0 requests to Google Fonts or any CDN.
5. WHEN the user first reaches a point where a lookup can be started, and before the first request is sent, THE App SHALL display visible text stating that the selected coordinates are sent to FEMA and NWS.
6. IF a lookup request to FEMA or NWS fails or does not respond within 10 seconds, THEN THE App SHALL cancel the request, display an error message indicating the lookup failed, send no further requests to any other host as a fallback, and retain the user's current Threat and location selection.

### Requirement 20: Phase 2 quality gates

**User Story:** As a maintainer, I want Phase 2 verified independently, so that it can be deployed without Phase 3.

#### Acceptance Criteria

1. THE test suite SHALL include unit tests for the FEMA_Client, using mocked responses, in which each of the following has at least one test with a pass/fail assertion: request parameters sent, field mapping from response to internal fields, rating ranking order, ties between equal ratings (resolved by the fixed Threat order in Requirement 15, with the same input always giving the same result), not-rated values (excluded from the highest-rated choice), an empty result set (returns a no-county result without error), a request timeout (returns a timeout error and no partial data), and malformed JSON (returns a parse error and no partial data).
2. THE test suite SHALL include unit tests for the NWS_Client, using mocked responses, in which each of the following has at least one test with a pass/fail assertion: a response containing one or more alerts (alerts are mapped to internal fields), a response containing zero alerts (returns an empty list without error), a non-success response (returns an error), a request timeout (returns a timeout error and no partial data), and the request shape (a plain GET whose `fetch` options contain no custom headers and no User-Agent).
3. THE test suite SHALL include unit tests for the Location_Service, using mocked clients, that assert the NWS_Client is called exactly once after the FEMA_Client returns a county, and is called zero times when the FEMA_Client returns no county, a network error, a non-success status, a malformed response or a timeout.
4. THE test suite SHALL include a fast-check property test that runs at least 100 generated Plans and asserts `decodeShare(encodeShare(plan))` deeply equals the original Plan for every run.
5. WHEN the end-to-end tests run with mocked FEMA and NWS responses, THE end-to-end tests SHALL verify that selecting a city causes the App to display a scenario Threat derived from the mocked highest-ranked hazard for that city, that the NWS request is sent only after the mocked FEMA response contains a county, and that no NWS request is sent when the mocked FEMA response contains no county.
6. WHEN the end-to-end tests load the App online once, switch the browser to offline mode and reload the App, THE end-to-end tests SHALL verify that the App's main screen renders with no failed page-load requests and no uncaught errors.
7. WHEN `npm run build` and `npm test` run on the Phase 2 code, THE project SHALL complete both commands with exit code 0, with every Phase 1 test passing and zero failing or skipped tests.
8. THE README SHALL contain a credits section that names FEMA's National Risk Index, the National Weather Service alerts API, the US Census Bureau 2020 Gazetteer, the QR-code library and `vite-plugin-pwa`, and states the license of each.
9. IF any test required by criteria 1 to 6 fails, THEN THE project SHALL report a non-zero exit code from `npm test` or `npm run test:e2e` and identify the failing test by name in its output.

---

# PHASE 3: Extra polish and the optional outbreak drill

### Requirement 21: Extra accessibility and visual polish

**User Story:** As a user, I want a polished and accessible interface on every screen and device, so that the whole family can use the app.

#### Acceptance Criteria

1. WHEN an automated WCAG 2.1 AA accessibility check is run against any screen, THE App SHALL produce zero violations.
2. WHILE the Reduced_Motion_Preference is set, THE App SHALL render every CSS transition and animation with a duration of 0 seconds.
3. WHEN the viewport width is between 320 and 1920 CSS pixels, THE App SHALL render every screen with a document scroll width no greater than the viewport width.
4. WHEN the Field_Manual is printed in black and white, THE App SHALL render all text with a contrast ratio of at least 4.5:1 against the page background, and SHALL NOT convey any information by color alone.
5. IF an inline SVG fails to render, THEN THE App SHALL keep the surrounding text content visible and operable, and SHALL NOT display a broken-image indicator.

### Requirement 22: Outbreak drill (optional, final item)

**User Story:** As a parent, I want to practice my plan against a timer, so that my household rehearses it.

#### Acceptance Criteria

1. THE Outbreak_Drill SHALL be optional and SHALL be the final item implemented in the project, so that Phase 1 and Phase 2 are complete, tested and deployable without it and no Phase 1 or Phase 2 requirement depends on it.
2. WHEN the user starts the Outbreak_Drill, THE App SHALL start a visible timer at 00:00 that increments once per second and displays elapsed time in minutes and seconds, and SHALL list every item from the Guidance_Doc "Plan" section as a rehearsal item.
3. IF the Guidance_Doc "Plan" section contains no items or cannot be loaded, THEN THE App SHALL NOT start the timer and SHALL show an error message indicating that no Plan items are available.
4. WHEN the user marks a Plan item as practiced while the timer runs, THE App SHALL record the elapsed time for that item, in whole seconds, and display it next to the item within 1 second.
5. WHEN the user stops the Outbreak_Drill, THE App SHALL stop the timer and show the total elapsed time in minutes and seconds, the practiced items with their recorded times, and the count of Plan items not practiced.
6. WHEN the user stops the Outbreak_Drill, THE App SHALL save the drill results (total time, practiced items with recorded times, and the date and time of the drill) to Storage within 2 seconds.
7. IF saving the drill results to Storage fails, THEN THE App SHALL keep the results visible on screen and SHALL show an error message indicating that the save failed.
8. THE Outbreak_Drill SHALL show only Plan items and wording taken from the Guidance_Doc, and SHALL NOT display any target time, goal time, or time labelled as recommended.
9. WHILE the Outbreak_Drill runs, THE App SHALL expose the timer value to screen readers at no more than one announcement per 60 seconds.
10. WHILE the Reduced_Motion_Preference is set, THE Outbreak_Drill SHALL update the timer text without animation or transitions.
11. THE Outbreak_Drill SHALL allow starting, marking items as practiced, and stopping using the keyboard alone, with a visible focus indicator on the focused control.

### Requirement 23: Phase 3 quality gates

**User Story:** As a maintainer, I want Phase 3 verified independently, so that the finished app is ready to deploy.

#### Acceptance Criteria

1. WHERE the Outbreak_Drill is implemented, WHEN `npm run test:e2e` runs, THE end-to-end tests SHALL complete an Outbreak_Drill that marks at least 2 items as practiced and assert that each practiced item shows a recorded time and that an item not practiced shows no recorded time.
2. WHEN `npm run test:e2e` runs, THE end-to-end tests SHALL run an automated accessibility scan on each main screen, including the Outbreak_Drill screen WHERE the Outbreak_Drill is implemented, and fail IF the scan reports any violation.
3. WHEN `npm run build`, `npm test` and `npm run test:e2e` are run on a clean checkout after `npm install`, THE project SHALL complete each command with exit code 0 and 0 failed or skipped tests.
4. WHERE Phase 3 adds a dependency or data source, THE README SHALL list it with its name, version (for dependencies) or URL (for data sources), and license identifier.
5. IF a dependency is added in Phase 3 that is not allowed in `.kiro/steering/tech.md`, THEN THE `docs/progress-log.md` SHALL contain an entry for it stating the dependency name, version, license and the reason it was added.
