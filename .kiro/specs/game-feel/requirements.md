# Requirements Document

## Introduction

Game-feel is a feature spec for Zombie-Ready, separate from the main `zombie-ready` spec. It turns the existing 72-hour simulation into a game that is fun to play and visually memorable, for a Costume Contest entry. The target look is a cozy, friendly-spooky animated Halloween film: a cartoon haunted house with glowing ghost greens and purples against deep night blues, warm candle and flashlight light, soft fog, rounded shapes and bouncy squash-and-stretch animation. It is not horror, and it is safe for children aged 8 and older.

The feature adds ten things: a full-screen Night_Stage with a Timeline, Family_Avatars that react to events, a Ghost_Guide mascot, a Courage_Candle that shows the Survival_Meter, timed Decision_Moments, a Flashlight_Moment, a Go_Bag_Game, Star_Ratings and Badges, a Share_Card image, and optional Sound_Effects. It also adds a new art direction, saved as `.kiro/steering/art-direction.md`, and a display font.

All existing rules still apply. Safety advice comes only from `docs/official-guidance.md`. Events, damage values and threat modifiers come only from `docs/scenario-brief.md`. Accessibility, privacy, branding and unofficial-status rules from `.kiro/steering/product.md` stay in force. Architecture rules from `.kiro/steering/tech.md` and `.kiro/steering/structure.md` stay in force: pure logic in `src/model`, `src/sim` and `src/data`, DOM code only in `src/ui`, all user-facing copy in `src/i18n/en.json`.

Decisions are a separate input from supplies. The Simulation_Engine keeps its current inputs and gains one optional input, the Decision_Answers. With no Decision_Answers the engine returns exactly the result it returns today. The Survival_Clock on the Supplies_Screen never includes any Decision_Bonus.

Implementation priority (Requirement 21): shared foundation first, then the biggest visual and fun wins (Night_Stage, Family_Avatars, Ghost_Guide, Courage_Candle, Decision_Moments), then the Flashlight_Moment and Go_Bag_Game, then Star_Ratings, Badges, Share_Card and Sound_Effects.

## Glossary

Terms defined in the main spec are reused unchanged: App, Household, Survivor, Survivor_Type, Pet, Inventory, Plan, Item_Catalog, Event_Catalog, Threat, Threat_Catalog, Event, Simulation_Engine, Survival_Meter, Hours_Survived, Zombified, Dawn, Post_Death_Event, Survival_Clock, Event_Card, Autopsy, Fix, Replay, Seed, Storage, State_Export, Guidance_Doc, Scenario_Brief, I18n_Catalog, Design_Tokens, Scene_Element, Stamped_Label, Zombie_Illustration, Reduced_Motion_Preference, Unofficial_Notice, Supplies_Screen, Threat_Screen, Service_Worker.

- **Night_Stage**: The full-screen scene of The Night screen. It shows the House_View of the Household's home at night (House_3D, or the Simple_Stage cross-section as its fallback, as the showtime spec defines), with one room in focus.
- **Stage_Room**: One room of the Night_Stage. The set of rooms is kitchen, garage, living room, bedroom, bathroom, front door, basement and yard.
- **Room_Map**: The data that assigns exactly one Stage_Room to every Event and to every Decision_Question.
- **Timeline**: The strip across the top of the Night_Stage that spans hours 0 to 72 and shows progress and past outcomes.
- **Timeline_Node**: One marker on the Timeline for a presented Event_Card or Decision_Moment.
- **Family_Avatar**: A cartoon figure on the Night_Stage for one Survivor (by Survivor_Type) or one Pet (by type).
- **Avatar_Reaction**: One of the Family_Avatar states idle, cheer, wince, shrug, zombified and celebrate.
- **Ghost_Guide**: The App's original mascot, a small friendly lantern ghost named "Wick", drawn as inline SVG, or as a House_3D model while the Active_Renderer of the showtime spec is 3D.
- **Speech_Bubble**: The short text balloon in which the Ghost_Guide speaks.
- **Courage_Candle**: The display of the Survival_Meter as a candle that melts as the Survival_Meter falls. The Survival_Meter number is always shown as text beside it.
- **Low_Meter**: A Survival_Meter value of 30 or less.
- **Decision_Moment**: A pause in the night in which the App shows a Decision_Card.
- **Decision_Card**: The card that asks one Decision_Question, offers three options and runs a 10-second countdown.
- **Decision_Question**: One entry of the Decision_Catalog: a prompt, three options, one correct option, an explanation and source URLs.
- **Decision_Catalog**: The validated data in `src/data/decisions.json`.
- **Decision_Schedule**: The data that gives, for each Threat, the fixed hours of its 3 or 4 Decision_Slots.
- **Decision_Slot**: One scheduled position in the night, with a fixed hour, at which one Decision_Question is asked.
- **Decision_Answers**: A map from Decision_Slot to one of correct, wrong or unanswered. A timeout, a skipped night and a Next activation on a pending Decision_Card all count as unanswered.
- **Decision_Bonus**: The Survival_Meter points a correct Decision_Answer restores: 5 points, capped so the Survival_Meter never exceeds 100.
- **Quick_Thinking_Gain**: The difference between the result of a run with its Decision_Answers and the result of the same run with every Decision_Slot unanswered.
- **Baseline_Run**: The Simulation_Engine result for the night's Household, Inventory, Plan, Threat and Seed with every Decision_Slot unanswered. It is computed once when the night starts and does not change during the night.
- **Current_Run**: The Simulation_Engine result computed with the Decision_Answers recorded so far in the night. It starts equal to the Baseline_Run and is replaced by a new run each time a Decision_Answer is recorded.
- **Final_Run**: The Current_Run at the end of the night, computed with the final Decision_Answers.
- **Threat_Section_Map**: The mapping from Threat to Guidance_Doc sections: hurricane to Hurricanes and Floods; tornado to Tornadoes; flood to Floods; wildfire to Wildfires; earthquake to Earthquakes; winterStorm to Winter weather; heatWave to Extreme heat; powerOutage to Power outages.
- **Guidance_URL**: A section URL that appears in the Guidance_Doc, for example `https://www.ready.gov/floods`.
- **Timer_Setting**: The user setting "no timer". While it is on, every countdown in the App is off.
- **Flashlight_Moment**: The short interlude at the "Lights out" Event in which the scene goes dark and a light beam is moved to find the kit.
- **Kit_Beam**: The circle of light that follows the pointer or the arrow keys during the Flashlight_Moment.
- **Go_Bag_Game**: The 20-second mini-game at the "Evacuation order" Event.
- **Go_Bag_Item**: A scattered item of the Go_Bag_Game that is on the kit list of the Guidance_Doc "Kit" section.
- **Decoy_Item**: A silly scattered item that is not on the kit list, such as a rubber chicken, a disco ball or a lava lamp.
- **Go_Bag_Report**: The list shown after the Go_Bag_Game of the Go_Bag_Items that were packed and missed.
- **Star_Rating**: A whole number from 1 to 3 awarded at Dawn from the final Survival_Meter, or 0 when the Household is Zombified.
- **Badge**: A named milestone the user earns: First_Dawn, Three_Stars, Quick_Thinker, Full_Go_Bag and Beam_Finder.
- **Badge_Shelf**: The list of all Badges on the Result screen, each marked earned or locked in text.
- **Share_Card**: A downloadable PNG image of a result, drawn in the browser with canvas.
- **Sound_Effect**: One short sound: thunder, creak, ghost giggle, candle puff or dawn chime.
- **Sound_Toggle**: The always-visible control that turns Sound_Effects on or off.
- **Art_Direction_File**: The file `.kiro/steering/art-direction.md`.
- **Display_Font**: The self-hosted playful spooky font, licensed under the SIL Open Font License, used for headings and Stamped_Labels. Atkinson Hyperlegible stays the body font.
- **Review_Pass**: One cycle of taking Playwright screenshots at 1280 px and 390 px wide, comparing them with the Art_Direction_File and fixing the differences.
- **Asset_Record**: The project file that lists each shipped font, image and sound with its name, author, license and source URL.

---

## Requirements

### Requirement 1: Night stage scene

**User Story:** As a player, I want The Night to be one full-screen scene of my home, so that the 72 hours feel like a story I am inside and not a list of cards.

#### Acceptance Criteria

1. WHEN the user starts the night, THE App SHALL display the Night_Stage filling the viewport height and width, showing the House_View of a home at night (House_3D, or the Simple_Stage cross-section as its fallback, showtime Requirements 42 and 48), within 1 second.
2. WHEN an Event_Card is presented, THE Night_Stage SHALL bring the Stage_Room assigned to that Event by the Room_Map into focus and place the Event_Card in that room.
3. THE Room_Map SHALL assign exactly one Stage_Room to every Event of the Event_Catalog, and THE Room_Map SHALL assign the kitchen to "Hiss in the kitchen" and the garage to "The generator in the garage".
4. IF the Room_Map lacks an Event of the Event_Catalog or names a room that is not a Stage_Room, THEN THE loader SHALL reject the Room_Map and fail with an error that names the Room_Map and the entry.
5. THE Night_Stage SHALL show only the current Event_Card or Decision_Card, in the Card_Panel of the stage, and SHALL remove the previous card from view when the next card appears; the cards already presented stay visible only as list items of the Timeline_Track of showtime Requirement 10, which replaces the row of Timeline pills.
6. WHEN a card appears, THE Night_Stage SHALL move keyboard focus to the heading of that card, and THE Night_Stage SHALL keep the Next control and the skip control in the same position on screen for the whole night.
7. WHEN the user activates the Next button, OR presses Enter or Space while focus is on the card heading or on the stage itself, THE Night_Stage SHALL advance to the next card. THE Night_Stage SHALL ignore auto-repeated key events, so that holding a key advances by one card only.
8. WHILE keyboard focus is on a control other than the card heading, THE Night_Stage SHALL leave the default action of Enter and Space to that control.
9. WHEN the viewport width is 390 CSS pixels, THE Night_Stage SHALL show the focused Stage_Room at full width with the card readable at a body text size of at least 16 CSS pixels, and the document scroll width SHALL not exceed the viewport width.
10. WHEN the focus changes from one Stage_Room to another, THE Night_Stage SHALL move the view into the new room with the Camera_Pan of showtime Requirement 3, which lasts 600 milliseconds or less, WHILE the Reduced_Motion_Preference is not set, and SHALL cut to the new room instantly WHILE the Reduced_Motion_Preference is set.
11. THE Night_Stage SHALL present the same Event_Cards in the same order, with the same outcomes, damage and Survival_Meter values, as the current Night screen for the same Household, Inventory, Plan, Threat and Decision_Answers.
12. THE Event_Card SHALL keep the existing content of Requirement 4 of the main spec: hour, title, story line, PASS or FAIL text with icon, damage, Survival_Meter value, the "In real life:" line and its source links.

### Requirement 2: Timeline

**User Story:** As a player, I want to see the whole 72-hour night across the top, so that I know how far I have come and how each hour went.

#### Acceptance Criteria

1. THE Timeline SHALL be the Timeline_Track of showtime Requirement 10: a track that spans hours 0 to 72 in proportion to time, with a Track_Marker for every Event and Decision_Slot of the night, and with one list item (a Timeline_Node) only for every card already presented and for the current card.
2. WHEN an Event_Card has been presented, THE Timeline SHALL show its Timeline_Node with the text "PASS" or "FAIL" and a matching icon, in addition to any color.
3. WHEN a Decision_Card has been answered, THE Timeline SHALL show its Timeline_Node with the text "Right", "Wrong" or "No answer" and a matching icon.
4. THE Timeline SHALL mark the current Timeline_Node with `aria-current="step"` and with a visible marker that does not rely on color alone.
5. THE Timeline SHALL expose each Timeline_Node as a list item with an accessible name that holds the hour, the title and the outcome, and SHALL expose the attributes `data-event` and `data-outcome` on each Event node so that tests can read the played events.
6. THE Timeline SHALL show the text "Hour N of 72" for the current hour, where N is the hour of the current card.
7. WHEN the Survival_Meter reaches 0, THE Timeline SHALL mark that Timeline_Node with the text "Zombified" and SHALL add no Timeline_Node for hours after it.
8. WHEN the viewport width is 390 CSS pixels, THE Timeline_Track SHALL fit within the viewport width without horizontal page scrolling, SHALL keep every Track_Marker at least 12 CSS pixels wide and high, and SHALL place close markers on separate lanes so that no two markers overlap.

### Requirement 3: Family avatars

**User Story:** As a parent, I want a cartoon figure for each person and pet in my home that reacts to events, so that the family feels like real characters I care about.

#### Acceptance Criteria

1. THE Night_Stage SHALL show one Family_Avatar for each Survivor, drawn from the Survivor_Type (adult, teen, child, infant or older adult), and one Family_Avatar for each Pet, drawn from the Pet type (dog, cat or other).
2. THE App SHALL draw every Family_Avatar as an original hand-drawn cartoon inline SVG, or, while the Active_Renderer of the showtime spec is 3D, as an original chibi House_3D model seen in three-quarter view (showtime Requirements 32 and 43), with a distinct silhouette for each Survivor_Type and each Pet type, so that types stay distinguishable in grayscale.
3. WHEN the Household has more than 8 Family_Avatars, THE Night_Stage SHALL show 8 and the text "+N more", where N is the number of Household members not shown.
4. WHEN an Event passes, THE Family_Avatars SHALL show the cheer Avatar_Reaction. WHEN an Event fails, THE Family_Avatars SHALL show the wince Avatar_Reaction.
5. WHEN a Decision_Answer is correct, THE Family_Avatars SHALL show the cheer Avatar_Reaction. WHEN a Decision_Answer is wrong or unanswered, THE Family_Avatars SHALL show the shrug Avatar_Reaction.
6. WHEN the Survival_Meter reaches 0, THE Family_Avatars SHALL change to silly, harmless cartoon zombie variants with a goofy grin, droopy arms and a wobble, and with no gore, no wounds and no blood.
7. WHEN the Household reaches Dawn, THE Family_Avatars SHALL show the celebrate Avatar_Reaction in front of a rising sun.
8. THE App SHALL use the same Family_Avatars on the Result screen and on the Share_Card.
9. THE Family_Avatars SHALL carry `aria-hidden="true"`, and THE App SHALL state every reaction that matters in text elsewhere on the card, so that no meaning is carried by the avatar alone.
10. THE Family_Avatars SHALL show the Survivor's name or generated label as visible text under the avatar.
11. WHILE the Reduced_Motion_Preference is set, THE Family_Avatars SHALL change between Avatar_Reactions with no motion and no transition.
12. THE App SHALL animate a Family_Avatar reaction with squash-and-stretch that lasts 600 milliseconds or less and does not loop, apart from a gentle idle bob that stops WHILE the Reduced_Motion_Preference is set.

### Requirement 4: Ghost guide

**User Story:** As a young player, I want a friendly ghost to talk to me, so that the game feels warm and I know what is going on.

#### Acceptance Criteria

1. THE App SHALL draw the Ghost_Guide as an original inline SVG of a small lantern ghost, or, while the Active_Renderer of the showtime spec is 3D, as an original House_3D model of the same ghost (showtime Requirement 43), that has no resemblance to any character, name or logo of an existing game or film.
2. WHEN an Event_Card is presented, THE Ghost_Guide SHALL speak one Speech_Bubble of 1 to 120 characters taken from the I18n_Catalog, chosen from a list written for the outcome (pass, fail or zombified).
3. WHEN an Event passes, THE Ghost_Guide SHALL cheer. WHEN an Event fails, THE Ghost_Guide SHALL wince in a friendly way.
4. WHEN a Decision_Answer is revealed, THE Ghost_Guide SHALL speak a line for correct, wrong or unanswered.
5. WHERE a Speech_Bubble gives a hint or any advice, THE Speech_Bubble SHALL take the advice only from the Guidance_Doc and SHALL show a link to the source URL of every Guidance_Doc section the advice draws on.
6. THE Ghost_Guide SHALL use cartoon-spooky wording that is safe for readers aged 8 and older, and SHALL use no gore, no threats and no scary imagery.
7. WHEN the Ghost_Guide speaks, THE App SHALL announce the Speech_Bubble text in the polite live region together with the card announcement as one message, so that no key moment is announced twice.
8. THE Ghost_Guide SHALL carry `aria-hidden="true"` and THE Speech_Bubble text SHALL be real text on the page, available to screen readers.
9. WHILE the Reduced_Motion_Preference is set, THE Ghost_Guide SHALL appear and change expression with no motion.
10. THE Ghost_Guide SHALL be given its name and a short description in the Art_Direction_File.

### Requirement 5: Courage candle

**User Story:** As a player, I want the survival meter to be a candle that melts when things go wrong, so that I feel each hit and know how much hope is left.

#### Acceptance Criteria

1. THE Night_Stage SHALL display the Survival_Meter as the Courage_Candle, with the candle height proportional to the Survival_Meter, so that a Survival_Meter of 100 shows a full candle and a Survival_Meter of 0 shows an unlit stub.
2. THE Courage_Candle SHALL show the Survival_Meter number as text, in the form "Courage N of 100", at every moment, and SHALL expose the same text as its accessible name.
3. WHEN an Event deals damage, THE Courage_Candle SHALL melt to the new height and show the damage in the form "-N" as text for about 2.5 seconds.
4. WHEN a correct Decision_Answer restores Survival_Meter points, THE Courage_Candle SHALL grow to the new height and show the restored points in the form "+N" as text for about 2.5 seconds.
5. WHILE the Survival_Meter is at or below the Low_Meter value of 30 and above 0, THE Courage_Candle SHALL flicker and SHALL show the text "Low".
6. WHILE the Reduced_Motion_Preference is set, THE Courage_Candle SHALL change height with no animation and SHALL not flicker, and THE Courage_Candle SHALL still show the text "Low" under the same condition as criterion 5.
7. WHEN the Survival_Meter reaches 0, THE Courage_Candle SHALL show the flame out with the text "Out".
8. THE Courage_Candle SHALL keep the colors of its text at AA contrast against the scene (Requirement 17 criterion 3).

### Requirement 6: Decision catalog

**User Story:** As a maintainer, I want decision questions stored as validated data tied to the official guidance, so that every answer in the game is sourced.

#### Acceptance Criteria

1. THE Decision_Catalog SHALL live in `src/data/decisions.json` in the same style as `src/data/events.json`, where each Decision_Question holds an `id`, a `threat` (one of the eight Threat ids or the value "general"), a `promptKey`, exactly three options each with an `id` and a `textKey`, a `correctOptionId`, an `explanationKey`, a `room` (a Stage_Room) and a non-empty list of distinct `sourceUrls`.
2. THE Decision_Catalog SHALL hold every prompt, option and explanation as a key into `src/i18n/en.json`, and THE I18n_Catalog SHALL hold the matching strings.
3. WHEN the Decision_Catalog is loaded, THE loader SHALL validate it like the other catalogs: each `correctOptionId` is one of the three option ids; each key exists in the I18n_Catalog; each id is unique; each `room` is a Stage_Room; and each source URL is a Guidance_URL.
4. IF the Decision_Catalog fails validation, THEN THE loader SHALL reject the whole catalog, SHALL load no partial data, and SHALL fail with an error that names the Decision_Catalog and the entry.
5. THE Decision_Catalog SHALL hold at least 3 Decision_Questions for each of the eight Threats, and at least 3 Decision_Questions with the `threat` value "general".
6. THE `sourceUrls` of every Decision_Question with a Threat SHALL include at least one Guidance_URL of the sections the Threat_Section_Map names for that Threat.
7. THE Decision_Questions with the `threat` value "general" SHALL cover generator use (Power outages), flood water (Floods) and gas smell (Safety skills), and each SHALL list the Guidance_URL of the section it draws on.
8. THE correct option and the explanation of every Decision_Question SHALL trace to a statement in the Guidance_Doc, SHALL use no quantity, procedure or medical advice that the Guidance_Doc does not state, and SHALL refer to a doctor, pharmacist or medical provider WHERE the question concerns medication or a medical device, and every wrong option SHALL be a Mistake_Option of showtime Requirement 17, with the three option lengths balanced to a Length_Ratio of 1.2 or less (showtime Requirement 18).
9. THE Decision_Catalog SHALL give no wrong option wording that presents the wrong action as advice, and SHALL keep every question and answer cartoon-spooky and safe for readers aged 8 and older.
10. THE Decision_Schedule SHALL give each of the eight Threats 3 or 4 Decision_Slots, each with a fixed whole-number hour from 2 to 70, in strictly ascending order, and THE loader SHALL reject a Decision_Schedule that breaks this rule, naming the Threat.
11. THE Decision_Schedule SHALL be the same for every Seed, so that the Decision_Slot hours of a Threat never change.
12. THE Decision_Catalog loader SHALL contain no DOM access and no network calls.

### Requirement 7: Decision moments

**User Story:** As a player, I want quick split-second questions about what to do right now, so that I practice real emergency choices and feel clever when I get them right.

#### Acceptance Criteria

1. WHEN the Night_Stage reaches the hour of a Decision_Slot of the chosen Threat, THE App SHALL present one Decision_Card after the Event_Cards of that hour, so that 3 or 4 Decision_Moments happen in a full night.
2. THE App SHALL choose the Decision_Question for each Decision_Slot from the Decision_Questions whose `threat` is the chosen Threat or "general", using the Seed, with no Decision_Question repeated in one night. Given the same Seed and Threat, THE App SHALL choose the same Decision_Questions and the same option order every time.
3. THE Decision_Card SHALL show the prompt, exactly three options as buttons (one correct option and two Mistake_Options of balanced length, in the seeded order of showtime Requirement 18), the Stage_Room of the question, and a visible 10-second countdown shown as a ring and as text.
4. WHEN the user activates an option, THE App SHALL reveal the answer, SHALL stop the countdown and SHALL record the Decision_Answer as correct or wrong.
5. WHEN a Decision_Answer is correct, THE App SHALL restore the Decision_Bonus of 5 Survival_Meter points, capped at 100, and show the restored amount as text.
6. WHEN a Decision_Answer is wrong, THE App SHALL leave the Survival_Meter unchanged and SHALL show the correct action and the explanation.
7. WHEN an answer is revealed, THE Decision_Card SHALL show the correct action, the explanation and a link to every source URL of the Decision_Question, in the same card.
8. WHEN the countdown reaches 0 without an answer, THE App SHALL record the Decision_Answer as unanswered, SHALL leave the Survival_Meter unchanged and SHALL reveal the correct action and explanation.
9. WHEN the user activates the Next button while a Decision_Card is waiting for an answer, THE App SHALL record the Decision_Answer as unanswered and reveal the correct action, and the Next button SHALL stay in the same place on screen.
10. WHEN the user presses the key 1, 2 or 3 while a Decision_Card waits for an answer, THE App SHALL choose the option with that number.
11. WHERE the Timer_Setting is on, THE App SHALL show no countdown and SHALL wait for an answer without a time limit.
12. WHILE the Reduced_Motion_Preference is set, THE App SHALL show no countdown and SHALL wait for an answer without a time limit, and SHALL show the Timer_Setting as already off with a text that explains why.
13. WHEN a Decision_Moment starts, THE App SHALL announce the prompt in the polite live region. WHEN the answer is revealed, THE App SHALL announce whether it was correct, wrong or unanswered and the correct action. THE App SHALL announce no countdown tick; WHERE a countdown runs, THE App SHALL announce only its start and its end.
14. WHILE the document is hidden, THE App SHALL pause the countdown.
15. THE App SHALL present no Decision_Card for a Decision_Slot whose hour is after the hour at which the Survival_Meter reached 0.
16. WHEN the user skips the night, THE App SHALL record every Decision_Slot as unanswered.
17. THE Decision_Card SHALL show the outcome of an answer as text and an icon, in addition to any color.

### Requirement 8: Decision scoring in the engine

**User Story:** As a maintainer, I want decisions to enter the simulation as a separate, pure input, so that results stay deterministic and every existing guarantee still holds.

#### Acceptance Criteria

1. THE Simulation_Engine SHALL accept the Decision_Answers as an optional extra input, and THE Simulation_Engine SHALL contain no DOM access and no network calls.
2. WHEN no Decision_Answers are given, OR every Decision_Slot is unanswered or wrong, THE Simulation_Engine SHALL return a result equal in every field (Hours_Survived, final Survival_Meter, per-Event damage, the ordered Event_Cards and the ordered failed Events) to the result of the engine without Decision_Answers.
3. WHEN a Decision_Answer is correct at a Decision_Slot, THE Simulation_Engine SHALL add the Decision_Bonus to the Survival_Meter after the Events of that hour were evaluated and before the Events of later hours, capped at 100.
4. IF the Survival_Meter is 0 when a Decision_Slot is reached, THEN THE Simulation_Engine SHALL leave the Survival_Meter at 0, so that a correct answer never revives a Zombified Household.
5. THE Simulation_Engine SHALL compute the pass or fail result and the rounded damage of every Event from the Household, Inventory, Plan and Threat only, so that the Decision_Answers never change whether an Event passes or what damage it deals.
6. FOR ANY fixed Household, Inventory, Plan, Threat and Decision_Answers, THE Simulation_Engine SHALL return identical results for any two Seeds, except for the story variant indices.
7. WHEN a Decision_Answer at one Decision_Slot changes, THE Simulation_Engine SHALL leave the outcome of every Event with an earlier hour, and of every Decision_Slot with an earlier hour, unchanged.
8. WHEN more Decision_Slots are answered correctly with all other inputs unchanged, THE Simulation_Engine SHALL produce an Hours_Survived and a final Survival_Meter that are greater than or equal to the values before the change.
9. THE Simulation_Engine SHALL keep the Survival_Meter a whole number from 0 to 100 after every Decision_Slot.
10. WHEN the Household applies every Fix of its Autopsy, THE Simulation_Engine SHALL report Dawn with zero failed Events for every set of Decision_Answers.
11. THE Survival_Clock on the Supplies_Screen SHALL show the result computed with every Decision_Slot unanswered.
12. THE Result screen SHALL show the Quick_Thinking_Gain in the form "+N hours" WHEN the Hours_Survived with the Decision_Answers is greater than without them, where N is the difference, and otherwise, WHEN both runs reach Dawn, in the form "+N meter at dawn", where N is the final Survival_Meter difference, and otherwise as "+0 hours".
13. WHEN the user runs a Replay, THE App SHALL apply the Decision_Answers recorded for this night to the replayed run, and SHALL compute the Replay change in Hours_Survived by the rules of Requirement 6 of the main spec on results that include the Decision_Answers.
14. THE Decision_Answers SHALL stay in the session only and SHALL not be saved in Storage. WHEN the user changes the Threat or starts a new night, THE App SHALL clear them.
15. WHEN the Seed changes, THE Simulation_Engine SHALL change nothing but story variants and the choice of Decision_Question per Decision_Slot, so that two Seeds with the same correctness map per Decision_Slot give the same outcome.
16. WHEN a Decision_Answer is recorded, THE Night_Stage SHALL re-run the Simulation_Engine with the Decision_Answers recorded so far and SHALL use the new result as the Current_Run.
17. WHEN the Current_Run is replaced, THE Night_Stage SHALL present every remaining Event_Card, every remaining Decision_Card, the Courage_Candle value, the Family_Avatar reactions and the Ghost_Guide line from the Current_Run.
18. WHEN the Current_Run is replaced, THE Night_Stage SHALL build the remaining Timeline from the Current_Run, including the "Zombified" node and the Decision_Slots skipped because the Survival_Meter reached 0.
19. WHEN the Current_Run is replaced, THE Night_Stage SHALL keep every card that was already presented unchanged.
20. IF a Decision_Bonus keeps the Household alive past the hour at which the Baseline_Run is Zombified, THEN THE Night_Stage SHALL keep presenting cards for that Household, SHALL show no "Zombified" node and no zombie Family_Avatars at that hour, and SHALL show the Zombified outcome only at the hour the Current_Run gives.
21. THE Result screen, the "would have got you later" labels of the Autopsy, the Star_Rating and the Badges SHALL use the Final_Run.
22. THE Survival_Clock and the Quick_Thinking_Gain baseline SHALL use the Baseline_Run.

### Requirement 9: Flashlight moment

**User Story:** As a player, I want the lights to go out and to use a flashlight beam to find my kit, so that a "Lights out" feels real and I see why every person needs a flashlight.

#### Acceptance Criteria

1. WHEN the "Lights out" Event is reached AND the Inventory holds at least as many flashlights as there are Survivors, THE App SHALL play the Flashlight_Moment: the Night_Stage goes dark, a Kit_Beam follows the pointer, and the user finds the hidden kit in the room.
2. WHEN the Flashlight_Moment starts, THE App SHALL move keyboard focus to its heading and SHALL announce in the polite live region that the lights went out and how to move the beam.
3. WHILE the Flashlight_Moment runs, THE Kit_Beam SHALL move with the pointer and SHALL move by a fixed step for each arrow key press, so that the moment is playable with the keyboard alone.
4. WHEN the Kit_Beam covers the kit, OR 8 seconds have passed, THE App SHALL end the Flashlight_Moment, announce the result in the polite live region and present the "Lights out" Event_Card as usual.
5. WHEN the kit was found within the 8 seconds, OR WHEN the user activates the Still_Kit_Choice of the still version (showtime Requirement 21), THE App SHALL record a found-kit result for the Beam_Finder Badge.
6. IF the Inventory holds fewer flashlights than there are Survivors, THEN THE Night_Stage SHALL keep the scene nearly black while the "Lights out" Event_Card is presented, SHALL give no Kit_Beam and SHALL play no interlude.
7. THE Flashlight_Moment SHALL offer a skip control that is reachable and operable by keyboard alone and that ends the moment at once without a found-kit result.
8. WHILE the Reduced_Motion_Preference is set, THE App SHALL show a static version: the kit is lit and named in text, with no beam movement, no timer and no animation, and the user continues with the Next control.
9. THE Flashlight_Moment SHALL change no Inventory, Plan, Survival_Meter or Hours_Survived value, and the "Lights out" result SHALL be the same with or without the moment.
10. WHILE the scene is dark, THE App SHALL keep the Event_Card text, the Timeline text, the Courage_Candle text and every control at AA contrast on an opaque or semi-opaque panel, so that darkness never hides text.
11. THE Flashlight_Moment SHALL contain no flash or flicker of more than 3 flashes in any one second.

### Requirement 10: Grab the go-bag

**User Story:** As a player, I want to grab the right items for my go-bag while silly decoys fly around, so that I learn the real kit list and check my own supplies.

#### Acceptance Criteria

1. WHEN the user advances from the "Evacuation order" Event_Card, THE App SHALL start the Go_Bag_Game in the Stage_Room assigned to that Event, with 8 Go_Bag_Items and 4 Decoy_Items scattered around the room.
2. THE Go_Bag_Items SHALL come from a pool of at least 10 items that are on the kit list of the Guidance_Doc "Kit" section, each carrying the Guidance_URL of the Kit section, and THE Decoy_Items SHALL come from a pool of at least 4 items that includes a rubber chicken, a disco ball and a lava lamp.
3. THE App SHALL choose which items appear with the Seed, so that the same Seed gives the same items.
4. WHEN the user taps or activates a Go_Bag_Item, THE Go_Bag_Game SHALL pack it and show it as packed. WHEN the user taps or activates a Decoy_Item, THE Go_Bag_Game SHALL show a silly reaction and count it as a decoy grab.
5. THE Go_Bag_Game SHALL run a 20-second countdown and SHALL end WHEN the countdown reaches 0, OR every Go_Bag_Item is packed, OR the user activates the done control.
6. THE Go_Bag_Game SHALL be playable with the keyboard alone: every scattered item is a button in the tab order with an accessible name, and Enter or Space packs it.
7. THE Go_Bag_Game SHALL offer a skip control that is reachable and operable by keyboard alone and that ends the game at once.
8. WHEN the Go_Bag_Game ends, THE App SHALL show the Go_Bag_Report with each Go_Bag_Item named as packed or missed, with text and an icon, a count of decoy grabs, and the question "Do you actually have these at home?".
9. WHEN the Go_Bag_Report lists an item that has an Item_Catalog entry, THE App SHALL show a link that opens the Supplies_Screen with keyboard focus on that item's control, so that the user can tick it.
10. THE Go_Bag_Game SHALL change no Inventory, Plan, Survival_Meter or Hours_Survived value, and THE "Evacuation order" result SHALL be the same with or without the game.
11. WHEN the Go_Bag_Game ends, THE App SHALL announce the number of Go_Bag_Items packed and missed in the polite live region.
12. WHERE the Timer_Setting is on OR WHILE the Reduced_Motion_Preference is set, THE Go_Bag_Game SHALL show no countdown, SHALL keep the items still, and SHALL end when every Go_Bag_Item is packed or the user activates the done control or the skip control.
13. THE Go_Bag_Report SHALL list only real kit items as advice, and SHALL show Decoy_Items only as a count.
14. WHEN the user leaves The Night to follow a link of the Go_Bag_Report AND returns, THE App SHALL resume the night at the same card.
15. THE Go_Bag_Game SHALL contain no flash or flicker of more than 3 flashes in any one second.

### Requirement 11: Star rating

**User Story:** As a player, I want stars at dawn, so that I have a clear goal to beat next time.

#### Acceptance Criteria

1. WHEN the Household reaches Dawn, THE Result screen SHALL show the final Survival_Meter, including the Decision_Bonus, and a Star_Rating, after the Finale of showtime Requirement 9, which shows the Star_Rating first.
2. WHEN the final Survival_Meter is 100, THE App SHALL award a Star_Rating of 3. WHEN the final Survival_Meter is from 70 to 99, THE App SHALL award 2. WHEN the final Survival_Meter is from 1 to 69, THE App SHALL award 1.
3. WHEN the Household is Zombified, THE App SHALL award a Star_Rating of 0 and SHALL show an encouraging text.
4. THE Result screen SHALL show the Star_Rating as filled and empty stars and as the text "N of 3 stars".
5. THE Star_Rating function SHALL be pure, SHALL live in `src/sim`, and SHALL return the same value for the same final Survival_Meter and outcome.
6. WHEN a Replay changes the result, THE Result screen SHALL update the Star_Rating and announce the new value in the polite live region.
7. THE Result screen SHALL show the Quick_Thinking_Gain of Requirement 8 criterion 12 next to the Star_Rating.

### Requirement 12: Badges

**User Story:** As a player, I want badges for milestones, so that I have fun things to collect.

#### Acceptance Criteria

1. THE App SHALL award the First_Dawn Badge WHEN a result reaches Dawn for the first time.
2. THE App SHALL award the Three_Stars Badge WHEN a result earns a Star_Rating of 3.
3. THE App SHALL award the Quick_Thinker Badge WHEN every Decision_Slot of a night was presented and answered correctly.
4. THE App SHALL award the Full_Go_Bag Badge WHEN a Go_Bag_Game ends with every Go_Bag_Item packed and zero decoy grabs.
5. THE App SHALL award the Beam_Finder Badge WHEN a Flashlight_Moment ends with the kit found, whether by the Kit_Beam or by the Still_Kit_Choice of showtime Requirement 21.
6. THE Badge evaluation SHALL be a pure function in `src/sim` of the result, the Star_Rating, the Decision_Answers and the mini-game results.
7. WHEN a Badge is newly earned, THE Result screen SHALL show a text notice and announce it in the polite live region.
8. THE Badge_Shelf SHALL list all five Badges, each with a name, a description and the text "Earned" or "Locked", with an icon, in addition to any color.
9. THE App SHALL save the earned Badges and the user settings (Sound_Toggle and Timer_Setting) in Storage, THE State_Export SHALL include them, and importing the State_Export of any valid state SHALL produce a state equal to the original, so that the round-trip property of Requirement 9 of the main spec still holds.
10. WHEN a saved state or State_Export lacks Badges or settings, THE App SHALL treat them as no Badges earned, Sound off and Timer_Setting off, and SHALL NOT report the saved data as unreadable.
11. WHEN the user confirms delete-all-data, THE App SHALL remove the Badges and settings with all other App data.

### Requirement 13: Share card

**User Story:** As a parent, I want a picture of my result to save and show others, so that I can share the fun without sharing any data.

#### Acceptance Criteria

1. WHEN the user activates the share-card control on the Result screen, THE App SHALL draw the Share_Card in the browser with the canvas API and offer it as a PNG download of 1200 by 630 pixels within 2 seconds.
2. THE Share_Card SHALL show the Family_Avatars of the Household (at most 8, with "+N more" for the rest), the Hours_Survived or the Dawn text, the Star_Rating, the Threat name, and the Unofficial_Notice text in short form.
3. THE Share_Card SHALL show no Survivor name, no coordinates, no city and no other data the user entered, and SHALL show no logo of any organization.
4. THE App SHALL send 0 network requests while drawing and downloading the Share_Card.
5. THE Share_Card control SHALL be operable by keyboard alone and SHALL have an accessible name, and THE App SHALL announce in the polite live region that the image was created.
6. THE Share_Card preview SHALL have a text alternative that states the hours or Dawn, the Star_Rating and the Threat.
7. IF the browser cannot create the image, THEN THE App SHALL display a text message that the image could not be created and SHALL leave the Result screen unchanged.
8. THE Share_Card SHALL draw its text with the self-hosted Display_Font and Atkinson Hyperlegible, after the App has waited for these fonts to load.

### Requirement 14: Sound

**User Story:** As a player, I want optional spooky sound effects, so that the night feels alive, without surprise noise.

#### Acceptance Criteria

1. THE App SHALL start with Sound_Effects off, and SHALL play no sound before the user turns sound on.
2. THE App SHALL show the Sound_Toggle on every screen at all times, as a button with `aria-pressed` and an accessible name that states the current state in text ("Sound on" or "Sound off"), reachable by keyboard.
3. WHEN the user turns sound on, THE App SHALL create the audio context in response to that user action and SHALL save the choice in Storage.
4. THE App SHALL play the Sound_Effects thunder at the start of the night, creak when the Night_Stage moves to a new Stage_Room, ghost giggle on a pass or a correct Decision_Answer, candle puff WHEN the Survival_Meter reaches 0, and dawn chime WHEN the Household reaches Dawn.
5. THE App SHALL make each Sound_Effect with the Web Audio API or from a CC0 sound pack, SHALL ship every audio file from its own origin, and SHALL list each in the Asset_Record.
6. THE App SHALL play each Sound_Effect for no longer than 2 seconds and at a fixed moderate volume.
7. THE App SHALL convey no information by sound alone, so that every sound has a visible or text counterpart.
8. IF the browser has no Web Audio support OR the audio context cannot start, THEN THE Sound_Toggle SHALL show the text "Sound unavailable" and SHALL stay operable without error.
9. WHILE the Reduced_Motion_Preference is set, THE App SHALL leave the Sound_Toggle as the user set it.
10. THE Sound_Effects SHALL make 0 network requests apart from own-origin requests for the sound files, and the Service_Worker SHALL precache any shipped sound file.

### Requirement 15: Art direction and visual identity

**User Story:** As a judge and as a family, I want one consistent, original, friendly-spooky look, so that the app is memorable and not scary.

#### Acceptance Criteria

1. THE project SHALL save the art direction in the Art_Direction_File. THE Art_Direction_File SHALL describe the palette (glowing ghost greens and purples on deep night blues with warm candle and flashlight light), the shape language (rounded shapes), the animation principles (bouncy squash-and-stretch with durations), the fog and light treatment, the Display_Font and body font rules, the Ghost_Guide "Wick", the Family_Avatar style, the originality rules, the accessibility rules for dark scenes, and the Review_Pass process of Requirement 19.
2. THE "Visual identity" line of `.kiro/steering/product.md` SHALL point to the Art_Direction_File and SHALL no longer describe the field-manual identity.
3. THE App SHALL define the new palette, type scale (including the Display_Font), spacing, radii and shadows once as Design_Tokens, and SHALL reference the Design_Tokens for every color, font size, spacing and border value in the scenes and components of this spec, with no hard-coded values outside the Design_Token definitions.
4. THE App SHALL use an original, self-hosted, playful spooky Display_Font licensed under the SIL Open Font License for headings and Stamped_Labels, and SHALL keep Atkinson Hyperlegible for body text, card text and all text of 3 lines or more.
5. THE App SHALL use only fonts, images and sounds licensed under OFL, CC0 or CC-BY, and SHALL retire the font "Special Elite" (Apache-2.0) and every other shipped file whose license is not on this list.
6. THE App SHALL load every font, image and sound from its own origin, with 0 requests to a font service or a CDN.
7. THE App SHALL contain no character, name, logo, music, sound or look-alike from any existing game or film, and no stock art.
8. THE Asset_Record SHALL list each shipped font, image and sound with its name, author, license and source URL, and THE README SHALL credit each of them with its license.
9. THE App SHALL render every screen of the six-screen flow with the new look, including the Household, Threat, Supplies and Plan, Result with Autopsy, and Field Manual screens, so that the whole app has one identity.
10. THE App SHALL keep the Survival_Clock, the Stamped_Labels, the torn-page accents and the duct-tape accents WHERE they fit the new look, and SHALL keep the Autopsy and the Field_Manual usable and readable.
11. WHEN the user prints the Field_Manual, THE App SHALL print black text on a white background with no Scene_Element, no Family_Avatar and no Ghost_Guide, as in Requirement 7 of the main spec.
12. THE Service_Worker SHALL precache the Display_Font and every other new static asset of this spec, so that the App works offline as in Requirement 18 of the main spec.
13. THE new Scene_Elements (the home, the fog, the Ghost_Guide and the Family_Avatars) SHALL be decorative inline SVG, or decorative House_3D objects inside the 3D_Canvas of the showtime spec, with an empty text alternative (`aria-hidden="true"` on the 3D_Canvas), and THE Zombie_Illustrations on Event_Cards, the Survival_Clock and the Autopsy SHALL keep their accessible names.
14. THE tone of all new text and art SHALL be funny and spooky, SHALL be safe for readers aged 8 and older, and SHALL include no gore, no blood and no graphic injury.

### Requirement 16: Settings

**User Story:** As a player, I want to adjust timers and sound, so that the game suits my pace and my needs.

#### Acceptance Criteria

1. THE App SHALL provide a settings panel with a Timer_Setting ("no timer") and the Sound_Toggle, reachable by keyboard from every screen.
2. WHEN the user turns the Timer_Setting on, THE App SHALL remove the countdown of every running or later Decision_Card and Go_Bag_Game within 1 second and SHALL keep the choice in Storage.
3. THE settings panel SHALL give each control an accessible name and SHALL show its state as text.
4. WHILE the Reduced_Motion_Preference is set, THE settings panel SHALL show the Timer_Setting as on and unchangeable, with a text that explains that reduced motion turns countdowns off.
5. THE settings panel SHALL close with the Escape key and SHALL return keyboard focus to the control that opened it.

### Requirement 17: Accessibility and motion

**User Story:** As a player with accessibility needs, I want the game to work with a keyboard, a screen reader and reduced motion, so that the whole family can play.

#### Acceptance Criteria

1. THE App SHALL make every new function (Night_Stage navigation, Decision_Cards, Flashlight_Moment, Go_Bag_Game, settings, Share_Card, Sound_Toggle) operable by keyboard alone, with no keyboard trap and a visible focus indicator at 3:1 contrast against adjacent colors.
2. THE App SHALL announce each key moment in a polite live region: night start, each card, each Decision_Moment and its reveal, the Flashlight_Moment start and end, the Go_Bag_Report, a newly earned Badge, a changed Star_Rating, and the Share_Card creation.
3. THE App SHALL meet WCAG 2.1 AA contrast on every dark scene: 4.5:1 for normal text, 3:1 for large text and for the boundaries of controls and icons, and THE unit test of the Design_Token contrast pairs SHALL include every new text and background pair.
4. THE App SHALL convey every status of the new components with text or an icon in addition to color.
5. WHILE the Reduced_Motion_Preference is set, THE App SHALL show no screen shake, no beam animation, no flicker, no sliding or fading transition, no squash-and-stretch, no idle bob and no countdown, and every state change SHALL appear instantly.
6. THE App SHALL contain no screen shake other than the earthquake-only Screen_Shake of showtime Requirement 12, and no lightning flash effect of more than 3 flashes in any one second, and SHALL remove every Screen_Shake and every lightning flash WHILE the Reduced_Motion_Preference is set.
7. WHEN an automated WCAG 2.1 AA accessibility scan with `@axe-core/playwright` runs against the Night_Stage (in each state: Event_Card, Decision_Card before and after the answer, Flashlight_Moment, Go_Bag_Game and its report), the Result screen and the settings panel, THE App SHALL produce zero violations.
8. THE App SHALL give every new control a non-empty accessible name taken from the I18n_Catalog.
9. THE App SHALL put every new user-facing string, including every Speech_Bubble, Decision_Question text, avatar label and screen-reader label, in `src/i18n/en.json`.
10. THE App SHALL keep the document scroll width no greater than the viewport width at every viewport width from 320 to 1920 CSS pixels on every new screen state.

### Requirement 18: Safety, privacy and branding

**User Story:** As a maintainer, I want the game features to keep every existing safety, privacy and branding rule, so that fun never weakens trust.

#### Acceptance Criteria

1. THE App SHALL display advice only from the Guidance_Doc, SHALL show a link to the source URL of every Guidance_Doc section the advice draws on in the same card or bubble, and SHALL show no advice that traces to no Guidance_Doc statement.
2. THE App SHALL compute displayed quantities only from the Guidance_Doc and the 3-day scenario, and SHALL show no other multiplier or recommended amount in any Decision_Card, Speech_Bubble or Go_Bag_Report.
3. THE App SHALL show the Unofficial_Notice on the first screen as before, and SHALL keep it visible in the viewport without scrolling on every screen where it is required by the main spec.
4. THE App SHALL keep all user data in the browser. THE App SHALL make no network request for any feature of this spec other than own-origin requests for static assets and the existing FEMA and NWS requests of the main spec.
5. THE App SHALL contain no logo or seal of FEMA, CDC, NWS, the Red Cross or any other organization, in any scene, avatar, Share_Card or sound.
6. THE App SHALL use no new runtime dependency. IF CSS animations and the Web Animations API are not enough for an effect, THEN THE project MAY add the MIT-licensed library "motion", and SHALL record its name, version, license and the reason in `docs/progress-log.md` and credit it in the README.
7. THE new pure logic (decision selection, Decision_Answers scoring, Star_Rating and Badge evaluation) SHALL live in `src/sim`, `src/model` and `src/data`, and the canvas, audio, scene and mini-game code SHALL live in `src/ui`, so that the architecture rules of `.kiro/steering/structure.md` hold.
8. THE project SHALL add `@axe-core/playwright`, the accessibility scanning library used by Requirements 17 and 22, as a devDependency in `package.json` only, and SHALL not list it as a runtime dependency or import it from `src/`.
9. WHEN `@axe-core/playwright` is added, THE project SHALL record in `docs/progress-log.md` what the library is and why it was added, and SHALL credit it in `README.md` with its license, which THE implementer SHALL read from the installed package metadata (expected: MPL-2.0).

### Requirement 19: Visual review process

**User Story:** As a maintainer, I want each UI task checked against the art direction with screenshots, so that the finished look matches what was designed.

#### Acceptance Criteria

1. WHEN a task changes the UI, THE implementer SHALL take Playwright screenshots of every changed screen state at 1280 px and at 390 px wide, and compare them with the Art_Direction_File.
2. IF a screenshot differs from the Art_Direction_File or shows a layout, contrast or overflow problem, THEN THE implementer SHALL make a refinement pass and take new screenshots, up to two refinement passes per task.
3. WHEN two refinement passes were made and a difference remains, THE implementer SHALL record the difference in `docs/blockers.md` and continue.
4. THE implementer SHALL record each task's Review_Pass count and result in `docs/progress-log.md`.
5. THE Art_Direction_File SHALL describe the Review_Pass process, including the viewport widths, the maximum of two refinement passes and where the screenshots are stored.
6. THE project SHALL keep Review_Pass screenshots out of version control.

### Requirement 20: Main spec changes

**User Story:** As a maintainer, I want the main spec and its tests to match the new art direction, so that the two specs do not contradict each other.

#### Acceptance Criteria

1. THE main spec file `.kiro/specs/zombie-ready/requirements.md` SHALL state, in Requirement 12, that the haunted-house look replaces the field-manual identity; that Scene_Elements such as the house, fog, Ghost_Guide and Family_Avatars are allowed, with decorative ones hidden from screen readers and motionless WHILE the Reduced_Motion_Preference is set (criteria 12.1, 12.4 and 12.11); and that open-licensed fonts, images and sounds under OFL, CC0 or CC-BY are allowed (criterion 12.2).
2. THE main spec file SHALL require in criterion 13.18 that the README list every third-party library, font, image, sound and data source with its license.
3. THE main spec SHALL change existing criteria by rewording them in place and SHALL add any new criteria at the end of a requirement, so that no criterion number shifts.
4. THE main spec SHALL gain a new criterion 12.14 at the end of Requirement 12 that states that the Family_Avatars and the Ghost_Guide are Scene_Elements that MAY appear inside functional components.
5. THE main spec SHALL gain a new criterion 4.15 at the end of Requirement 4 that states that the Night screen is the Night_Stage of the game-feel spec and that the Decision_Answers belong to that spec, and Requirement 4 criterion 8 SHALL be reworded so that skipping the night gives the result of a night with every Decision_Slot unanswered.
6. THE main spec design file `.kiro/specs/zombie-ready/design.md` SHALL be updated to describe the haunted-house look in place of the field-manual identity.
7. THE tests that check these criteria, such as `tests/e2e/flows.spec.ts`, `tests/e2e/accessibility.spec.ts` and `tests/unit/contrast.test.ts`, SHALL be updated only where a criterion changed, and every other test SHALL pass without change.
8. THE project SHALL keep the existing playtest behaviors working and covered by `tests/e2e/playtest.spec.ts`: the Survival_Clock stays visible and shows its change, focus moves to the heading of each new card, the Next button stays in place, items that cannot apply stay hidden, PASS cards tell a passing story, the Autopsy lists only missing parts, replays show the meter change, the ghost favicon exists and two-section lines link both sections.
9. THE Event_Card SHALL keep the class `card`, a heading of level 3, the attributes `data-event` and `data-outcome`, and the test ids `outcome` and `card-verdict`, and THE Night screen SHALL keep the ids `next-hour`, `skip-night`, `start-night`, `cards` and `see-result`, so that existing tests keep working.
10. THE Decision_Card SHALL use the class `card` and a heading of level 3 and SHALL use no `data-event` attribute, so that tests that read the played Events do not count decisions.

### Requirement 21: Delivery order

**User Story:** As a maintainer, I want the biggest visual and fun wins built first, so that a complete, impressive game exists even if time runs out.

#### Acceptance Criteria

1. THE tasks of this spec SHALL be ordered so that the shared foundation comes first: the Art_Direction_File, the `product.md` change, the Design_Tokens, the Display_Font, the Asset_Record and the main spec changes of Requirement 20.
2. THE tasks SHALL then deliver, in this order: the Night_Stage with the Timeline, the Family_Avatars, the Ghost_Guide, the Courage_Candle, and the Decision_Catalog with the Decision_Moments and the engine scoring.
3. THE tasks SHALL then deliver the Flashlight_Moment and the Go_Bag_Game.
4. THE tasks SHALL then deliver the Star_Rating, the Badges, the Share_Card and the Sound_Effects, with the settings panel delivered together with the first feature that needs it.
5. WHEN a group of tasks is complete, THE project SHALL build, pass `npm test` and `npm run test:e2e`, and be deployable.
6. THE tasks SHALL include the Review_Pass of Requirement 19 as an explicit step of every UI task.

### Requirement 22: Quality gates

**User Story:** As a maintainer, I want the new behavior verified by automated tests, so that the game can ship with confidence.

#### Acceptance Criteria

1. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that answering more Decision_Slots correctly never reduces Hours_Survived or the final Survival_Meter.
2. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that every Decision_Question of the Decision_Catalog, and every answer reveal the App can show, has at least one source URL and that every such URL appears verbatim in the Guidance_Doc.
3. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that two Seeds with the same Decision_Answers per Decision_Slot give the same outcome (Hours_Survived, final Survival_Meter, per-Event damage and the ordered failed Events).
4. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that every existing property of the main spec (more supplies never reduce Hours_Survived, Hours_Survived is a whole number from 0 to 72, applying every Fix reaches Dawn) holds for every set of Decision_Answers.
5. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that a run with no correct Decision_Answers equals the run without Decision_Answers in every field.
6. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the Survival_Meter stays a whole number from 0 to 100 and that a correct answer never revives a Zombified Household.
7. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that changing the Decision_Answer at one Decision_Slot leaves every outcome at earlier hours unchanged.
8. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the Star_Rating is 3 exactly at a final Survival_Meter of 100 at Dawn, 2 exactly from 70 to 99, 1 exactly from 1 to 69 and 0 WHEN Zombified.
9. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the State_Export of any valid state with Badges and settings imports to a state deeply equal to the original.
10. THE test suite SHALL include unit tests that each broken Decision_Catalog, Decision_Schedule and Room_Map entry makes the loader fail with an error that names the catalog and the entry, and that the Decision_Schedule gives every Threat 3 or 4 ascending hours.
11. THE test suite SHALL include unit tests for the Threat_Section_Map: for each Threat, every Decision_Question includes a Guidance_URL of a mapped section.
12. THE test suite SHALL include unit tests for the seeded choice of Decision_Questions (same Seed gives the same questions, no repeat in one night) and for the Badge evaluation.
13. THE end-to-end tests SHALL cover: playing a night with a correct, a wrong, a timed-out and an unanswered Decision_Card; the Timer_Setting; the Flashlight_Moment with and without enough flashlights, with keyboard and with reduced motion; the Go_Bag_Game by keyboard, with its report and Supplies link; the Result screen with Star_Rating, Quick_Thinking_Gain and Badges; the Share_Card download; and the Sound_Toggle off by default.
14. THE end-to-end tests SHALL verify with the Playwright request log that none of these features makes a network request other than own-origin static assets.
15. THE end-to-end tests SHALL run the automated accessibility scan of Requirement 17 criterion 7 with `@axe-core/playwright` and SHALL verify the reduced-motion behavior of Requirement 17 criterion 5.
16. WHEN `npm run build`, `npm test` and `npm run test:e2e` run, THE project SHALL complete each with exit code 0, with 0 failed and 0 skipped tests.
17. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the Event_Cards and Decision outcomes presented in a night, built by re-running the Simulation_Engine after each Decision_Answer, equal the `cardEvents` and Decision outcomes of the run made with that night's final Decision_Answers.
18. THE end-to-end tests SHALL verify that, after a correct Decision_Answer, the next Event_Card and the Courage_Candle show a Survival_Meter 5 points higher than in a night that differs only in that decision being wrong or unanswered, with every other value on that card unchanged.
19. THE end-to-end tests SHALL verify that, WHEN a Decision_Bonus keeps the Household alive past the hour at which the Baseline_Run is Zombified, THE Night_Stage keeps presenting cards past that hour with no "Zombified" node, and the Result screen matches the Final_Run.
