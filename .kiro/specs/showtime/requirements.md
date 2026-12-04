# Requirements Document

## Introduction

Showtime is a feature spec for Zombie-Ready, separate from the main `zombie-ready` spec and the `game-feel` spec. It is a visual and game-feel overhaul. After playing the current build at 1280 by 800, the owner found that the app still looks like a styled form: cards are clipped behind inner scrollbars, rooms are abstract shapes, one card can show FAIL and SURVIVED together, the first screen is a form, the result sits below the fold, and the Timeline is a row of pills. Showtime makes the app look and play like a polished animated video game in the cozy, friendly-spooky style of `.kiro/steering/art-direction.md`. A later revision adds an isometric dollhouse in place of the flat cross-section, a Character_Creator in place of the plain household form, and a room-by-room Supplies_Hunt in place of the supplies checklist as the main way to record supplies.

The latest revision makes the house real 3D. The active track is the 3D_Track: a cozy low-poly diorama built with three.js from simple shapes (Requirements 42 to 55), with a 2D SVG Simple_Stage as the fallback and as a player choice (the Graphics_Setting). The isometric SVG dollhouse of Requirement 31 stays in this document as the Isometric_Track, an alternative that is used only if the owner chooses it at the Checkpoint. The Checkpoint comes right after the pinning tests: a 3D proof is deployed as a Netlify draft, its URL goes to the owner, and work stops until the owner decides (Requirement 51). Requirement 52 states which criteria apply to House_3D, to the Simple_Stage, to both, or only to the Isometric_Track.

The owner reviewed the 3D_Proof draft on 2026-12-03 and kept the 3D_Track. The owner's review notes are the Checkpoint_Fixes: a garage that shows its car, generator and tool wall (Requirement 42.12 to 42.16), a dramatic lights out with a visible Flashlight_Beam (Requirement 44.14 to 44.19), a larger Particle_Budget_3D for House_3D (Requirements 11, 15, 44, 47, 51, 55), lightning that lights the whole scene (Requirements 13 and 44), a darker and greyer stormy sky (Requirement 44.20 and 29.34), adaptive quality (Requirement 56), a frame-time baseline on the integrated AMD Radeon 780M GPU (Requirement 15), and a WebKit end-to-end project (Requirement 55). Requirement 57 makes the end-to-end port configurable, and Requirement 58 runs the remaining work in three parallel Lanes with git worktrees, as `.kiro/specs/showtime/lanes.md` describes.

The spec has six groups of work, in this delivery order (Requirements 28 and 51). Group 1 is split in two at the Checkpoint:

1. Group 1a: the pinning tests of Requirement 20, the 3D proof, its draft deploy, and a stop for the owner's decision. Group 1b, after the decision: the Art_Addendum and the decision fixes (Requirements 17 to 21, 24): plausible wrong options of balanced length, a seeded option order, a rewritten winter-storm heating question, trimmed giveaway options, and a way for Reduced_Motion_Preference players to earn the Beam_Finder Badge.
2. The House_View and the card fixes (Requirements 1 to 6, 32, and on the 3D_Track Requirements 42, 43, 45 to 50, 53 and 54; on the Isometric_Track Requirement 31 instead): the 3D diorama with recognizable rooms and a moving camera, the Simple_Stage fallback and the Graphics_Setting, chibi characters, cards that always show all of their content, one verdict per card, capitalized labels, and one Wick line per card.
3. The Title_Screen and the Character_Creator (Requirements 7, 8, 33, 34): a title screen and a creator where each person and pet gets a saved look and walks into the house.
4. The Supplies_Hunt (Requirements 35 to 41): a room-by-room hunt in the real house or in Wick's house, a Family_Meeting for plan items, a printable Shopping_List, the Quick_List, and found items shown in the night.
5. The Finale and the Timeline (Requirements 9, 10): a full-screen finale and a real 0 to 72 Timeline_Track.
6. A living stage (Requirements 11 to 16, and on the 3D_Track Requirement 44): threat weather, lighting, an earthquake shake, motion polish, a measurable performance budget, and reduced-motion and flash safety.

Requirements 22 to 27 cover accessibility, originality and dependencies, the art-direction addendum, the Review_Pass process, the changes to earlier specs and tests, and the placement of pure logic. Requirements 28 to 30 cover delivery order, quality gates and end-to-end coverage. Requirements 31 to 41 hold the isometric house (now the Isometric_Track alternative), the characters, the creator, the saved looks, the Search_Spot_Map, the hunt, the meeting, the flow and the stage items. Requirements 42 to 55 were added last and hold the 3D_Track: the 3D house, the 3D characters, 3D lighting and weather, the camera and drag, on-demand rendering, the 3D performance budget, the Graphics_Setting and fallback, WebGL context loss, the Scene_Mirror, the Checkpoint, the renderer scope, 3D accessibility, the three.js dependency, and the tests. Requirements 56 to 58 were added after the Checkpoint and hold adaptive quality, the configurable end-to-end port, and the parallel Lanes.

All existing rules stay in force. The Simulation_Engine, the damage values in `docs/scenario-brief.md`, `src/data/events.json`, `src/data/items.json` and every piece of safety text stay unchanged, except the wrong options of the Decision_Questions (Requirement 17), the winter-storm heating question (Requirement 19) and the Shortened_Correct_Options (Requirement 18). A Survivor's or Pet's look is cosmetic and never reaches the Simulation_Engine (Requirement 34). Safety advice comes only from `docs/official-guidance.md`. The frame-time smoke test runs in its own script, `npm run test:perf`, in a headed browser on the real GPU, with the integrated AMD Radeon 780M as the gating Baseline_GPU, outside `npm run test:e2e` (Requirements 15 and 47). After each of its Delivery_Groups, Lane A merges the other Lanes into `main` and redeploys to Netlify (Requirements 28 and 58), except Group 1a, which ended with a draft deploy only (Requirement 51). three.js is the only new runtime dependency, bundled and served from the App's own origin (Requirement 54). Accessibility, privacy, branding and unofficial-status rules from `.kiro/steering/product.md` stay in force. Architecture rules from `.kiro/steering/tech.md` and `.kiro/steering/structure.md` stay in force. Every existing test keeps passing, except the tests listed in Requirement 26, which change only where a criterion truly changes.

## Glossary

Terms defined in the main spec and the game-feel spec are reused unchanged: App, Household, Survivor, Survivor_Type, Pet, Inventory, Threat, Event, Event_Card, Simulation_Engine, Survival_Meter, Hours_Survived, Zombified, Dawn, Autopsy, Replay, Seed, Storage, Guidance_Doc, Scenario_Brief, I18n_Catalog, Design_Tokens, Stamped_Label, Reduced_Motion_Preference, Unofficial_Notice, Supplies_Screen, Threat_Screen, Night_Stage, Stage_Room, Room_Map, Timeline, Timeline_Node, Family_Avatar, Avatar_Reaction, Ghost_Guide, Speech_Bubble, Courage_Candle, Decision_Moment, Decision_Card, Decision_Question, Decision_Catalog, Decision_Slot, Decision_Answers, Flashlight_Moment, Kit_Beam, Go_Bag_Game, Star_Rating, Badge, Share_Card, Sound_Effect, Review_Pass, Asset_Record, Art_Direction_File, Guidance_URL, Timer_Setting.

- **Showtime_Spec**: This spec, `.kiro/specs/showtime/`.
- **Target_Viewports**: The three viewport sizes 1280 by 800, 1440 by 900 and 390 by 844 CSS pixels.
- **Scene_Panel**: The region of the Night_Stage (and of each other screen that shows the house) that shows the House_View, the weather, the lighting, the Family_Avatars, Wick and the Courage_Candle. On House_3D it holds the 3D_Canvas; on the Simple_Stage it holds the SVG scene.
- **Card_Panel**: The solid panel of the Night_Stage that holds the current Event_Card, Decision_Card, Flashlight_Moment card or Go_Bag_Game card. It sits below the Scene_Panel on narrow viewports and beside it on wide viewports.
- **Inner_Scroll**: Any scrolling of an element inside the Card_Panel, which means any element of the card or its panel whose `scrollHeight` is greater than its `clientHeight` while its computed `overflow-y` is `auto`, `scroll` or `hidden`.
- **House_View**: The picture of the home that the App currently shows. On the 3D_Track it is House_3D WHILE the Active_Renderer is 3D, and the Simple_Stage WHILE the Active_Renderer is Simple. On the Isometric_Track it is the Isometric_House. Every criterion that names the House_View applies to whichever picture is shown, within the scope of Requirement 52.
- **3D_Track**: The active track of this spec: House_3D with the Simple_Stage as its fallback (Requirements 42 to 55).
- **Isometric_Track**: The alternative track of this spec: the isometric SVG house of Requirement 31 with no 3D renderer. It is used only if the owner chooses it at the Checkpoint.
- **Checkpoint**: The stop after the 3D_Proof, at which the owner chooses the 3D_Track or the Isometric_Track (Requirement 51).
- **3D_Proof**: The proof build of Group 1a: House_3D with the eight Stage_Rooms and their Props, one customized Family_Avatar, Wick, a Camera_Pan between two rooms, the lights going out, and a "Rain and lightning" demo of hurricane rain and one Lightning_Flash event (Requirement 51).
- **Draft_Deploy**: A Netlify deploy made with `netlify deploy --build` and without `--prod`, which publishes a draft preview URL and leaves the Live_Site unchanged.
- **House_3D**: The real-time 3D picture of the home: a cozy low-poly diorama, like a dollhouse with the front wall removed, with the main floor, the upper floor, the basement below and the yard beside it, the eight Stage_Rooms and their Props, built in code with three.js from boxes, cylinders, spheres and capsules, flat-shaded, with colors read from the Design_Tokens (Requirement 42).
- **Simple_Stage**: The 2D SVG picture of the home: the existing flat cross-section of the eight Stage_Rooms of `src/ui/components/stage.ts` and `src/ui/svg/art.ts`, with the fixes of Requirements 1, 4, 5 and 6 and the Props of Requirement 2. It is the fallback of House_3D and the picture of the Graphics_Setting "Simple".
- **3D_Canvas**: The one `<canvas>` element that House_3D renders into.
- **Three_Chunk**: The separate JavaScript chunk, loaded by dynamic `import()`, that holds three.js and the House_3D code.
- **Renderer_Choice**: The value of the Graphics_Setting: `3d` or `simple`.
- **Graphics_Setting**: The setting "Graphics: 3D / Simple", saved in Storage as the field `settings.graphics` (Requirement 48).
- **Active_Renderer**: The renderer the App uses at this moment, 3D or Simple, given by the Renderer_Choice, the WebGL support of the browser and any WebGL context loss in this page session (Requirements 48 and 49).
- **WebGL_Support**: True WHEN a test canvas created by the main bundle returns a `webgl2` context, false otherwise.
- **Scene_State**: The pure description of everything the House_View shows: the focused room, the Props, the weather, the lights, the windows, the flashlight, the Dawn_Mix, the Water_Level, the items held and missing, and each Family_Avatar's look and reaction (Requirement 50). Both renderers draw from it.
- **Scene_Mirror**: The hidden DOM element `#scene-mirror` that writes the Scene_State and the render counters as data attributes, so that tests can read the scene without WebGL (Requirement 50).
- **Frame_Counter**: The number of frames House_3D has rendered since the page loaded, written in the Scene_Mirror as `data-frames`.
- **Render_Scheduler**: The pure state machine that decides whether House_3D renders a frame (Requirement 46).
- **Ambient_Loop**: A looping scene animation that runs while the Reduced_Motion_Preference is not set: weather Particles, fog drift, idle bob, sway, flicker and the Turntable_Turn.
- **Idle_Scene**: A House_View state in which no Camera_Pan, View_Drag, spring-back, reaction, Walk_In, Star_Pop, Screen_Shake or Ambient_Loop runs.
- **Camera_Rig**: The House_3D camera, set at a fixed three-quarter angle, with one target per Stage_Room.
- **View_Drag**: The optional pointer drag that turns the House_3D camera a little within the Drag_Limits.
- **Drag_Limits**: The bounds of the View_Drag: yaw of at most 15 degrees and pitch of at most 8 degrees either side of the Camera_Rig's base angle.
- **DPR_Cap**: The largest device pixel ratio House_3D renders at: 2 at viewport widths above 480 CSS pixels and 1.5 at 480 CSS pixels or less, at the Quality_Level `high`. At the Quality_Levels `medium` and `low` it is 1 (Requirement 56).
- **Cast_Strip**: The DOM row of Family_Avatar labels on a solid panel under the Scene_Panel. On the Simple_Stage it holds the SVG avatars with their labels; on House_3D it holds the label chips of the avatars drawn in the 3D scene.
- **Context_Loss**: A `webglcontextlost` event on the 3D_Canvas.
- **House_Cross_Section**: The flat cross-section of the earlier specs. On the 3D_Track it lives on as the Simple_Stage. No other criterion uses this term.
- **Room_Illustration**: The drawing of one Stage_Room inside the House_View.
- **Prop**: A named piece of furniture or equipment drawn inside a Room_Illustration, such as a stove or a bed.
- **Camera_Pan**: The move of the view into the focused Stage_Room. On House_3D it is a move of the Camera_Rig's position and target. On the Simple_Stage it is the existing slide of the room tiles by CSS `transform`. On the Isometric_Track it is a pan-and-zoom of the SVG by `transform`.
- **Parallax_Layer**: One of four depth layers of the scene: sky, far houses, the house, and foreground fog. Each layer moves by a different amount on screen during a Camera_Pan. On House_3D the layers are objects at different distances from the camera; on the Isometric_Track they are SVG layers.
- **Verdict_Stamp**: The single stamp on an Event_Card that states the verdict of that card: PASS, FAIL or ZOMBIFIED.
- **Title_Screen**: The first screen of the App, a picture of the haunted house at night with the logo, Wick and a Start button.
- **Character_Creator**: The screen (screen id `household`) that replaces the household form as the place where the user adds Survivors and Pets and gives each a look, shown with the House_View and the Family_Avatars. It contains every control of the existing Household screen (Requirements 8 and 33). It replaces the earlier Cast_Screen of this spec.
- **Walk_In**: The short animation in which a newly added Family_Avatar enters the house on the Character_Creator.
- **Finale**: The full-screen moment at the end of the night, shown before the Autopsy. The Dawn_Finale is for a Household that reaches Dawn. The Zombie_Finale is for a Household that is Zombified.
- **Star_Pop**: The animation that makes one star of the Star_Rating appear.
- **Fall_Hour**: The hour at which the Survival_Meter reaches 0.
- **Timeline_Track**: The redesigned Timeline: a horizontal track that spans hours 0 to 72 in proportion to time.
- **Track_Marker**: A mark on the Timeline_Track at the hour of an Event or a Decision_Slot.
- **Progress_Marker**: The marker on the Timeline_Track that shows the current hour, drawn as a moon at hour 0 that changes to a sun at hour 72.
- **Weather_Effect**: The set of scene elements that show one Threat on the Night_Stage: rain, wind-bent trees, a funnel cloud, flying debris, rising water, smoky sky, embers, snow, frosted windows, heat shimmer, a blazing sun or dark windows across the street.
- **Weather_Plan**: The pure mapping from a Threat to its Weather_Effects.
- **Particle**: One animated element of a Weather_Effect, such as one raindrop, snowflake, ember or piece of debris. On House_3D one Particle is one drawn instance of an instanced mesh.
- **Particle_Budget**: The largest number of Particles allowed on screen at one time, summed over all Weather_Effects. It is a pure function of the renderer and the viewport width: the Particle_Budget_3D WHILE the Active_Renderer is 3D, and the Particle_Budget_Simple on the Simple_Stage and the Isometric_Track.
- **Particle_Budget_3D**: The Particle_Budget of House_3D: 600 drawn instances at viewport widths above 480 CSS pixels and 250 at 480 CSS pixels or less, before the Quality_Level reduction of Requirement 56.
- **Particle_Budget_Simple**: The Particle_Budget of the Simple_Stage and the Isometric_Track: 60 at viewport widths above 480 CSS pixels and 30 at 480 CSS pixels or less. The Simple_Stage draws no Particles (Requirement 11.12), so on the Simple_Stage this budget is an upper bound that is never reached.
- **Screen_Shake**: A short movement of the Scene_Panel picture at an earthquake Event: a small offset of the Camera_Rig on House_3D, a CSS `transform` of the scene on the Simple_Stage and the Isometric_Track.
- **Lighting_Layer**: The decorative lighting of the Scene_Panel: the Vignette, the Light_Pools, the flashlight cones and the Lightning_Flash. On House_3D the Light_Pools, the flashlight cone and the Lightning_Flash are three.js lights inside the scene and the Vignette is a DOM overlay; on the Simple_Stage and the Isometric_Track all of them are SVG or CSS overlays.
- **Lighting_State**: The pure description of the House_3D lights for one moment: moonlight, warm house lights on or off, flashlight on or off, sky, fog and light colors, and Lightning_Flash level (Requirement 44).
- **Vignette**: The dark soft border drawn over the edges of the Scene_Panel.
- **Light_Pool**: A warm circle of light around a lamp, a candle or a lit window. On House_3D it is the light of a warm point light.
- **Lightning_Flash**: A brief brightening of the sky layer. On House_3D it is a brief brightening of the whole scene: the sky color, the hemisphere or ambient light and one flash light rise together, so that the sky, the house and the ground light up (Requirement 13.7).
- **Lightning_Event**: A group of 1 or 2 Lightning_Flashes shown together, at most one in any 8 seconds (Requirement 13.6).
- **Dawn_Mix**: A number from 0 to 1 that says how far the sky palette has moved from night to sunrise. It is a pure function of the current hour.
- **Water_Level**: A number from 0 to 1 that says how high the flood water has risen at the bottom of the House_View. It is a pure function of the current hour.
- **Card_Flip**: The animation that brings a new card in like a turning page.
- **Stamp_Thunk**: The animation of a Verdict_Stamp landing with squash-and-stretch.
- **Wax_Drip**: The animation of a round drop of wax running down the Courage_Candle when an Event deals damage.
- **Frame_Budget**: The performance limits of Requirement 15, and on House_3D also those of Requirement 47.
- **Mistake_Option**: A wrong option of a Decision_Question, written as a plausible, common mistake.
- **Length_Ratio**: For one Decision_Question, the number of characters in its longest final option text divided by the number of characters in its shortest final option text. A final option text is the text shown to the player, after any shortening of the correct option.
- **Shortened_Correct_Option**: A correct option of a Decision_Question whose text is a word-for-word excerpt of the Guidance_Doc sentence that the full correct option came from, as Requirement 18 defines. The old text is the full option before shortening.
- **Perf_Test**: The frame-time smoke test of Requirements 15 and 47, run by `npm run test:perf` with its own Playwright configuration `playwright.perf.config.ts`, in a headed Chromium on a real GPU, outside `npm run test:e2e`. It runs once on the Baseline_GPU and once on the High_Power_GPU (Requirement 15.16).
- **Baseline_GPU**: The integrated low-power AMD Radeon 780M GPU of the development laptop, chosen as a judge-like baseline for ordinary laptops and MacBooks. The Perf_Test result on this GPU is the one that must meet the frame-time limits.
- **High_Power_GPU**: The discrete NVIDIA GeForce RTX 4060 Laptop GPU of the development laptop. The Perf_Test result on this GPU is recorded and is not a gate.
- **Renderer_String**: The GPU name the browser reports through `WEBGL_debug_renderer_info` as `UNMASKED_RENDERER_WEBGL`, together with the plain `GL_RENDERER` (`RENDERER`) string.
- **Cutaway**: The pure rule that decides, for the focused Stage_Room, which parts of House_3D are lifted out of view so that the camera sees into the room: rooms above, the roof, inside partitions and outside walls (Requirement 42.12).
- **Liftable_Wall**: A named part of House_3D that the Cutaway may lift: an inside partition, an outside wall of a room (with its windows), the floor slab above a room, or the roof.
- **Lifted_Walls**: The set of Liftable_Walls that the Cutaway lifts for the focused Stage_Room, written in the Scene_Mirror as `data-lifted-walls`.
- **Flashlight_Beam**: The visible flashlight on House_3D after "Lights out": one soft, semi-transparent cone mesh together with the flashlight spotlight, which lights a clear circle on the floor or a wall of the focused room (Requirement 44.16).
- **Stormy_Sky**: The still sky of a storm Threat, colored by the Design_Token `--scene-sky-storm`, shown on House_3D when the Reduced_Motion_Preference is set and in the still weather forms (Requirement 44.20).
- **Quality_Level**: The rendering quality of House_3D: `high`, `medium`, `low` or `simple`, as Requirement 56 defines. It is session-only and never saved.
- **Quality_Controller**: The pure function of Requirement 56 that takes the Frame_Samples of a Warm_Up_Window and the current Quality_Level and returns the next Quality_Level.
- **Frame_Samples**: The intervals in milliseconds between consecutive frames that House_3D actually rendered inside one stretch of continuous rendering, with no interval measured across an idle gap.
- **Warm_Up_Window**: A measurement window of Requirement 56 that collects Frame_Samples until they add up to 3 seconds of rendering and hold at least 20 samples.
- **Quality_Hold**: A test-only switch, read from the `sessionStorage` key `zr-quality-test`, that keeps the Quality_Level fixed or feeds a synthetic frame time to the Quality_Controller (Requirement 56.13). The App offers no user control for it.
- **E2E_PORT**: The environment variable that sets the port of the Vite server that the Playwright configurations start and test (Requirement 57).
- **Lane**: One of three parallel streams of the remaining work, each in its own git worktree and branch: Lane A on `main` in this folder, Lane B in `../zombie-ready-lane-b` on the branch `lane-b`, and Lane C in `../zombie-ready-lane-c` on the branch `lane-c` (Requirement 58).
- **Lane_Log**: The progress file of one Lane, `docs/progress-log/lane-<x>.md`, which Lane A folds into `docs/progress-log.md` when it merges that Lane.
- **Shared_File**: A file that more than one Lane changes: `src/i18n/en.json`, the router (`src/ui/app.ts` and `src/ui/context.ts`), `src/ui/styles/tokens.css` and the credits of `README.md`. A Lane only adds to a Shared_File and never rewrites or removes what another Lane wrote.
- **Checkpoint_Fixes**: The owner's changes from the review of the 3D_Proof (the eight notes of the 2026-12-03 Checkpoint entry in `docs/progress-log.md`), delivered by Lane A as the first work of Group 2.
- **Delivery_Group**: One of the six groups of Requirement 28.1. Group 1 has two parts, Group 1a and Group 1b, split at the Checkpoint (Requirement 51). After the Checkpoint each Delivery_Group belongs to a Lane (Requirement 58). The task numbers of each group are set in the tasks document.
- **Live_Site**: The Netlify site `zombie-ready-72h`.
- **Pinned_Content**: The content that Requirement 20 locks with tests: `src/data/events.json`, `src/data/threats.json`, the damage and balance numbers of the Scenario_Brief, and the correct options (full or shortened), correct option ids, explanations and source URLs of the Decision_Catalog.
- **Still_Kit_Choice**: The keyboard-operable choice of the lit kit in the still version of the Flashlight_Moment.
- **Art_Addendum**: The short addition to the Art_Direction_File that Requirement 24 requires.
- **Isometric_House**: Alternative (isometric SVG), used only if the owner chooses it at the Checkpoint. One continuous isometric (2:1 dimetric) cartoon cut-away of the home, like a dollhouse with the front walls removed, with the eight Stage_Rooms, drawn as layered inline SVG (Requirement 31).
- **Iso_Projection**: Alternative (isometric SVG), used only if the owner chooses it at the Checkpoint. The pure function `iso(x, y, z)` that maps a point of the house grid to a point of the SVG picture, as Requirement 31 defines.
- **Depth_Order**: Alternative (isometric SVG), used only if the owner chooses it at the Checkpoint. The pure back-to-front order of the drawn items of the Isometric_House, as Requirement 31 defines.
- **House_Layer**: Alternative (isometric SVG), used only if the owner chooses it at the Checkpoint. One SVG group of the Isometric_House, drawn in Depth_Order.
- **Survivor_Look**: The cosmetic data of one Survivor: skin tone, hair style, hair color, outfit color, accessory and mobility aid (Requirement 34).
- **Pet_Look**: The cosmetic data of one Pet: coat color, coat pattern and collar color (Requirement 34).
- **Default_Look**: The Survivor_Look or Pet_Look that a pure function derives from the member's id and type, used for new members and for migrated saves.
- **Look_Roll**: The pure function behind the "Roll the dice" button, which picks a valid look from the Seed, the member id and a roll counter.
- **Creator_Card**: The card of the Character_Creator that holds the controls of one Survivor or one Pet.
- **Creator_Preview**: The picture of one Survivor or Pet with its current look on an open Creator_Card. WHILE the Active_Renderer is 3D it is the member's House_3D model on a small stage, drawn by the shared WebGL renderer of the page session (Requirement 33.17). WHILE the Active_Renderer is Simple it is the 2D SVG avatar.
- **Turntable_Turn**: The slow turn of the 3D Creator_Preview around its vertical axis. It is an Ambient_Loop.
- **Trait_Card**: A toggle card with an icon and plain text for one of the four Survivor flags (wears glasses or contacts, takes daily medication, medication needs refrigeration, uses a powered medical device).
- **Supplies_Hunt**: The screen (screen id `hunt`) in which the player records supplies by searching the House_View room by room (Requirements 36 to 38).
- **Real_House_Mode**: The Supplies_Hunt mode "Search my real house", in which the player checks the real home and answers for each item.
- **Wicks_House_Mode**: The Supplies_Hunt mode "Search Wick's house", a hidden-object game for players who are not at home.
- **Search_Spot**: A named place in a Stage_Room, such as the pantry, that holds one or more Physical_Items (Requirement 35).
- **Search_Spot_Map**: The data file `src/data/search-spots.json` that assigns every Physical_Item to exactly one Search_Spot, with its loader.
- **Physical_Item**: An item of the Item_Catalog that is a thing to own: every item of `src/data/items.json` that is not a Meeting_Item. There are 23.
- **Meeting_Item**: An item of the Item_Catalog that is a plan or a skill: the seven items of group `plan` and the three confirmations `medicationPlanConfirmed`, `refrigeratedMedicinePlanConfirmed` and `devicePowerPlanConfirmed`. There are 10.
- **Applicable_Item**: An item for which `itemApplies(itemId, household)` in `src/model/applicability.ts` returns true.
- **Hunt_Answer**: The answer of the player for one Physical_Item in Real_House_Mode: `found`, `missing` (shown as "Don't have") or `unsure` (shown as "Not sure").
- **Hunt_Answers**: The saved record of the Hunt_Answers, one per Physical_Item at most, kept in Storage.
- **Need_Quantity**: The quantity the scenario needs of a counted item, computed only from the household and the 3 days: water is 1 gallon times the number of Survivors times 3 (the existing `waterNeedGallons`), flashlights is 1 per Survivor, daysOfFood is 3, and blankets is 1 per Survivor.
- **Go_Bag_Bar**: The bar of the Supplies_Hunt that collects the items the player found, shown as text chips.
- **Shopping_List**: The generated list of items to get, grouped by room, with quantities and source links (Requirement 37).
- **Family_Meeting**: The part of the Supplies_Hunt at the kitchen table in which Wick asks about each Applicable Meeting_Item (Requirement 39).
- **Meeting_Card**: The dialogue card for one Meeting_Item in the Family_Meeting.
- **Quick_List**: The existing Supplies screen (screen id `supplies`), kept as the fast path that writes the same Inventory and Plan.
- **Practice_Inventory**: The session-only Inventory that Wicks_House_Mode writes, separate from the real Inventory (Requirement 38).
- **Wicks_House_Layout**: The pure result of the seeded function that decides which Physical_Items are hidden in which Search_Spots and which are missing from Wick's house.
- **Hunt_Clock**: The relaxed countdown of Wicks_House_Mode. Confirmed by the owner: it lasts 240 seconds, and it is not shown WHILE the Timer_Setting "no timer" is on or the Reduced_Motion_Preference is set (Requirement 38).
- **Item_Prop**: A small drawing of a held Physical_Item at its Search_Spot in the House_View: a low-poly model on House_3D, an SVG drawing on the Simple_Stage and the Isometric_Track.
- **Missing_Outline**: The dashed empty outline of an Applicable Physical_Item that the Inventory does not hold, drawn at its Search_Spot: dashed edge lines with no fill on House_3D, a dashed SVG outline on the Simple_Stage and the Isometric_Track.
- **Stage_Items_Status**: The visible text of the Night_Stage that states which items the focused room holds and which are missing.

---

## Requirements

### Requirement 1: Cards show all of their content

**User Story:** As a player, I want every card to show all of its text without a scrollbar, so that I never miss the real-life lesson or the third answer.

#### Acceptance Criteria

1. THE Night_Stage SHALL lay out the Scene_Panel and the Card_Panel so that the Card_Panel is a separate solid panel that never overlaps the Scene_Panel art, below the Scene_Panel at viewport widths of 900 CSS pixels or less and beside the Scene_Panel at wider viewports.
2. THE Card_Panel SHALL contain no Inner_Scroll for any Event_Card, Decision_Card, Flashlight_Moment card, Go_Bag_Game card or Go_Bag_Report at any Target_Viewport.
3. WHILE the viewport is 1280 by 800 or 1440 by 900, THE Night_Stage SHALL fit the Scene_Panel, the Timeline_Track, the Card_Panel and the Next and skip controls inside the viewport, so that the document scroll height is no greater than the viewport height.
4. WHILE the viewport is 390 by 844, THE Night_Stage SHALL keep the complete bounding box of every card inside the viewport, and SHALL keep the Next and skip controls inside the viewport, with no Inner_Scroll.
5. WHILE a Decision_Card waits for an answer at any Target_Viewport, THE Night_Stage SHALL show the prompt, the countdown and all three options completely inside the viewport without scrolling.
6. WHEN an Event_Card is presented, THE Card_Panel SHALL show the hour, the title, the Verdict_Stamp, the story line, the damage, the Survival_Meter value, the "In real life" line and every source link of that card, each completely inside the Card_Panel.
7. WHEN a Decision_Card is revealed, THE Card_Panel SHALL show the correct action, the explanation and every source link of that question completely inside the Card_Panel.
8. WHEN the Scene_Panel and the Card_Panel compete for height, THE Night_Stage SHALL give the Card_Panel the height its content needs and SHALL give the Scene_Panel the remaining height, with a Scene_Panel height of at least 160 CSS pixels at 390 by 844.
9. IF the viewport is smaller than 390 by 844 CSS pixels, THEN THE Night_Stage SHALL let the document scroll vertically and SHALL still contain no Inner_Scroll.
10. THE Night_Stage SHALL keep the document scroll width no greater than the viewport width at every viewport width from 320 to 1920 CSS pixels.
11. THE Night_Stage SHALL keep the Next and skip controls in the same position on screen for the whole night at each Target_Viewport, as game-feel Requirement 1.6 requires.
12. THE Night_Stage SHALL keep body text at 16 CSS pixels or more at 390 by 844.

### Requirement 2: Recognizable rooms

**User Story:** As a player, I want each room to look like a real room with furniture, so that I know where in the house each event happens.

#### Acceptance Criteria

1. THE App SHALL draw each of the eight Stage_Rooms as a Room_Illustration with the Props listed in this requirement, each Prop with a distinct silhouette that stays distinguishable in grayscale: on House_3D as low-poly meshes built in code from boxes, cylinders, spheres and capsules (Requirement 42), on the Simple_Stage as original inline SVG, and on the Isometric_Track as original inline SVG in the isometric view of Requirement 31.
2. THE Room_Illustration of the kitchen SHALL show a stove, a fridge and a table.
3. THE Room_Illustration of the garage SHALL show a car, a generator and a tool wall.
4. THE Room_Illustration of the basement SHALL show stairs, shelves and a water heater.
5. THE Room_Illustration of the bedroom SHALL show a bed and a lamp.
6. THE Room_Illustration of the bathroom SHALL show a tub.
7. THE Room_Illustration of the living room SHALL show a sofa, a TV and a window.
8. THE Room_Illustration of the front door SHALL show a door and coat hooks.
9. THE Room_Illustration of the yard SHALL show a fence, trees and the moon.
10. THE App SHALL list every Prop of each Room_Illustration in the Scene_Mirror as an element with a `data-prop` attribute that holds its name inside the element of its room, for both renderers, and THE Simple_Stage and the Isometric_House SHALL also mark each drawn Prop with `data-prop`, so that tests can read which Props a Room_Illustration contains.
11. THE App SHALL give every Room_Illustration its own floor, wall and trim colors from the Design_Tokens, so that two neighboring rooms differ in palette as well as in Props.
12. WHEN a Stage_Room is in focus, THE Scene_Panel SHALL show that room's name as visible text.
13. THE Room_Illustrations SHALL use rounded shapes, with no sharp spikes, no jagged teeth and no dripping edges, as the Art_Direction_File requires: thick soft outlines on the Simple_Stage and the Isometric_House, and on House_3D rounded or bevelled primitives with a dark outline shell or edge lines of the Design_Token outline color.
14. THE Room_Illustrations SHALL be decorative: each SVG Room_Illustration SHALL carry `aria-hidden="true"` and an empty text alternative, and the 3D_Canvas SHALL carry `aria-hidden="true"` as Requirement 53 states.
15. WHEN the Room_Map assigns an Event or a Decision_Question to a Stage_Room, THE Night_Stage SHALL show that Stage_Room in focus, and the Room_Map SHALL stay unchanged.
16. THE App SHALL place every Prop of a Room_Illustration on the floor of its room so that a Prop in front hides the part of a Prop behind it: on House_3D by the depth buffer, on the Simple_Stage by drawing order, and on the Isometric_Track by a Depth_Order position on the floor grid.

### Requirement 3: Camera pan-and-zoom and parallax

**User Story:** As a player, I want the view to glide across one house as the night moves from room to room, so that the house feels like one real place.

#### Acceptance Criteria

1. THE Scene_Panel SHALL draw the eight Room_Illustrations as one connected House_View, as Requirement 42 defines for House_3D and Requirement 31 for the Isometric_Track, with no frame or gap that makes a room look like a separate picture, and THE Simple_Stage SHALL keep its one cross-section picture of the eight rooms.
2. WHEN the focus changes from one Stage_Room to another, THE Scene_Panel SHALL perform a Camera_Pan into the new room that lasts 600 milliseconds or less, WHILE the Reduced_Motion_Preference is not set.
3. THE Camera_Pan SHALL change only the Camera_Rig position and target on House_3D, and only the CSS `transform` property of the scene layers on the Simple_Stage and the Isometric_Track, and SHALL change no DOM layout.
4. WHEN a Camera_Pan runs on House_3D or on the Isometric_Track, THE Scene_Panel SHALL move the four Parallax_Layers by different on-screen amounts, the sky by the least, then the far houses, then the house, then the foreground fog by the most, so that the layers show depth, and WHEN a Camera_Pan runs on the Simple_Stage, THE Simple_Stage SHALL move its room tiles as one layer.
5. WHEN a Stage_Room is in focus at the end of a Camera_Pan, THE Scene_Panel SHALL show that room completely inside the Scene_Panel, zoomed so that the room fills the full width of the Scene_Panel at 390 by 844 and the full height of the Scene_Panel at 1280 by 800 and 1440 by 900.
6. WHILE the Reduced_Motion_Preference is set, THE Scene_Panel SHALL cut to the new Stage_Room at once, with no Camera_Pan and no Parallax_Layer movement.
7. WHEN the focus stays on the same Stage_Room from one card to the next, THE Scene_Panel SHALL perform no Camera_Pan.
8. THE Night_Stage element and the Scene_Mirror SHALL expose the focused room as a `data-room` attribute with the Stage_Room id, for both renderers, so that tests can read it.
9. THE foreground fog SHALL stay out of the Card_Panel, SHALL never cover text or controls, and SHALL be decorative with `aria-hidden="true"`.
10. WHEN the user returns to The Night from another screen, THE Night_Stage SHALL show the Stage_Room of the current card at once, with no Camera_Pan.

### Requirement 4: One verdict per card

**User Story:** As a player, I want each card to say one clear thing about how that hour went, so that a failed hour never also says I survived.

#### Acceptance Criteria

1. THE Event_Card SHALL show exactly one Verdict_Stamp.
2. WHEN an Event passes, THE Verdict_Stamp SHALL read PASS with a pass icon.
3. WHEN an Event fails and the Survival_Meter stays above 0, THE Verdict_Stamp SHALL read FAIL with a fail icon.
4. WHEN an Event fails and the Survival_Meter reaches 0, THE Verdict_Stamp SHALL read ZOMBIFIED with a fail icon, and THE Event_Card SHALL show no PASS or FAIL text anywhere else on the card.
5. THE Event_Card SHALL show no "Survived" text.
6. THE Verdict_Stamp SHALL carry a `data-verdict` attribute with the value `pass`, `fail` or `zombified`, and THE Event_Card SHALL keep its `data-outcome` attribute with the value `pass` or `fail`.
7. WHEN an Event_Card is presented, THE Verdict_Stamp text SHALL be present in the document at once, so that the Stamp_Thunk animation never delays the text.
8. THE Event_Card SHALL keep the class `card`, a heading of level 3, the attribute `data-event` and the id attributes game-feel Requirement 20.9 names, with the verdict test ids adapted as Requirement 26 lists.
9. THE Timeline_Track SHALL show the same verdict for each Event as its Event_Card shows: PASS, FAIL or Zombified.
10. THE verdict of an Event_Card SHALL be computed by a pure function of the Event's outcome, and that function SHALL return `zombified` exactly WHEN the Survival_Meter after the Event is 0.

### Requirement 5: Capitalized labels

**User Story:** As a player, I want people and pets labeled like "Adult 1" and "Dog 1", so that the labels match the rest of the app.

#### Acceptance Criteria

1. THE App SHALL show every generated Survivor or Pet label with its first letter in upper case, so that "adult 1" is shown as "Adult 1" and "dog 1" as "Dog 1".
2. THE App SHALL apply criterion 1 to the Family_Avatar labels, the story lines, the Autopsy, the Result screen, the Character_Creator and the accessible names that use a generated label.
3. WHERE the user typed a name for a Survivor or a Pet, THE App SHALL show that name exactly as typed.
4. THE App SHALL produce the capitalized label in one pure function, so that every screen shows the same text.
5. THE App SHALL keep the generated label numbering unchanged, so that the second adult is "Adult 2".

### Requirement 6: One Wick line per card

**User Story:** As a player, I want Wick to talk about the card I am looking at, so that his words never describe the card before.

#### Acceptance Criteria

1. WHEN any card is presented, THE Ghost_Guide SHALL replace the text of the Speech_Bubble with a line written for that card, before the card is announced.
2. WHEN an Event_Card is presented, THE Ghost_Guide SHALL speak a line for the outcome of that Event: pass, fail or zombified.
3. WHEN a Decision_Card is presented and waits for an answer, THE Ghost_Guide SHALL speak a line from a new list of question lines in the I18n_Catalog, each line of 1 to 120 characters, cartoon-spooky, and without advice, so that no line for a past outcome stays on screen over a question.
4. WHEN a Decision_Answer is revealed, THE Ghost_Guide SHALL speak a line for correct, wrong or unanswered, as game-feel Requirement 4.4 requires.
5. WHEN the Flashlight_Moment, the Go_Bag_Game or the Go_Bag_Report is presented, THE Ghost_Guide SHALL speak a line written for that moment, from the I18n_Catalog.
6. THE Speech_Bubble SHALL carry a `data-card` attribute that holds the id of the card it belongs to and a `data-line` attribute that holds the I18n_Catalog key of the line, so that tests can check that the bubble belongs to the current card.
7. WHEN the user returns to The Night from another screen, THE Ghost_Guide SHALL speak the line for the card now shown.
8. THE Ghost_Guide SHALL announce the line together with the card in one live-region message, as game-feel Requirement 4.7 requires.
9. WHERE a Speech_Bubble gives a hint or advice, THE Speech_Bubble SHALL take the advice only from the Guidance_Doc and SHALL show the source link, as game-feel Requirement 4.5 requires.
10. THE Ghost_Guide SHALL choose the line with the Seed and the card id, so that the same Seed and the same night give the same lines.

### Requirement 7: Title screen

**User Story:** As a player, I want to open the app on a picture of the haunted house with a big Start button, so that it feels like a game and not a form.

#### Acceptance Criteria

1. WHEN the App is opened and the user has not yet left the Title_Screen in this browser session, THE App SHALL show the Title_Screen as the first screen.
2. THE Title_Screen SHALL show the House_View at night with lit windows (on the 3D_Track, first the Simple_Stage house as inline SVG and then House_3D once the Three_Chunk is ready, as Requirement 47.9 states), the logo with the name "Zombie-Ready" as a heading of level 1 in real text, Wick floating beside the house, and the question "Would your family survive 72 hours?" as text.
3. THE Title_Screen SHALL show one large Start button with an accessible name, and WHEN the user activates it, THE App SHALL show the Character_Creator.
4. THE Title_Screen SHALL show the Unofficial_Notice inside the viewport without scrolling at every Target_Viewport.
5. THE Title_Screen SHALL fit inside the viewport without scrolling at every Target_Viewport.
6. WHILE the Reduced_Motion_Preference is not set, THE Title_Screen SHALL show Wick with a gentle idle bob and lit windows with a gentle glow, and WHILE the Reduced_Motion_Preference is set, THE Title_Screen SHALL show both without motion.
7. WHEN the Title_Screen opens, THE App SHALL make the Start button the first control in the tab order, and SHALL announce the title screen in the polite live region.
8. THE Title_Screen SHALL be fully operable by keyboard, with a visible focus indicator at 3:1 contrast.
9. WHEN saved data exists in Storage, THE Title_Screen SHALL still show the Start button, and WHEN the user activates it, THE App SHALL show the Character_Creator with the saved Household.
10. THE Title_Screen SHALL show no logo or seal of any organization and SHALL make no network request other than own-origin requests for static assets, which include the Three_Chunk WHILE the Active_Renderer is 3D.
11. THE Title_Screen SHALL be excluded from the printed Field_Manual.
12. WHEN the user returns to the Title_Screen through the navigation, THE App SHALL keep all Household, Inventory, Plan and Threat data unchanged.

### Requirement 8: Cast your family (extended by Requirements 33 and 34)

**User Story:** As a parent, I want to see each person and pet walk into the house as I add them, so that building my household feels like casting a game.

#### Acceptance Criteria

1. THE Character_Creator SHALL replace the household form as the place to add and remove Survivors and Pets, and SHALL keep every control, id and accessible name of the existing Household screen (including `#new-name`, `#new-type`, `#new-pet-type`, `#nav-household`, the `flag-{id}-{flag}` and `new-flag-{flag}` checkboxes, and the Add, Edit and Remove buttons in their existing order), so that existing flows still pass. Requirement 33 adds the look controls.
2. THE Character_Creator SHALL show the House_View at night with an open front door, and the Family_Avatars of the current Household inside or at the door.
3. WHEN the user adds a Survivor or a Pet, THE Character_Creator SHALL show the new Family_Avatar entering the house with a Walk_In that lasts 600 milliseconds or less and does not loop, WHILE the Reduced_Motion_Preference is not set.
4. WHEN the user removes a Survivor or a Pet, THE Character_Creator SHALL remove the matching Family_Avatar, with a short exit of 600 milliseconds or less WHILE the Reduced_Motion_Preference is not set.
5. WHILE the Reduced_Motion_Preference is set, THE Character_Creator SHALL show an added or removed Family_Avatar appear or disappear at once, with no Walk_In.
6. THE Character_Creator SHALL show each Family_Avatar with its capitalized label as visible text.
7. WHEN the Household has more than 8 members, THE Character_Creator SHALL show 8 Family_Avatars and the text "+N more", as game-feel Requirement 3.3 requires.
8. WHEN the Household changes, THE Character_Creator SHALL announce the change in the polite live region, naming the label and the new count of Survivors and Pets.
9. THE Character_Creator SHALL show the Survivor and Pet controls and the avatar picture at 390 by 844 without horizontal scrolling and without Inner_Scroll.
10. THE Character_Creator SHALL keep the rule that the night cannot start without at least one Survivor, and SHALL show the existing text of that rule.
11. THE Family_Avatars on the Character_Creator SHALL be the same Family_Avatars, with the same saved look, as on the Supplies_Hunt, the Night_Stage, the Finale and the Share_Card.
12. THE Character_Creator SHALL draw all art as decorative inline SVG or in the 3D_Canvas, each with `aria-hidden="true"`, and SHALL make every control keyboard operable.

### Requirement 9: Finale

**User Story:** As a player, I want the end of the night to be a full-screen moment with a sunrise or a silly zombie shuffle, so that the result feels like the ending of a game.

#### Acceptance Criteria

1. WHEN the night ends, whether by the last card, by a skip, or after a Replay, THE App SHALL show the Finale as a full-screen scene, with the headline, the hour or Dawn text, and the Star_Rating text inside the viewport at every Target_Viewport without scrolling.
2. WHEN the Household reaches Dawn, THE Dawn_Finale SHALL show the sun rising over the House_View, the Family_Avatars in the celebrate Avatar_Reaction, and the Star_Rating stars appearing one by one.
3. WHEN a star appears in the Dawn_Finale, THE Dawn_Finale SHALL show it with a Star_Pop of 600 milliseconds or less, and SHALL start each Star_Pop 400 milliseconds or less after the one before, WHILE the Reduced_Motion_Preference is not set.
4. THE Dawn_Finale SHALL show the text "N of 3 stars" for the awarded Star_Rating, and SHALL show filled and empty stars with a text or shape difference in addition to color.
5. WHEN the Household is Zombified, THE Zombie_Finale SHALL show the Family_Avatars in the zombified Avatar_Reaction doing a silly zombie shuffle, and SHALL stamp the Fall_Hour onto the scene as a Stamped_Label with a Stamp_Thunk.
6. THE Zombie_Finale SHALL show the text of the Fall_Hour, the encouraging text of game-feel Requirement 11.3, and the Star_Rating text "0 of 3 stars".
7. THE Zombie_Finale SHALL keep the zombie shuffle silly and harmless, with a goofy grin and droopy arms and with no gore, no blood and no wounds.
8. WHILE the Reduced_Motion_Preference is set, THE Finale SHALL show the final picture at once: the sun risen, all stars shown, or the zombie pose held, with the Fall_Hour stamp in place and no animation.
9. THE Finale SHALL keep the result headline in the element `#result-headline` with the same text as today, and SHALL keep the Quick_Thinking_Gain text in the element with the test id `quick-thinking-gain`.
10. WHEN the Finale appears, THE App SHALL move keyboard focus to the headline of the Finale and SHALL announce the result, the Star_Rating and the Fall_Hour or Dawn text in one polite live-region message.
11. THE Finale SHALL show a control "See the autopsy" that moves keyboard focus and the view to the Autopsy below the Finale, and the Autopsy, the Badge_Shelf, the Share_Card control, the Replay controls and the Field_Manual link SHALL follow the Finale below it in the same screen.
12. THE Finale SHALL keep the Share_Card, the Badges and the Replay behavior of the game-feel spec unchanged.
13. WHEN a Replay changes the result, THE Finale SHALL update the headline, the stars and the Fall_Hour, and SHALL announce the new Star_Rating, as game-feel Requirement 11.6 requires.
14. THE Finale SHALL be excluded from the printed Field_Manual and from the printed plan, which SHALL stay black on white as game-feel Requirement 15.11 requires.
15. THE Finale SHALL show text on solid or near-solid panels that meet AA contrast, and SHALL never place text directly on the sun, the sky glow or the fog.
16. THE Finale SHALL show no flash of more than 3 flashes in any one second.
17. THE Finale SHALL make no network request other than own-origin requests for static assets.

### Requirement 10: Timeline track

**User Story:** As a player, I want to see the 72 hours as a real track with a moon turning into a sun, so that I know how far the night has gone and where the next question will come.

#### Acceptance Criteria

1. THE Timeline_Track SHALL draw a horizontal track that spans hours 0 to 72, with the horizontal position of any hour proportional to that hour.
2. THE Timeline_Track SHALL label hours 0, 24, 48 and 72 as visible text.
3. THE Timeline_Track SHALL show the Progress_Marker at the position of the current card's hour, as a moon at hour 0 that changes to a sun at hour 72, with the change in step with the Dawn_Mix.
4. THE Timeline_Track SHALL show one Track_Marker at the hour of every Event and every Decision_Slot of the current night, so that upcoming markers are visible before they are reached.
5. THE Timeline_Track SHALL draw Event markers and Decision markers with different shapes, so that the two kinds are distinguishable without color.
6. WHEN an Event has been presented, THE Timeline_Track SHALL show its Track_Marker with the verdict text PASS, FAIL or Zombified and a matching icon, as Requirement 4.9 requires.
7. WHEN a Decision_Card has been answered, THE Timeline_Track SHALL show its Track_Marker with the text "Right", "Wrong" or "No answer" and a matching icon.
8. THE Timeline_Track SHALL expose each marker of a presented card as a list item with an accessible name that holds the hour, the title and the outcome, and SHALL keep the attributes `data-event`, `data-outcome` and `data-decision` and the class `timeline__text` of game-feel Requirement 2.5.
9. THE Timeline_Track SHALL expose a list item only for a card already presented or currently shown, and SHALL draw every upcoming marker as a decorative element with `aria-hidden="true"` that is not a list item, so that the count of list items equals the count of presented cards.
10. THE Timeline_Track SHALL mark the current marker with `aria-current="step"` and with a visible marker that does not rely on color alone, and SHALL show the text "Hour N of 72".
11. WHEN the Survival_Meter reaches 0, THE Timeline_Track SHALL mark the Fall_Hour with the text "Zombified", SHALL stop the Progress_Marker at the Fall_Hour, and SHALL show the later part of the track as inactive with a text or pattern difference in addition to color.
12. THE Timeline_Track SHALL keep any two Track_Markers from overlapping, by placing close markers on separate lanes, at viewport widths of 320, 390 and 1280 CSS pixels.
13. THE Timeline_Track SHALL keep every marker at least 12 CSS pixels wide and 12 CSS pixels high, and SHALL fit inside the viewport width without horizontal scrolling.
14. THE position of an hour on the Timeline_Track SHALL be computed by a pure function that is nondecreasing in the hour, returns 0 for hour 0 and 100 percent for hour 72, and never returns a value outside 0 to 100 percent.
15. WHILE the Reduced_Motion_Preference is set, THE Timeline_Track SHALL move the Progress_Marker to its new position at once.
16. WHEN the Progress_Marker moves, THE Timeline_Track SHALL move it by `transform` only, over 600 milliseconds or less, WHILE the Reduced_Motion_Preference is not set.
17. THE Timeline_Track SHALL stay inside the Scene_Panel's top area and SHALL not push the Card_Panel out of the viewport, as Requirement 1 requires.

### Requirement 11: Threat weather

**User Story:** As a player, I want the weather of my chosen threat to show on the house, so that I can see what kind of night it is.

#### Acceptance Criteria

1. THE App SHALL define the Weather_Plan as a pure function of the Threat, with no DOM access.
2. WHERE the Threat is a hurricane, THE Scene_Panel SHALL show rain and trees bent by the wind.
3. WHERE the Threat is a tornado, THE Scene_Panel SHALL show a funnel cloud and flying debris.
4. WHERE the Threat is a flood, THE Scene_Panel SHALL show water at the bottom of the House_View, with its height given by the Water_Level.
5. WHERE the Threat is a wildfire, THE Scene_Panel SHALL show an orange smoky sky and rising embers.
6. WHERE the Threat is an earthquake, THE Scene_Panel SHALL show cracks drawn as rounded lines on the walls and tilted Props, and SHALL perform the Screen_Shake of Requirement 12.
7. WHERE the Threat is a winter storm, THE Scene_Panel SHALL show falling snow and frosted windows.
8. WHERE the Threat is a heat wave, THE Scene_Panel SHALL show heat shimmer and a blazing sun.
9. WHERE the Threat is a power outage, THE Scene_Panel SHALL show dark windows on the far houses across the street from hour 0.
10. THE Water_Level SHALL be 0 at hour 0, SHALL never decrease as the hour grows, and SHALL never exceed 0.25 of the House_View height.
11. THE App SHALL keep the number of Particles on screen at or below the Particle_Budget of the Active_Renderer and the viewport width, summed over all Weather_Effects: at or below the Particle_Budget_3D (600 above 480 CSS pixels, 250 at 480 CSS pixels or less, reduced by the Quality_Level of Requirement 56) on House_3D, and at or below the Particle_Budget_Simple (60 and 30) on the Simple_Stage and the Isometric_Track.
12. THE App SHALL animate Particles on House_3D only by updating the instance matrices and the material opacity of one instanced mesh per Weather_Effect, and on the Isometric_Track by `transform` and `opacity` only, and THE Simple_Stage SHALL show no Particles.
13. THE App SHALL place every Weather_Effect behind the Card_Panel and behind every text element, and SHALL never draw a Weather_Effect over text or controls.
14. WHILE the Reduced_Motion_Preference is set, THE Scene_Panel SHALL show no animated Particle and no moving Weather_Effect, and SHALL show the Weather_Effects that have a still form (bent trees, funnel cloud, water at its level, smoky sky, frosted windows, dark windows, cracks) as still pictures.
15. WHEN the Night_Stage is hidden or another screen is shown, THE App SHALL stop all Weather_Effect animation and release its animation resources.
16. THE Weather_Effects SHALL be decorative, with `aria-hidden="true"` and an empty text alternative (on House_3D through the hidden 3D_Canvas), and the Night_Stage SHALL state the weather in text, in the form "Weather: heavy rain and wind", from the I18n_Catalog, for both renderers.
17. THE Weather_Effects SHALL use only original inline SVG, CSS, canvas drawing and three.js geometry built in code from primitives, with no downloaded model or texture, and SHALL keep the cartoon-spooky tone with no gore and no scary imagery.
18. THE Weather_Plan SHALL give every one of the eight Threats at least one Weather_Effect, and SHALL give the Threats pairwise different sets of Weather_Effects.

### Requirement 12: Earthquake shake

**User Story:** As a player, I want the house to rumble briefly when the earthquake hits, so that the threat feels real without making me dizzy.

#### Acceptance Criteria

1. WHERE the Threat is an earthquake, WHEN the Night_Stage presents the first card of the night or an Event_Card for an Event whose damage the earthquake modifier changes, THE Scene_Panel SHALL perform one Screen_Shake.
2. THE Screen_Shake SHALL last 400 milliseconds or less, SHALL move the Scene_Panel by 6 CSS pixels or less in any direction, and SHALL occur at most once per card.
3. THE Screen_Shake SHALL change only the Camera_Rig offset on House_3D, so that the picture moves by 6 CSS pixels or less on screen, and only the CSS `transform` property of the scene layer on the Simple_Stage and the Isometric_Track, SHALL leave the Card_Panel, the Timeline_Track and every control still, and SHALL never move text.
4. THE Screen_Shake SHALL not flash, and SHALL not repeat more than 3 oscillations per second of its duration times the number of its shakes.
5. WHILE the Reduced_Motion_Preference is set, THE Scene_Panel SHALL perform no Screen_Shake.
6. IF the Threat is not an earthquake, THEN THE Scene_Panel SHALL perform no Screen_Shake.
7. THE App SHALL perform no Screen_Shake on a Decision_Card, a Flashlight_Moment or the Go_Bag_Game.
8. WHEN a Screen_Shake runs, THE Night_Stage SHALL keep keyboard focus where it was and SHALL announce nothing extra.
9. THE Art_Addendum of Requirement 24 SHALL record this requirement as the only exception to the "No screen shake" rule of the Art_Direction_File.

### Requirement 13: Lighting

**User Story:** As a player, I want warm light, deep shadow and a slow sunrise on the stage, so that the night looks cozy and cinematic.

#### Acceptance Criteria

1. THE Scene_Panel SHALL draw a Vignette over its edges, with no text under the darkest part, and SHALL never draw the Vignette over the Card_Panel.
2. WHILE the warm house lights are on, THE Scene_Panel SHALL draw a Light_Pool around each lamp, each candle and each lit window in the focused room, using the warm color family of the Art_Direction_File: on House_3D by the warm point lights of Requirement 44, and on the Isometric_Track by an SVG overlay.
3. WHERE the Inventory holds at least one flashlight, WHEN the "Lights out" Event has been presented, THE Scene_Panel SHALL show a flashlight cone from the Family_Avatars in the flashlight yellow-white of the Design_Tokens: on House_3D as the spotlight of Requirement 44, and on the Isometric_Track as an SVG cone.
4. THE Scene_Panel SHALL show the windows of the House_View as lit before the "Lights out" Event and as dark from that Event onward, for every Threat, with a lit-state text equivalent in the stage status text.
5. WHERE the Threat is a power outage, THE Scene_Panel SHALL also show the windows of the far houses as dark from hour 0.
6. WHERE the Threat is a hurricane, a tornado or a flood, THE Scene_Panel SHALL show a Lightning_Event from time to time, at most one Lightning_Event in any 8 seconds, with 1 or 2 flashes in a Lightning_Event, and SHALL never exceed 3 flashes in any one second.
7. THE Lightning_Flash SHALL change only the sky color, the hemisphere or ambient light intensity and the intensity of one flash light on House_3D, so that the sky, the house and the ground brighten together, and only the `opacity` of the sky layer and the far-house layer on the Isometric_Track, SHALL cover no text, SHALL lift the brightness of the sky by no more than the amount that keeps the brightest sky color below the luminance step that WCAG 2.3.1 treats as a general flash, and SHALL raise the hemisphere or ambient light intensity on House_3D to at most 3 times its value before the flash.
8. WHILE the Reduced_Motion_Preference is set, THE Scene_Panel SHALL show no Lightning_Flash and no flicker or glow animation, and SHALL show Light_Pools and the Vignette as still pictures.
9. THE App SHALL compute the Dawn_Mix as a pure function of the current hour that is 0 at hours up to 40, is 1 at hour 72, and never decreases as the hour grows.
10. WHEN the Dawn_Mix grows, THE Scene_Panel SHALL move the sky palette toward the sunrise palette of the Design_Tokens over 600 milliseconds or less, WHILE the Reduced_Motion_Preference is not set: on House_3D by changing the sky, fog and light colors through the Lighting_State of Requirement 44, and on the Simple_Stage and the Isometric_Track by changing the opacity of a sunrise layer.
11. WHEN the Household is Zombified, THE Scene_Panel SHALL hold the Dawn_Mix at its value at the Fall_Hour.
12. THE Lighting_Layer SHALL be decorative with `aria-hidden="true"`, SHALL never cover text or controls, and SHALL ignore pointer events.
13. THE Lighting_Layer SHALL take every color from the Design_Tokens and SHALL keep warm colors for things that help the player, as the Art_Direction_File requires, except where the Art_Addendum allows the sunrise palette and the wildfire sky.
14. THE lightning scheduler SHALL choose the flash count of each Lightning_Event (1 or 2) by a pure function of the Seed and the index of the Lightning_Event, so that the same Seed gives the same counts and both counts occur within any 20 consecutive Lightning_Events.
15. WHEN a Lightning_Event ends on House_3D, THE House_3D SHALL return the sky color and every light intensity that the Lightning_Flash raised to the values of the current Lighting_State.

### Requirement 14: Motion polish

**User Story:** As a player, I want cards to turn like pages, stamps to land with a thunk, the candle to drip and the characters to act, so that every choice feels physical.

#### Acceptance Criteria

1. WHEN a card is presented, THE Card_Panel SHALL bring it in with a Card_Flip of 500 milliseconds or less, WHILE the Reduced_Motion_Preference is not set.
2. THE Card_Flip SHALL change only `transform` and `opacity`, and SHALL leave the card text readable at its end.
3. WHEN a card has finished its Card_Flip, THE Night_Stage SHALL show the card with the same layout it would have without the Card_Flip.
4. WHEN a Verdict_Stamp appears, THE Verdict_Stamp SHALL land with a Stamp_Thunk of 400 milliseconds or less that squashes on landing, stretches on take-off and settles, WHILE the Reduced_Motion_Preference is not set.
5. WHEN an Event deals damage, THE Courage_Candle SHALL show a Wax_Drip of 600 milliseconds or less, drawn as a round drop, together with the "-N" text of game-feel Requirement 5.3.
6. WHEN a Wax_Drip finishes, THE Courage_Candle SHALL show the new candle height and the Survival_Meter number as text, as game-feel Requirement 5.2 requires.
7. WHILE the Ghost_Guide is shown, THE Ghost_Guide SHALL bob gently, WHILE the Reduced_Motion_Preference is not set, and SHALL react to each card with a cheer on a pass or a correct answer and a friendly wince on a fail, within 600 milliseconds and without looping.
8. WHEN a Family_Avatar reacts, THE Family_Avatar SHALL perform an anticipation of 150 milliseconds or less, then the reaction, then a follow-through that settles, with the whole reaction lasting 600 milliseconds or less and not looping, WHILE the Reduced_Motion_Preference is not set.
9. THE App SHALL animate every DOM and SVG effect of this requirement by `transform` and `opacity` only, and every House_3D effect of this requirement by object position, rotation, scale and material opacity only.
10. WHILE the Reduced_Motion_Preference is set, THE App SHALL show every effect of this requirement as its final state at once, with no Card_Flip, no Stamp_Thunk, no Wax_Drip, no bob and no anticipation.
11. THE App SHALL keep the existing Avatar_Reaction attribute `data-reaction` and the existing Ghost_Guide attribute `data-expression` on the DOM elements of the Cast_Strip and the Ghost_Guide for both renderers, and SHALL write the same values in the Scene_Mirror, so that existing tests keep working.
12. THE App SHALL start each effect of this requirement within 100 milliseconds of the card appearing, and SHALL not delay the Next control, keyboard focus or the live-region announcement.

### Requirement 15: Performance budget

**User Story:** As a player on a mid-range laptop, I want the animation to stay smooth, so that the game feels polished and not laggy.

#### Acceptance Criteria

1. THE App SHALL animate only the CSS properties `transform` and `opacity` in the Night_Stage, the Character_Creator, the Supplies_Hunt, the Title_Screen and the Finale, with the single exceptions of WebGL rendering into the 3D_Canvas, 2D canvas drawing and SVG `transform` attributes.
2. THE App SHALL keep the number of animated DOM and SVG elements on screen at or below 120 at any time, and THE House_3D objects SHALL stay within the draw-call and triangle limits of Requirement 47 instead.
3. THE App SHALL keep Particles within the Particle_Budget of the Active_Renderer at all times: the Particle_Budget_3D on House_3D and the Particle_Budget_Simple on the Simple_Stage and the Isometric_Track.
4. THE App SHALL read layout (for example `getBoundingClientRect`) and write styles in separate phases of one animation frame, with no layout read between style writes in one frame.
5. THE App SHALL run at most one `requestAnimationFrame` loop for all scene animation that needs JavaScript and for House_3D rendering, driven by the Render_Scheduler of Requirement 46, and SHALL stop it WHILE the screen that shows the House_View is hidden or the document is hidden.
6. WHEN the Perf_Test runs on the Night_Stage with a weather Threat for 3 seconds in a headed Chromium on the Baseline_GPU with the Active_Renderer 3D, the Quality_Hold at `high` and no CPU throttling, THE App SHALL show a 95th percentile frame interval of 20 milliseconds or less.
7. WHEN the Perf_Test of criterion 6 runs with the Chromium DevTools CPU throttling rate set to 4, THE App SHALL show a 95th percentile frame interval of 40 milliseconds or less.
8. THE Perf_Test SHALL cover the hurricane, flood, winter storm and wildfire Threats at 1280 by 800 and the hurricane Threat at 390 by 844 with the Active_Renderer 3D, and the hurricane Threat at 390 by 844 with the Active_Renderer Simple, on both the Baseline_GPU and the High_Power_GPU.
9. IF a Perf_Test result exceeds a limit of this requirement, THEN THE implementer SHALL reduce the Particle count or simplify the scene, and SHALL record the measured values and the change in `docs/progress-log.md`.
10. THE App SHALL not add a layout-affecting animation (width, height, top, left, margin, padding) anywhere in the screens of this spec.
11. WHILE the Reduced_Motion_Preference is set, THE App SHALL run no continuous scene animation loop, and THE Render_Scheduler SHALL render House_3D only on a state change, a resize or a WebGL context change.
12. THE project SHALL add the npm script `test:perf` to `package.json`, which runs the Perf_Test with `playwright.perf.config.ts`, and SHALL document it with the other npm scripts in `README.md` and in `.kiro/steering/tech.md` as a task.
13. THE `playwright.perf.config.ts` SHALL set `workers` to 1, `retries` to 2 and `headless` to false, SHALL launch Chromium with a real GPU (hardware acceleration on and the GPU blocklist ignored), and the Perf_Test file SHALL live where `playwright.config.ts` does not pick it up, so that `npm run test:e2e` never runs the Perf_Test.
14. WHEN the final gate of Requirement 58.10 runs, THE implementer SHALL run `npm run test:perf` on Lane A, with no other Lane's test suite running on the machine, and SHALL record the measured values (95th percentile frame interval for each Threat, viewport, renderer, throttling rate and GPU, the peak animated-element count, the peak draw calls and triangles of House_3D, the Quality_Level at the end of each case, and both Renderer_Strings of each GPU run) in `docs/progress-log.md`.
15. IF the Perf_Test still fails after the reductions of criterion 9, THEN THE implementer SHALL record the failure in `docs/blockers.md` and continue, and the failure SHALL not block delivery.
16. THE Perf_Test SHALL run every case of criterion 8 twice: once on the Baseline_GPU, selected by launching Chromium with `--force-low-power-gpu` or, where that flag does not select it, by the Windows graphics "Power saving" preference for the Chromium executable, and once on the High_Power_GPU, selected by `--force-high-performance-gpu` or the Windows "High performance" preference, with the GPU of a run chosen by the environment variable `PERF_GPU` (`low-power` or `high-performance`).
17. IF the Renderer_String of a Baseline_GPU run names neither the AMD Radeon 780M nor the generic driver name `AMD Radeon(TM) Graphics` that the driver may report for it, or the Renderer_String of a High_Power_GPU run does not name the NVIDIA GPU, THEN THE Perf_Test SHALL fail that run with a message that names the expected GPU and the Renderer_String it read.
18. THE frame-time limits of criteria 6 and 7 SHALL gate only the Baseline_GPU result, and THE High_Power_GPU result SHALL be recorded in `docs/progress-log.md` and SHALL be no gate.
19. IF the Baseline_GPU result exceeds a limit of criterion 6 or 7, THEN THE implementer SHALL simplify House_3D in this order, re-running the Perf_Test after each step and stopping at the first step that meets the limits: (1) lower the weather instance counts toward half of the Particle_Budget_3D, (2) merge static geometry and instance repeated Props to cut draw calls, (3) lower the segment counts of cylinders, spheres and capsules to cut triangles, (4) lower the shadow map of the Quality_Level `high` from 2048 to 1024, (5) lower the number of warm point lights, and SHALL record each step and its measured values in `docs/progress-log.md`.
20. THE project SHALL treat ordinary laptops and MacBooks with integrated graphics as the target hardware of the frame-time limits, which the Baseline_GPU stands for.

### Requirement 16: Reduced motion and flash safety

**User Story:** As a player who is sensitive to motion or flashing, I want the whole game to stay calm when I ask for it, so that I can play safely.

#### Acceptance Criteria

1. WHILE the Reduced_Motion_Preference is set, THE App SHALL show no Screen_Shake, no weather Particle, no Parallax_Layer movement, no Camera_Pan, no View_Drag, no sway, no Card_Flip, no Stamp_Thunk, no Wax_Drip, no Walk_In, no Star_Pop, no bob, no flicker, no Lightning_Flash and no countdown, on every screen of this spec and for both renderers, and THE House_View SHALL stay shown with a still camera and instant cuts between rooms.
2. WHILE the Reduced_Motion_Preference is set, THE App SHALL show every state change at once.
3. THE App SHALL contain no flash or lightning effect of more than 3 flashes in any one second, in any Threat, in any screen of this spec.
4. WHEN a reduced-motion end-to-end test runs, THE test SHALL verify that the computed `animation-name` is `none` and the computed `transition-duration` is 0 seconds for every animated element of this spec.
5. WHEN the user changes the Reduced_Motion_Preference while the App is open, THE App SHALL stop all animation within 1 second without a reload.
6. THE App SHALL keep every still picture that replaces a motion effect free of loss of meaning, so that no information is carried only by motion.

### Requirement 17: Plausible wrong options

**User Story:** As a player, I want the wrong answers to be believable mistakes, so that picking the right one takes real thought and teaches me something.

#### Acceptance Criteria

1. THE Decision_Catalog SHALL keep its structure: every Decision_Question keeps its `id`, `threat`, `promptKey`, three options with the ids `a`, `b` and `c`, `correctOptionId`, `explanationKey`, `room` and `sourceUrls`, and the I18n_Catalog keys of the options stay the same.
2. THE App SHALL rewrite the text of every wrong option of every Decision_Question as a Mistake_Option: a plausible, common mistake, and where the Guidance_Doc names a mistake for that topic, THE Mistake_Option SHALL be that mistake.
3. THE Mistake_Options SHALL include, where the Guidance_Doc names them, standing in a doorway, running outside, sheltering under a bridge, relying on a fan as the main cooling device, climbing into a closed attic, heating with the gas oven or stovetop, using a generator in the garage, and leaving a pet or a person in a closed car on a warm day (Extreme heat: "Never leave people or pets in a closed car on a warm day").
4. WHERE the Guidance_Doc names no mistake for a topic, THE Mistake_Option SHALL be a believable everyday choice.
5. THE Decision_Catalog SHALL contain no joke option, so that no wrong option mentions a ghost, a zombie, a sock, tickling, dancing, singing, wishing or any other silly action, and a deny-list in the test of Requirement 29 SHALL check this.
6. THE Decision_Catalog SHALL keep story-style cartoon-spooky wording only in the prompts, never in the options, so that the options read as real choices and stay safe for readers aged 8 and older.
7. THE Decision_Catalog SHALL contain no number, quantity or procedure in a wrong option that does not appear in the Guidance_Doc.
8. FOR every Decision_Question that concerns medication, a medical device or heat stroke, THE wrong options SHALL contain no dosage, no treatment claim and no medical advice, and SHALL stay neutral everyday actions.
9. THE reveal of a Decision_Card SHALL identify a mistake only through the existing explanation text, and THE App SHALL add no new safety text.
10. THE App SHALL leave every correct option id, every explanation and every source URL unchanged, and SHALL leave every correct option text unchanged except the Shortened_Correct_Options of Requirement 18, as Requirement 20 pins.
11. THE wrong options SHALL not present an unsafe action as advice, so that each wrong option is worded as an action a person might take and not as a recommendation.
12. THE rewritten wrong options SHALL keep each Decision_Question's room, threat and slot data unchanged.
13. WHERE a wrong option for the closed-car heat question leaves a window cracked, THE Decision_Catalog SHALL treat that option as an everyday choice that the Guidance_Doc does not name, and the test of Requirement 29.6 SHALL not count it as a guidance-named mistake.

### Requirement 18: Balanced option lengths and seeded shuffle

**User Story:** As a player, I want the three answers to look alike in length and order, so that I cannot spot the right one by its shape.

#### Acceptance Criteria

1. FOR every Decision_Question, THE Length_Ratio of its three final option texts SHALL be 1.2 or less.
2. FOR the whole Decision_Catalog, THE number of Decision_Questions in which the final correct option text is the strictly longest option SHALL be at most one half of the number of Decision_Questions.
3. FOR the whole Decision_Catalog, THE number of Decision_Questions in which the final correct option text is the strictly shortest option SHALL be at most one half of the number of Decision_Questions.
4. THE App SHALL show the three options in an order chosen by the Seed and the Decision_Question id, and SHALL give the same order for the same Seed and the same Decision_Question.
5. THE shuffled order SHALL be a permutation of the three options, with no option lost and no option repeated.
6. FOR each Decision_Question, THE correct option SHALL appear in each of the three positions across a set of 300 different Seeds.
7. THE App SHALL keep the keys 1, 2 and 3 choosing the option at that displayed position.
8. THE shuffle SHALL leave the final text of the correct option unchanged.
9. THE loader of the Decision_Catalog SHALL reject a Decision_Catalog in which a Decision_Question has a Length_Ratio above 1.2, and SHALL fail with an error that names the Decision_Catalog and the Decision_Question.
10. THE length measure SHALL be the number of characters of the final English option text in the I18n_Catalog, counting every character including spaces.
11. THE Decision_Catalog MAY shorten a correct option into a Shortened_Correct_Option only WHERE the full correct option names the mistake of a wrong option of the same Decision_Question, or WHERE the full correct option cannot meet the Length_Ratio of criterion 1 with the wrong options.
12. A Shortened_Correct_Option SHALL be a word-for-word excerpt of the Guidance_Doc sentence that the full option came from: contiguous words, in the same order, with no added, changed or reordered word.
13. WHEN a Shortened_Correct_Option is cut, THE Decision_Catalog MAY adjust only the case of the first letter and MAY remove punctuation at the cut, and SHALL make no other change.
14. THE Shortened_Correct_Option SHALL leave the `correctOptionId`, the explanation text and the `sourceUrls` of its Decision_Question unchanged, so that the reveal still shows the full guidance.
15. THE final correct option text SHALL not contain the whole text of any wrong option of the same Decision_Question, and SHALL not contain a negation phrase ("not a", "not an", "not the", "do not rely on", "never") that quotes the words of a wrong option.
16. THE final text of no wrong option SHALL contain the whole text of the correct option, and no wrong option SHALL repeat the distinctive words of the correct option so that the correct option can be found by overlap alone.
17. THE project SHALL list every Shortened_Correct_Option in `docs/progress-log.md` with the Decision_Question id, the old text, the new text and the Guidance_Doc sentence.
18. THE project SHALL list each Shortened_Correct_Option with its old and new literal text in a pinned fixture file under `tests/` that the pinning tests of Requirement 20 read.

### Requirement 19: Winter-storm heating question

**User Story:** As a player, I want the winter heating question to ask something its answer really answers, so that the right option makes sense.

#### Acceptance Criteria

1. THE Decision_Question `winter-storm-heating` SHALL ask where generators and grills belong when the house is cold and the power is out, so that its correct option "Use generators and grills only outdoors and away from windows" answers the question as asked.
2. THE correct option id, the explanation and the source URLs of `winter-storm-heating` SHALL stay unchanged, and THE correct option text SHALL stay unchanged unless Requirement 18 shortens it.
3. THE wrong options of `winter-storm-heating` SHALL be Mistake_Options drawn from the Guidance_Doc (Winter weather and Power outages): in the garage, and near a window or a door.
4. THE new prompt of `winter-storm-heating` SHALL be cartoon-spooky, SHALL fit the Length_Ratio rule of Requirement 18 for its options, and SHALL add no safety statement that is not in the Guidance_Doc.
5. THE question SHALL trace to the Guidance_Doc "Winter weather" and "Power outages" sections, and SHALL keep both source URLs.
6. IF the design chooses the alternative form that asks which way to heat the house is NOT safe, THEN THE correct option SHALL be the gas stovetop or oven, THE explanation SHALL stay unchanged, and every wrong option SHALL be a statement that the Guidance_Doc supports, so that exactly one option is the unsafe one.

### Requirement 20: Pinned content

**User Story:** As a maintainer, I want tests that lock the engine numbers and all safety text, so that this visual overhaul cannot change them by accident.

#### Acceptance Criteria

1. THE test suite SHALL include a unit test that pins `src/data/events.json` by a recorded SHA-256 hash of its contents, so that any change fails the test.
2. THE test suite SHALL include a unit test that pins `src/data/threats.json` the same way.
3. THE test suite SHALL include a unit test that pins the damage values, the applicability and the threat modifiers of the Scenario_Brief by literal expected values, and the three balance targets (hour 14 for the unprepared hurricane family, Dawn with every fix, day 2 to 3 for the partly prepared family).
4. THE test suite SHALL include a unit test that pins, for every Decision_Question, the `correctOptionId`, the explanation text, the `sourceUrls`, the `threat`, the `room` and the Decision_Schedule, by literal expected values, and that pins the correct option text as criteria 9 and 10 state.
5. THE test suite SHALL pin the prompt of every Decision_Question except `winter-storm-heating`, whose prompt Requirement 19 allows to change.
6. THE pinning tests SHALL allow only the wrong option texts, the Shortened_Correct_Options and the `winter-storm-heating` prompt to differ from the recorded values.
7. THE pinning tests SHALL fail with a message that names the pinned item that changed.
8. THE Showtime_Spec SHALL change no code in `src/sim/engine.ts` or in the scoring modules, and a test SHALL verify that the engine output for a fixed set of Household, Inventory, Plan, Threat, Seed and Decision_Answers is equal to a recorded result.
9. THE correct option text of every Decision_Question that is not shortened SHALL stay pinned to its literal current value.
10. THE correct option text of every Shortened_Correct_Option SHALL be pinned to its new literal text, and the pinned fixture of Requirement 18.18 SHALL also hold its old text, so that the test fails if the new text, the old text or the set of shortened questions changes.
11. THE test suite SHALL include a unit test that pins `src/data/items.json` by a recorded SHA-256 hash of its contents, so that no item label key, source URL, group or kind changes, and that the Supplies_Hunt reads item labels and source links only from that file.
12. THE test suite SHALL include a unit test that pins the Meeting_Item list and the Physical_Item list by literal expected ids (10 and 23).

### Requirement 21: Beam Finder for reduced motion

**User Story:** As a player who uses reduced motion, I want to earn the Beam Finder badge too, so that the badge does not depend on moving a beam.

#### Acceptance Criteria

1. WHILE the Reduced_Motion_Preference is set, WHEN the Flashlight_Moment is presented with enough flashlights, THE App SHALL show the still version with the kit lit and named in text, as game-feel Requirement 9.8 requires, and with a Still_Kit_Choice.
2. THE Still_Kit_Choice SHALL be a button with the accessible name "Pick up the kit: {spot}", where {spot} is the name of the kit's place, reachable and operable by keyboard alone.
3. WHEN the user activates the Still_Kit_Choice, THE App SHALL end the Flashlight_Moment, announce the result in the polite live region, and record a found-kit result for the Beam_Finder Badge.
4. WHEN the user activates the skip control or the Next control of the still version, THE App SHALL end the Flashlight_Moment without a found-kit result.
5. THE still version SHALL show no timer, no beam movement and no animation.
6. THE Still_Kit_Choice SHALL change no Inventory, Plan, Survival_Meter or Hours_Survived value, and the "Lights out" result SHALL be the same with or without it, as game-feel Requirement 9.9 requires.
7. THE App SHALL award the Beam_Finder Badge WHEN a Flashlight_Moment ends with the kit found, whether by the beam or by the Still_Kit_Choice.
8. THE App SHALL keep the Beam_Finder Badge description in the Badge_Shelf true for both ways, and SHALL change its text in the I18n_Catalog only where it names the beam alone.

### Requirement 22: Accessibility, i18n and tokens

**User Story:** As a player with accessibility needs, I want every new screen and effect to work with a keyboard, a screen reader and AA contrast, so that the whole family can play.

#### Acceptance Criteria

1. THE App SHALL make every control of this spec operable by keyboard alone, with no keyboard trap and a visible focus indicator at 3:1 contrast against adjacent colors.
2. THE App SHALL show every text that sits over a scene on a solid or near-solid panel that meets 4.5:1 contrast for normal text and 3:1 for large text, and SHALL add every new text and background pair to the Design_Token contrast unit test.
3. THE App SHALL show the boundaries of controls and icons at 3:1 contrast.
4. THE App SHALL convey every status of this spec by text or an icon in addition to color.
5. THE App SHALL hide every decorative element (the House_View including the 3D_Canvas, rooms, Props, Item_Props, Missing_Outlines, weather, lighting, parallax layers, the logo picture, Wick, avatars) with `aria-hidden="true"`, and SHALL give every informative element a text alternative or visible text.
6. THE App SHALL put every new user-facing string in `src/i18n/en.json`, including every Wick line, weather status text, room name, Finale text, Title_Screen text and accessible name, and SHALL keep the keys stable.
7. THE App SHALL take every color, size, spacing, radius, shadow, duration and z-index of this spec from the Design_Tokens in `src/ui/styles/tokens.css`, with no hard-coded value outside the token definitions, and with the House_3D exemptions of Requirement 53.4.
8. WHEN an automated WCAG 2.1 AA scan with `@axe-core/playwright` runs with the Active_Renderer Simple on the Title_Screen, the Character_Creator (with a Creator_Card open and closed), the Supplies_Hunt (mode choice, a Search_Spot card in Real_House_Mode with a counted and a yes/no item, Wicks_House_Mode while playing and at its Hunt_Result, the Family_Meeting and the Shopping_List), the Quick_List, each Night_Stage card state (Event_Card, Decision_Card before and after the answer, Flashlight_Moment, Go_Bag_Game and its report) in each Threat weather, the Finale (Dawn_Finale and Zombie_Finale) and the Result screen, THE App SHALL produce zero violations.
9. THE App SHALL announce each key moment of this spec in the polite live region as one message: the Title_Screen, a Household change, each card with its Wick line, the Finale result, and a Still_Kit_Choice result, and SHALL announce no countdown tick, weather change or camera pan.
10. THE App SHALL keep the Unofficial_Notice and the "follow local officials" statement visible where the main spec requires them.
11. THE App SHALL keep body text at 16 CSS pixels or more at 390 CSS pixels wide and SHALL keep the document scroll width no greater than the viewport width at every viewport width from 320 to 1920 CSS pixels on every screen of this spec.
12. THE printed plan and the printed Field_Manual SHALL stay black on white, with no scene art, no 3D_Canvas, no avatar, no Wick, no Weather_Effect and no Finale, as the Art_Direction_File requires.

### Requirement 23: Originality, assets and dependencies

**User Story:** As a maintainer and a contest entrant, I want everything drawn originally and credited, so that the entry follows the contest rules.

#### Acceptance Criteria

1. THE App SHALL draw every new picture, including the House_View, the characters and the Item_Props, as original inline SVG, CSS, canvas and three.js geometry built in code from boxes, cylinders, spheres and capsules, with no downloaded 3D model, no texture image, no stock art and no look-alike of any character, logo, scene, name or sound of an existing game or film.
2. WHERE the App uses an external asset (a font, an image or a sound), THE asset SHALL be licensed under OFL, CC0 or CC-BY, SHALL be shipped from the App's own origin, SHALL be listed in the Asset_Record with name, author, license and source URL, and SHALL be credited in `README.md`.
3. THE App SHALL contain no logo or seal of FEMA, CDC, NWS, the Red Cross or any other organization, in any scene, Prop, avatar or the Share_Card.
4. THE App SHALL keep the tone funny and spooky, safe for readers aged 8 and older, with no gore, no blood and no graphic injury.
5. THE App SHALL add no runtime dependency other than three.js on the 3D_Track (Requirement 54), and no devDependency other than those the Tech steering allows and `@types/three` on the 3D_Track.
6. IF CSS animation, the Web Animations API and the canvas API are not enough for an effect, THEN THE project MAY add the MIT-licensed library "motion", and SHALL record its name, version, license and the reason in `docs/progress-log.md` and credit it in `README.md` with its license.
7. THE App SHALL make no network request for any feature of this spec other than own-origin requests for static assets and the existing FEMA and NWS requests of the main spec, and SHALL send no user data anywhere else.
8. WHEN the Service_Worker exists (main spec, Phase 2), THE Service_Worker SHALL precache every static asset of this spec, including the Three_Chunk, and THE Showtime_Spec SHALL add no Service_Worker and no dependency for one.
9. THE project SHALL keep all new files within the structure of `.kiro/steering/structure.md`.
10. THE project SHALL list every new static asset of this spec in the Asset_Record and in `README.md`, and SHALL place it under `public/`, so that the later precache can find it with one glob of `public/`.

### Requirement 24: Art-direction addendum

**User Story:** As a maintainer, I want the art direction to record the new weather, lighting and camera rules, so that later work follows the same conventions and the old rules do not contradict this spec.

#### Acceptance Criteria

1. WHEN the owner has made the Checkpoint decision, THE project SHALL add a short Art_Addendum to the Art_Direction_File that describes the conventions of this spec for the chosen track: weather, lighting, camera and parallax, the Title_Screen and Finale composition, and the performance budget of Requirement 15 (and on the 3D_Track of Requirement 47).
2. THE Art_Addendum SHALL replace the rule "No screen shake" with the rule that Screen_Shake is allowed only at earthquake Events, as Requirement 12 states.
3. THE Art_Addendum SHALL state that the Particle_Budget applies, that only `transform` and `opacity` are animated in the DOM and SVG (and on House_3D only object transforms, material opacity, light intensity and light and sky colors), and that ambient loops (weather Particles, fog drift, idle bob, flicker) are allowed while the Reduced_Motion_Preference is not set, while every reaction stays at 600 milliseconds or less and does not loop.
4. THE Art_Addendum SHALL state that the warm color family may also appear in the sunrise palette and the wildfire sky, as decorative scene colors that never carry status, and SHALL state where those colors are defined in the Design_Tokens.
5. THE Art_Addendum SHALL state that Light_Pools mark things that help the player, and that the Vignette and the weather never sit over text.
6. THE Art_Addendum SHALL state the order of the scene layers from back to front. On the 3D_Track: the sky backdrop, the far houses, House_3D (with Props, Item_Props, Family_Avatars and Wick sorted by the depth buffer), the weather, the scene fog, all inside the 3D_Canvas; then the DOM Vignette; then the Card_Panel, the text and the controls above all scene art. On the Simple_Stage and the Isometric_Track: sky, sunrise layer, far houses, the House_View (on the Isometric_Track its House_Layers in Depth_Order, with Props, Item_Props and Family_Avatars), weather, lighting, foreground fog, and then the Card_Panel and controls above all scene art.
7. THE Art_Addendum SHALL state the camera rule: one Camera_Pan of 600 milliseconds or less per room change, with parallax factors in the order of Requirement 3.4.
8. THE Art_Addendum SHALL state the Review_Pass viewports of Requirement 25.
9. WHEN the Art_Addendum is written, THE Art_Direction_File SHALL contain no sentence that contradicts this spec.
10. WHERE the owner chose the 3D_Track, THE Art_Addendum SHALL state the 3D rules: the cozy low-poly diorama with the front wall removed, the primitives-only construction (boxes, cylinders, spheres, capsules) with flat shading and Design_Token colors, no downloaded models and no textures, the fixed three-quarter camera and the Drag_Limits, the lighting of Requirement 44, the budgets of Requirement 47, the Simple_Stage fallback and the Graphics_Setting; and WHERE the owner chose the Isometric_Track, THE Art_Addendum SHALL state the isometric rules: the 2:1 dimetric view, the layered inline SVG, the back-to-front Depth_Order, the thick walls, tiled floors, soft drop shadows and darker corners, the element budget of Requirement 31, and that no WebGL or canvas 3D is used.
11. THE Art_Addendum SHALL state the character rules: on the 3D_Track chibi Family_Avatars and Wick built from rounded primitives and seen in three-quarter view from the fixed camera, the same models on the turntable stage of the 3D Creator_Preview, and 2D SVG avatars on the Simple_Stage, the Creator_Preview WHILE the Active_Renderer is Simple, and the Share_Card for both renderers; on the Isometric_Track three-quarter SVG Family_Avatars and Wick; and for both tracks the option lists of the Survivor_Look and the Pet_Look, the rounded shape language, the equal detail and dignity of every skin tone and mobility aid, and the harmless zombified variant that keeps skin tone and mobility aid. THE Art_Addendum SHALL reword the Art_Direction_File sentences that say Wick and the Family_Avatars are drawn only as inline SVG, so that they also allow the House_3D models.
12. THE Art_Addendum SHALL state that Item_Props are warm only where they mark things that help the player, that a Missing_Outline is a dashed outline with a text equivalent, and that the Supplies_Hunt follows the same palette, shape and motion rules as the Night_Stage.

### Requirement 25: Visual review process

**User Story:** As a maintainer, I want every UI task checked against the art direction with screenshots, so that the finished look matches what was designed.

#### Acceptance Criteria

1. WHEN a task changes the UI, THE implementer SHALL take Playwright screenshots of every changed screen state at 1280 by 800 and at 390 by 844, and SHALL compare them with the Art_Direction_File.
2. WHEN a task changes the Night_Stage layout or any card, THE implementer SHALL also take screenshots at 1440 by 900.
3. THE implementer SHALL store the screenshots in `.playwright-mcp/`, which stays out of version control.
4. IF a screenshot differs from the Art_Direction_File or shows a layout, contrast, clipping or overflow problem, THEN THE implementer SHALL make a refinement pass and take new screenshots, up to two refinement passes per task.
5. WHEN two refinement passes were made and a difference remains, THE implementer SHALL record the difference in `docs/blockers.md` and continue.
6. THE implementer SHALL record each task's Review_Pass count and result in `docs/progress-log.md`.
7. THE Review_Pass of a task that changes cards SHALL check that no card shows Inner_Scroll and that the whole card is inside the viewport.
8. THE Review_Pass of a task that changes weather SHALL check each Threat the task touches.
9. THE Review_Pass of a task that changes a screen of Requirements 31 to 50 SHALL cover every state of that screen, for each renderer the task touches as Requirement 52 assigns: the House_View with each of the eight rooms in focus, the Title_Screen, the Character_Creator (a Survivor of each Survivor_Type, a Pet of each Pet type, a Creator_Card open and closed, and a Survivor with a wheelchair), the Supplies_Hunt mode choice, a Search_Spot card in Real_House_Mode (counted item, yes/no item, Found, Don't have and Not sure), Wicks_House_Mode (playing, with and without Hunt_Clock, and Hunt_Result), the Family_Meeting, the Shopping_List (screen and print emulation), the Quick_List, and the Night_Stage with Item_Props and Missing_Outlines.
10. THE Review_Pass of a task that changes the Supplies_Hunt or the Character_Creator SHALL include screenshots at 1280 by 800, 1440 by 900 and 390 by 844, and SHALL check that controls are at least 44 by 44 CSS pixels at 390 by 844.

### Requirement 26: Changes to earlier specs and tests

**User Story:** As a maintainer, I want every change to an earlier criterion or test listed, so that nothing changes silently.

#### Acceptance Criteria

1. THE project SHALL change the earlier spec criteria listed in criteria 2 to 8 by rewording them in place, SHALL add no new criterion that shifts a number, and SHALL record each change in `docs/progress-log.md`.
2. THE project SHALL reword game-feel Requirement 17 criterion 6 and the Art_Direction_File rule "No screen shake", so that both allow the Screen_Shake of Requirement 12 and keep the limit of 3 flashes per second.
3. THE project SHALL reword game-feel Requirement 1 criterion 5 and Requirement 2 criteria 1 and 8, so that the Timeline_Track of Requirement 10 replaces the row of pills and keeps list items only for presented cards.
4. THE project SHALL reword game-feel Requirement 1 criterion 10, so that the Camera_Pan of Requirement 3 replaces the slide, with the same limit of 600 milliseconds.
5. THE project SHALL reword game-feel Requirement 9 criterion 5 and Requirement 12 criterion 5, so that the Beam_Finder Badge can also be earned by the Still_Kit_Choice of Requirement 21.
6. THE project SHALL reword the main spec criteria that name the first screen, so that the Title_Screen is the first screen and the Character_Creator replaces the household form.
7. THE project SHALL reword game-feel Requirement 6 criterion 8 and Requirement 7 criterion 3, so that wrong options are Mistake_Options of balanced length.
8. THE project SHALL reword the criteria that place the result below the Night, so that the Finale of Requirement 9 comes first and the Autopsy follows it.
9. THE project SHALL adapt `tests/e2e/flows.spec.ts` where it reads the "Survived" verdict text: the verdicts of cards are PASS, FAIL or Zombified, and a card that fails with the Survival_Meter above 0 reads FAIL.
10. THE project SHALL adapt each test that reads the `outcome` test id or the `card-verdict` test id, so that it reads the single Verdict_Stamp of Requirement 4, and SHALL keep the class `card`, the heading of level 3 and the attributes `data-event` and `data-outcome`.
11. THE project SHALL adapt every test whose first step assumes that the household form is shown on load, by one shared change in the test helpers (a helper that leaves the Title_Screen, or an init script that marks it as seen), and SHALL not change the individual specs for this reason.
12. THE project SHALL keep `tests/e2e/avatars.spec.ts` passing, whose label check is case-insensitive, and SHALL add a case-sensitive check of the capitalized labels.
13. THE project SHALL adapt `tests/e2e/night-stage.spec.ts`, `tests/e2e/decision-card.spec.ts` and any other test that depends on the stage tile grid, the stage `--stage-col` and `--stage-row` variables, the inner scroll of the card, or the old Timeline pill classes, so that it reads the Scene_Mirror (for the House_View, the Props and the focused room), the `data-room` attribute and the Timeline_Track list items, and so that it passes with either renderer.
14. THE project SHALL adapt each test that reads the result headline immediately after the night, so that it waits for the Finale and then reads `#result-headline`, with the same text.
15. THE project SHALL change no test that reads decision option text by content, because the existing tests choose options by `data-option` and by the correct option text from the I18n_Catalog, and SHALL run all of them unchanged.
16. THE project SHALL keep every other existing unit, property and end-to-end test unchanged and passing, and SHALL list in `docs/progress-log.md` each test it adapted and why.
17. THE project SHALL keep the playtest behaviors that game-feel Requirement 20.8 lists working and covered by `tests/e2e/playtest.spec.ts`.
18. THE project SHALL keep the tests that choose the correct option by its I18n_Catalog text unchanged, because they read the final text, which includes any Shortened_Correct_Option.
19. THE project SHALL add the script `test:perf` and `playwright.perf.config.ts`, SHALL keep `npm run test:e2e` free of the Perf_Test, and SHALL record both in `docs/progress-log.md`.
20. THE project SHALL reword the main spec criteria that describe the Supplies screen as the first way to record supplies, so that the Supplies_Hunt is the main way and the Supplies screen is the Quick_List with the same controls, ids and validation, and SHALL reword the criteria that describe the household form as the Character_Creator.
21. THE project SHALL reword every earlier criterion that describes the flat cross-section, the stage tile grid or the slide between rooms, so that it describes the House_View, the Simple_Stage fallback and the Camera_Pan of Requirements 3 and 42 (or Requirement 31 on the Isometric_Track), and SHALL reword the criteria of earlier specs that describe Family_Avatars or Wick so that they allow the 3D models of Requirement 43 and the three-quarter view of Requirement 32.
22. THE project SHALL adapt the unit and end-to-end tests that read the saved state version or build literal Survivors and Pets, so that they use STATE_VERSION 2 and a shared test builder that adds a Default_Look, and SHALL add a version 1 fixture that the migration of Requirement 34 reads.
23. THE project SHALL keep the shared helpers `addSurvivor`, `addPet` and `chooseThreat` in `tests/e2e/helpers.ts` working with the same signatures on the Character_Creator, SHALL add the helper `skipTitle` (an init script that marks the Title_Screen as seen) and SHALL add the helpers `openQuickList`, `openCreatorCard`, `startHunt`, `openSpot`, `answerItem` and `finishHunt`, so that no existing spec changes for these reasons.
24. THE project SHALL adapt each test that reads the "Next" button of the household screen, so that it follows the new next step, the Supplies_Hunt, and each test that expects the Quick_List to be locked while no Threat is chosen, so that it expects the Quick_List to be locked only while the Household has no Survivor, as Requirement 40 states.
25. THE project SHALL keep the existing Supplies-screen end-to-end tests unchanged, because they reach the Quick_List through `#nav-supplies`, and SHALL record this in `docs/progress-log.md`.
26. THE project SHALL adapt each test that compares the pixels or the layout of the Share_Card or of an avatar, so that it expects the saved look and the 2D SVG avatar drawing that the Share_Card and the Simple_Stage use.
27. THE project SHALL add `docs/progress-log.md` entries for every reworded criterion and adapted test of criteria 20 to 26, and SHALL list the new test files.

### Requirement 27: Placement of pure logic

**User Story:** As a maintainer, I want the new rules to live in pure, tested modules, so that the architecture rules still hold and the rules are testable without a browser.

#### Acceptance Criteria

1. THE project SHALL place the pure functions of this spec in `src/sim` or `src/model`, with no DOM access and no network calls: the Timeline_Track position of an hour, the verdict of an Event outcome, the capitalized label, the Weather_Plan, the Water_Level, the Dawn_Mix, the lit-window state, the Particle count limits, the Screen_Shake rule and the Length_Ratio, and in addition (on the Isometric_Track only) the Iso_Projection and its inverse and the Depth_Order, (on the 3D_Track only) the pure functions of Requirement 55.1, and for both tracks the Default_Look and Look_Roll and the look validation and migration, the Search_Spot_Map lookups, the Hunt_Answer reducer, the hunt progress, the Shopping_List, the Wicks_House_Layout, the Practice_Inventory reducer and the stage item props.
2. THE project SHALL place the canvas, SVG, DOM, animation and layout code in `src/ui`, and SHALL import `three` only from modules under `src/ui/three/`, which only the Three_Chunk loads.
3. THE project SHALL keep the dependency direction of `.kiro/steering/structure.md`: `ui` may import from the others, `sim` may import `model` and `data`, and `model` imports nothing from `ui`, `sim` or `services`.
4. THE pure functions SHALL be deterministic: for the same inputs and the same Seed, they SHALL return the same result.
5. THE Decision_Catalog loader SHALL stay in `src/data/loaders` and SHALL contain no DOM access and no network calls.
6. THE project SHALL keep the existing layers unit test (`tests/unit/layers.test.ts`) passing with the new modules.
7. THE project SHALL place the Look types and functions in `src/model`, the Search_Spot_Map file and its loader in `src/data` and `src/data/loaders`, and the Hunt_Answer reducer, the hunt progress, the Shopping_List, the Wicks_House_Layout, the stage item props, the Scene_State and the 3D support functions of Requirement 55.1 (on the 3D_Track), and the Iso_Projection and the Depth_Order (on the Isometric_Track) in `src/sim`.
8. THE hunt modules SHALL decide which items apply by calling `itemApplies` of `src/model/applicability.ts` and SHALL not copy those rules.
9. THE state validator and the migration of Requirement 34 SHALL stay in `src/services/app-state.ts` and SHALL have no DOM access.

### Requirement 28: Delivery order

**User Story:** As a maintainer, I want the biggest visible wins built first, so that the game looks much better even if time runs out.

#### Acceptance Criteria

1. THE tasks of this spec SHALL deliver six Delivery_Groups, Group 1a first and the rest in the Lanes of Requirement 58, in this order within each Lane: Lane A the E2E_PORT of Requirement 57, the Checkpoint_Fixes, Group 2 and Group 6; Lane B Group 1b, Group 3 and the Finale of Group 5; Lane C the pure modules of Group 4 and the Timeline_Track of Group 5, then the Supplies_Hunt screens of Group 4. The groups hold this content. Group 1a: the pinning tests of Requirement 20, then the 3D_Proof with its Draft_Deploy and the stop of Requirement 51. Group 1b, after the Checkpoint decision: the Art_Addendum of Requirement 24 for the chosen track (which also covers the house view and the character art), and the decision fixes of Requirements 17, 18, 19 and 21 (wrong options, length balance and seeded shuffle, the winter question, giveaway trimming, Beam Finder). Group 2: on the 3D_Track first the Checkpoint_Fixes (Requirements 42.12 to 42.16, 13.14 and 13.15, 44.14 to 44.20, 56, the Particle_Budget_3D, Requirements 15.16 to 15.20 and the `webkit-3d` project of Requirement 55.3), then Requirements 32, 42, 43, 45, 46, 47, 48, 49, 50, 53 and 54 (House_3D, chibi characters, camera, on-demand rendering, 3D budget, Graphics_Setting and Simple_Stage fallback, Context_Loss, Scene_Mirror, 3D accessibility, the dependency), or on the Isometric_Track Requirements 31 and 32 (the Isometric_House and three-quarter characters), each with Requirements 1 to 6 (card layout, recognizable rooms and camera, one verdict, capitalized labels, one Wick line per card). Group 3: Requirements 7, 8, 33 and 34 (Title_Screen, Character_Creator, saved looks and migration). Group 4: Requirements 35 to 41 (Search_Spot_Map, Supplies_Hunt in both modes, Family_Meeting, Shopping_List, Quick_List, flow, and found items in the night). Group 5: Requirements 9 and 10 (Finale and Timeline_Track). Group 6: Requirements 11 to 16, and on the 3D_Track Requirement 44 (weather, lighting, earthquake shake, motion polish, performance, reduced motion).
2. THE tasks SHALL start with the pinning tests of Requirement 20, so that the guarded content is locked before any change, followed by the 3D_Proof of Requirement 51, and SHALL write the Art_Addendum of Requirement 24 as the first task of Group 1b.
3. WHEN a Delivery_Group of Lane A is complete, Lane A SHALL merge `lane-b` and `lane-c` into `main`, resolve the conflicts, build and pass `npm run build`, `npm test` and `npm run test:e2e` on `main` with 0 failed and 0 skipped tests, THEN SHALL redeploy to the Live_Site with `netlify deploy --prod --build`, and THEN SHALL write a progress-log entry for the merge, so that the Live_Site always shows every merged and finished Delivery_Group.
4. THE tasks SHALL include the Review_Pass of Requirement 25 as an explicit step of every UI task.
5. THE tasks SHALL list the tests adapted by the task, as Requirement 26 requires, and SHALL record them in `docs/progress-log.md`.
6. THE tasks SHALL deliver the script `test:perf` and a first Perf_Test of the House_View on the Night_Stage (headed, real GPU, with the Active_Renderer 3D, on the Baseline_GPU and the High_Power_GPU) in Delivery_Group 2 on Lane A, and SHALL deliver the Particle_Budget_3D and the weather Perf_Test cases of Requirement 15 together with the first weather task of Delivery_Group 6, before more weather is added.
7. WHEN a redeploy of criterion 3 finishes, Lane A SHALL record the date, the deploy URL and what shipped in `docs/progress-log.md`, and SHALL verify that the Live_Site URL answers with HTTP 200.
8. WHEN the final gate of Requirement 58.10 runs, Lane A SHALL run `npm run test:perf` and record its values, as Requirement 15.14 states, and a Perf_Test failure that Requirement 15.15 covers SHALL not block the redeploy.
9. THE Perf_Test SHALL not be part of the 0-failed gate of criterion 3.
10. THE tasks of Requirements 35 to 41 SHALL keep the existing Household and Supplies flows working at each step, so that every task ends with the existing end-to-end tests passing.
11. THE criteria of Requirements 33 and 40 that name the Supplies_Hunt as the next step SHALL take effect in Delivery_Group 4, and until then THE Character_Creator SHALL keep the old next step, the Threat_Screen.
12. WHEN a redeploy of criterion 3 ends, THE Live_Site SHALL contain every Delivery_Group merged into `main` so far, and a Lane SHALL not start its next Delivery_Group while the build, `npm test` or its own end-to-end suite of its previous group fails.
13. THE Netlify deploys of this spec after Group 1a SHALL be made only by Lane A from `main`, and Lanes B and C SHALL make no Netlify deploy, draft or production.
14. WHEN a Delivery_Group of Lane B or Lane C is complete, THE Lane SHALL merge `main` into its branch, pass `npm test` and `npm run test:e2e` with its own E2E_PORT, and record the result in its Lane_Log, before Lane A merges that branch.
15. THE tasks of this spec that are marked optional with `*` SHALL be skipped from the Checkpoint on.
16. THE Supplies_Hunt screens of Lane C SHALL start only after Lane A has merged the House_View of Group 2 into `main` and Lane C has merged `main` into `lane-c`.

### Requirement 29: Quality gates and properties

**User Story:** As a maintainer, I want automated tests for the new rules, so that the overhaul can ship with confidence.

#### Acceptance Criteria

1. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that for every Decision_Question of the Decision_Catalog the Length_Ratio of the final option texts is at most 1.2.
2. THE test suite SHALL include a unit test that the number of Decision_Questions in which the final correct option is the strictly longest is at most one half of the catalog, and the same for the strictly shortest.
3. THE test suite SHALL include a fast-check property, run for at least 100 generated Seeds and every Decision_Question, that the seeded option order is a permutation of the three options, is the same for the same Seed, and leaves the correct option text unchanged.
4. THE test suite SHALL include a unit test that over 300 Seeds the correct option of each Decision_Question appears in all three positions.
5. THE test suite SHALL include a unit test that no wrong option contains a word of the joke deny-list, and that no wrong option contains a number that is absent from the Guidance_Doc.
6. THE test suite SHALL include a unit test that every Mistake_Option the Guidance_Doc names (doorway, running outside, bridge, fan, closed attic, gas oven or stovetop, generator in the garage, a pet or person in a closed car on a warm day) appears in the wrong options of at least one Decision_Question of the matching topic.
7. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the Timeline_Track position of an hour is nondecreasing in the hour, is 0 at hour 0, is 100 at hour 72, and stays between 0 and 100.
8. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the verdict function returns exactly one of `pass`, `fail` and `zombified` for every Event outcome, returns `zombified` exactly WHEN the Survival_Meter after the Event is 0, and returns `pass` exactly WHEN the Event passed.
9. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the capitalized label function returns a label whose first letter is upper case, whose remaining characters are unchanged, and that is idempotent.
10. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the Dawn_Mix and the Water_Level are nondecreasing in the hour and stay within their ranges.
11. THE test suite SHALL include a unit test that the Weather_Plan gives each of the eight Threats at least one Weather_Effect and that no two Threats share the same set, and that the Particle count a Weather_Plan asks for never exceeds the Particle_Budget of its renderer at either width (600 and 250 for House_3D, 60 and 30 for the Simple_Stage and the Isometric_Track).
12. THE test suite SHALL include a unit test that the Screen_Shake rule is true only for the earthquake Threat and only for the first card and the Events the earthquake modifier changes.
13. THE test suite SHALL include a unit test that every Wick line list (pass, fail, zombified, question, correct, wrong, unanswered, flashlight, go-bag) exists in the I18n_Catalog, has at least 3 lines, and has lines of 1 to 120 characters.
14. THE test suite SHALL include the pinning tests of Requirement 20 and the engine-output test of Requirement 20.8.
15. THE test suite SHALL include a unit test that `docs/official-guidance.md` contains every source URL used by the rewritten Decision_Questions, as game-feel Requirement 22.2 requires.
16. THE test suite SHALL keep every property of the main spec and the game-feel spec passing, including the Decision_Answers properties.
17. WHEN `npm run build`, `npm test` and `npm run test:e2e` run, THE project SHALL complete each with exit code 0, with 0 failed and 0 skipped tests, including every end-to-end project of Requirement 55.3 (`chromium`, `chromium-3d` and `webkit-3d`), and THE Perf_Test SHALL not be part of this gate.
18. THE test suite SHALL include a unit test that each final correct option text appears word for word in `docs/official-guidance.md`, comparing case-insensitively and ignoring differences in whitespace only.
19. THE test suite SHALL include a unit test that no final correct option contains the whole text of a wrong option of the same Decision_Question or a negation phrase ("not a", "not an", "not the", "do not rely on", "never") that quotes a wrong option, and that no wrong option contains the whole text of the correct option.
20. THE test suite SHALL include a unit test that every Shortened_Correct_Option is a contiguous, same-order excerpt of the Guidance_Doc sentence it came from, that its Decision_Question keeps the old `explanationKey`, `correctOptionId` and `sourceUrls`, and that `docs/progress-log.md` lists its question id, old text, new text and guidance sentence.
21. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the Search_Spot_Map is total and one to one over the Physical_Items: every Physical_Item has exactly one Search_Spot, no Meeting_Item has one, every Search_Spot holds at least one Physical_Item, and every Search_Spot is in one of the eight Stage_Rooms.
22. THE test suite SHALL include a fast-check property, run for at least 100 generated households and Hunt_Answers, that the Shopping_List holds exactly the Applicable_Items whose Hunt_Answer is `missing` or `unsure`, each once, grouped by room in Room_Map order, with the Need_Quantity for counted items.
23. THE test suite SHALL include a fast-check property, run for at least 100 generated answer sequences, that applying Hunt_Answers through the Hunt_Answer reducer gives the same Inventory as the equivalent entries on the Quick_List (the same `setCount`, `setHas` and `setWaterGallons` calls), that `found` with a count writes that count, that `missing` writes 0 or false, and that `unsure` leaves the Inventory unchanged.
24. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that any sequence of Wicks_House_Mode actions leaves the real Inventory, the Plan, the Hunt_Answers and the saved state equal to their values before the game, and changes only the Practice_Inventory.
25. THE test suite SHALL include a fast-check property, run for at least 100 generated Seeds and households, that the Wicks_House_Layout is the same for the same Seed, round and household, holds exactly ⌊0.3 × n⌋ missing Physical_Items out of n Applicable Physical_Items, puts every other Applicable Physical_Item in exactly one Search_Spot with at most 4 items per Search_Spot, and gives every present counted item a whole amount from 1 to its Need_Quantity.
26. THE test suite SHALL include a fast-check property, run for at least 100 generated version 1 states, that the migration gives every Survivor and Pet a valid look, gives the same look on every run, leaves every other field equal, and that checking the migrated state again gives an equal state.
27. THE test suite SHALL include a fast-check property, run for at least 100 generated version 2 states with looks and Hunt_Answers, that exporting and then importing a state gives an equal state.
28. Alternative (isometric SVG), used only if the owner chooses it at the Checkpoint: WHERE the Isometric_Track is chosen, THE test suite SHALL include a fast-check property, run for at least 100 generated scenes of non-overlapping boxes, that the Depth_Order is a permutation of the scene, is the same for the same scene, and puts every box that lies behind another box before it.
29. Alternative (isometric SVG), used only if the owner chooses it at the Checkpoint: WHERE the Isometric_Track is chosen, THE test suite SHALL include a fast-check property, run for at least 100 generated points, that `iso` is affine, that a step of 1 in x moves the picture by half a tile width across and half a tile height down, a step of 1 in y moves it by half a tile width back and half a tile height down, with the tile width twice the tile height, and that the inverse of `iso` at a fixed z returns the original x and y.
30. THE test suite SHALL include unit tests that the look option lists have the sizes of Requirement 34 and that the Default_Look and the Look_Roll return valid looks, return the same look for the same input, give no infant a mobility aid, and give different ids in one household more than one distinct look in at least 90 percent of 100 generated households of 4 or more members.
31. THE test suite SHALL include a unit test that two Households that differ only in their looks give an equal Simulation_Engine result and an equal Shopping_List.
32. THE test suite SHALL include a fast-check property, run for at least 100 generated households and Inventories, that the stage item props hold exactly the Applicable Physical_Items that the Inventory holds, that the Missing_Outlines are exactly the other Applicable Physical_Items, that no item appears twice, and that the total is at most 23.
33. THE test suite SHALL include a fast-check property, run for at least 100 generated answer sequences, that the count of rooms searched is between 0 and 8 and never decreases when an answer is added, and that the count of items found never exceeds the count of Applicable Physical_Items.
34. THE test suite SHALL include a unit test that reads `--scene-sky-night` and `--scene-sky-storm` from `src/ui/styles/tokens.css` and verifies the Stormy_Sky rule of Requirement 44.20: the relative luminance of the night sky divided by the relative luminance of the stormy sky is at least 1.3, and the HSL saturation of the stormy sky is at most one half of the HSL saturation of the night sky.
35. THE test suite SHALL include a unit test that the lightning scheduler gives the same flash counts for the same Seed, gives each Lightning_Event 1 or 2 flashes, and gives both counts within every run of 20 consecutive Lightning_Events for 100 generated Seeds, as Requirement 13.14 states.

### Requirement 30: End-to-end coverage

**User Story:** As a maintainer, I want end-to-end tests that play the new screens and check the fixes the owner found, so that none of them comes back.

#### Acceptance Criteria

1. THE end-to-end tests SHALL verify at each Target_Viewport, for every Event in `src/data/events.json` and every Decision_Question in the Decision_Catalog in its pending and revealed states, that the card has no Inner_Scroll, that the whole card is inside the viewport, and that the Next and skip controls are inside the viewport.
2. THE end-to-end tests SHALL verify at 1280 by 800 and 1440 by 900 that the document scroll height is no greater than the viewport height on the Night_Stage.
3. THE end-to-end tests SHALL verify, for both renderers, that each Stage_Room contains the Props of Requirement 2 by reading `data-prop` in the Scene_Mirror, and that the focused room matches the Room_Map by reading `data-room`.
4. THE end-to-end tests SHALL verify that a FAIL card shows exactly one Verdict_Stamp with the text FAIL and no "Survived" text, that a PASS card shows PASS, and that the fatal card shows ZOMBIFIED.
5. THE end-to-end tests SHALL verify that avatar labels start with an upper-case letter, with a case-sensitive check.
6. THE end-to-end tests SHALL verify that the Speech_Bubble `data-card` equals the id of the current card after each Next, including on a Decision_Card, and that the bubble line never belongs to the previous card.
7. THE end-to-end tests SHALL verify that the first screen is the Title_Screen with a Start button, that the Start button leads to the Character_Creator, that adding a Survivor or a Pet adds a Family_Avatar, and that the Unofficial_Notice is inside the viewport on the Title_Screen.
8. THE end-to-end tests SHALL verify that the Finale shows its headline and star or hour text inside the viewport at every Target_Viewport without scrolling, for a Dawn night and a Zombified night, and that the Autopsy follows below.
9. THE end-to-end tests SHALL verify that the Timeline_Track list items match the presented cards, that marker positions increase with the hour, that no two markers overlap at 320, 390 and 1280 CSS pixels, and that the Progress_Marker moves forward with each card.
10. THE end-to-end tests SHALL verify that each Threat shows its Weather_Effects by reading the `data-weather` attribute of the Scene_Mirror, that the Particle count (`data-particles` of the Scene_Mirror) stays within the Particle_Budget of the renderer in `data-renderer` and the Quality_Level in `data-quality` at 1280 and 390 CSS pixels, and that the earthquake Screen_Shake happens only at the Events of Requirement 12 (`data-shake-count` of the Scene_Mirror).
11. THE end-to-end tests SHALL verify the reduced-motion behavior of Requirement 16 for both renderers, including no Particles, no Screen_Shake, no Camera_Pan and a computed `animation-name` of `none`, and on House_3D a Scene_Mirror `data-camera` of `still` and a Frame_Counter that does not grow over 2 seconds without a state change.
12. THE end-to-end tests SHALL verify the Still_Kit_Choice by keyboard under reduced motion: choosing the lit kit earns the Beam_Finder Badge, and skipping does not.
13. THE end-to-end tests SHALL run the automated accessibility scans of Requirement 22.8 and of Requirement 55.4, and THE Perf_Test of Requirements 15 and 47 SHALL live in its own file with `playwright.perf.config.ts` (headed, real GPU) and run only through `npm run test:perf`, so that `npm run test:e2e` does not pick it up.
14. THE end-to-end tests SHALL verify with the Playwright request log that none of the features of this spec makes a network request other than own-origin static assets.
15. THE end-to-end tests SHALL keep the existing playtest, decision and flashlight flows passing, as Requirement 26 describes.
16. THE end-to-end tests SHALL verify the Character_Creator: that a Survivor can be given a skin tone, hair style, hair color, outfit color, accessory and mobility aid, that the Pet look controls work, that "Roll the dice" gives a new look and announces it, that the look is read from `data-look-*` attributes of the avatar on the Character_Creator and on the Night_Stage, that the look is still there after a reload, that the exported file holds the look, and that importing the file restores it.
17. THE end-to-end tests SHALL verify by keyboard only that the Supplies_Hunt in Real_House_Mode lets the player pick a room and a Search_Spot, answer Found (with a count, a unit change for water and an invalid count error), Don't have and Not sure, see the Go_Bag_Bar and the progress text change, and that the resulting Inventory equals the Inventory of the same entries made on the Quick_List.
18. THE end-to-end tests SHALL verify by keyboard only that Wicks_House_Mode reveals the items of a Search_Spot, takes items, ends by the finish control, shows the Hunt_Result with the "Try it with your real house" button, shows no Hunt_Clock when the Timer_Setting is on or the Reduced_Motion_Preference is set, ends the game when the Hunt_Clock runs out (with the Playwright clock), and leaves the saved Inventory, Plan and Hunt_Answers byte for byte equal in Storage.
19. THE end-to-end tests SHALL verify that the same Seed gives the same Wicks_House_Layout after a reload and that a new round gives another layout.
20. THE end-to-end tests SHALL verify that the Family_Meeting by keyboard gives the same Plan and Inventory values as the same entries on the Quick_List, and that the Quick_List still works, is reachable from the hunt, and clears the Hunt_Answer of an item the player changes there.
21. THE end-to-end tests SHALL verify the Shopping_List contents for a Household with a pet and an infant and for one without, with the source links, the quantities and the room grouping, and SHALL verify with print media emulation that the printed list is black on white with no scene art, avatar or Wick.
22. THE end-to-end tests SHALL verify, through the Scene_Mirror for both renderers, that the Night_Stage shows an Item_Prop with `data-held="true"` for a held item and a Missing_Outline with `data-held="false"` for a missing item, in the room of the item's Search_Spot, with the Stage_Items_Status text, and no prop for a non-applicable item.
23. THE end-to-end tests SHALL verify at 390 by 844 that each screen of Requirements 33 and 36 to 39 has no horizontal scroll, no Inner_Scroll, and controls of at least 44 by 44 CSS pixels.
24. THE end-to-end tests SHALL verify the flow order of Requirement 40, the nav locks, and that every existing `#nav-*` id still works.

### Requirement 31: Isometric dollhouse (Alternative (isometric SVG), used only if the owner chooses it at the Checkpoint)

**User Story:** As a player, I want one cozy dollhouse that I look into from above and from the side, so that the house feels like a real place that I explore instead of a flat picture.

Alternative (isometric SVG), used only if the owner chooses it at the Checkpoint. Every criterion of this requirement applies only WHERE the owner chose the Isometric_Track at the Checkpoint (Requirement 51). On the 3D_Track, Requirement 42 takes its place, and criteria 10 and 11 of this requirement are carried by Requirements 53.2 and 50.

#### Acceptance Criteria

1. WHERE the Isometric_Track is chosen, THE App SHALL draw the Isometric_House on the Title_Screen, the Character_Creator, the Supplies_Hunt, the Night_Stage and the Finale, and every one of these screens SHALL show the same house with the same eight Stage_Rooms in the same places.
2. THE Isometric_House SHALL look like a dollhouse with the two front walls removed: thick walls with a visible top face, tiled floors, a roof, soft drop shadows under walls, Props and characters, and darker corners where walls meet floors.
3. THE Isometric_House SHALL place the kitchen, the living room, the front door hall and the garage on the main floor, the bedroom and the bathroom on the upper floor, the basement below the main floor, the yard beside the house, and the roof above the upper floor, cut away so that both upper rooms stay fully visible.
4. THE Iso_Projection SHALL be the pure function `iso(x, y, z)` with `sx = (x - y) * tileWidth / 2` and `sy = (x + y) * tileHeight / 2 - z * unitHeight`, where `tileWidth` is exactly twice `tileHeight`, so that the view is 2:1 dimetric.
5. THE Iso_Projection SHALL be affine in `x`, `y` and `z`, and a pure function `isoInverse(sx, sy, z)` SHALL return the `x` and `y` of the point at height `z` that `iso` maps to `(sx, sy)`.
6. THE Depth_Order SHALL be a pure function that sorts the boxes of a scene back to front, where a box lies behind another box WHEN the two boxes do not intersect and the first box ends before the second begins along the x axis or along the y axis, or the second box rests above the first along the z axis, and the sort SHALL be stable, deterministic and break ties by item id.
7. THE Isometric_House SHALL be one inline SVG built from House_Layers that are sorted by the Depth_Order, with no WebGL, no canvas 3D, no `foreignObject` and no new dependency, and WHERE the Isometric_Track is chosen, THE project SHALL remove three.js, `@types/three`, the 3D_Proof code and the three.js allowance of `.kiro/steering/tech.md`, and SHALL record the removal in `docs/progress-log.md`.
8. THE Isometric_House SHALL contain at most 1200 SVG elements, THE Item_Props and Missing_Outlines of Requirement 41 SHALL add at most 200 SVG elements, and THE Family_Avatars of the household SHALL add at most 60 SVG elements each.
9. THE Isometric_House SHALL use rounded shapes with thick soft outlines, as the Art_Direction_File requires, and SHALL take every color from the Design_Tokens.
10. THE Isometric_House SHALL be decorative with `aria-hidden="true"` and an empty text alternative, and every control that the picture offers (a room, a Search_Spot) SHALL also exist as a real button with an accessible name outside the picture.
11. THE Isometric_House SHALL mark each room with `data-room` and each Prop with `data-prop`, as Requirements 2 and 3 state.
12. THE App SHALL draw the Isometric_House at a size that fits the Scene_Panel, with the Camera_Pan of Requirement 3 zooming into the focused room.
13. WHILE the Reduced_Motion_Preference is set, THE Isometric_House SHALL show every state without motion.
14. THE SVG internal coordinates of the Isometric_House (the viewBox and the grid units) SHALL be exempt from the Design_Token rule of Requirement 22.7, and every CSS value that styles the picture SHALL still come from the Design_Tokens.

### Requirement 32: Three-quarter characters

**User Story:** As a player, I want the people, pets and Wick to be drawn at the same angle as the house, so that they look like they stand in it.

#### Acceptance Criteria

1. THE Family_Avatars SHALL be drawn in three-quarter view: on House_3D as the chibi models of Requirement 43, seen from the fixed three-quarter Camera_Rig with the face turned about 45 degrees toward the viewer; on the Isometric_Track as SVG with the body angled to the isometric floor grid and the face turned about 45 degrees toward the viewer; in the 3D Creator_Preview as the same chibi models on a turntable stage (Requirement 33.17); and on the Simple_Stage, in the Creator_Preview WHILE the Active_Renderer is Simple, and on the Share_Card for both renderers as 2D SVG avatars in the existing front view.
2. THE Ghost_Guide Wick SHALL keep the same rounded shape language and the lantern, and SHALL be drawn in three-quarter view on House_3D and on the Isometric_Track.
3. THE Family_Avatars and Wick SHALL stand on the floor of their room with a soft shadow: on House_3D through the scene coordinates and the depth buffer, and on the Isometric_Track on floor tiles through the Iso_Projection, sorted with the Props by the Depth_Order.
4. THE Family_Avatars SHALL keep the Avatar_Reactions idle, cheer, wince, shrug, zombified and celebrate, the attribute `data-reaction`, the Ghost_Guide attribute `data-expression` and the timing rules of Requirement 14.
5. THE Family_Avatars SHALL show the saved look of Requirement 34 in both renderers, and the DOM element of each Family_Avatar (the SVG avatar on the Simple_Stage and the Isometric_Track, the Cast_Strip chip on House_3D) and its Scene_Mirror entry SHALL carry the attributes `data-look-skin`, `data-look-hair-style`, `data-look-hair-color`, `data-look-outfit`, `data-look-accessory` and `data-look-mobility` for a Survivor and `data-look-coat`, `data-look-pattern` and `data-look-collar` for a Pet, so that tests can read the look.
6. THE Family_Avatars SHALL stay distinguishable in grayscale by Survivor_Type or Pet type, by silhouette, and SHALL keep a distinct silhouette for each mobility aid.
7. THE zombified variant SHALL stay silly and harmless, SHALL keep the skin tone of the look with the same overlay for every skin tone, and SHALL leave a cane or a wheelchair unchanged and undamaged.
8. THE App SHALL draw every skin tone, hair style and mobility aid with the same level of detail and the same dignity, SHALL show a Survivor with a mobility aid with the same reactions, size and role as any other Survivor, and SHALL link no skin tone, hairstyle, accessory or mobility aid to a trait, a role or a result.
9. THE Family_Avatars and Wick SHALL be decorative with `aria-hidden="true"` (on House_3D through the hidden 3D_Canvas), and THE name or label of each avatar SHALL show as visible text in the Cast_Strip.
10. THE App SHALL draw the Family_Avatars on the Share_Card as 2D drawings from the same look data, for both renderers, and the Share_Card SHALL still carry no names, places or logos.
11. THE App SHALL contain no character, name, logo or look-alike of any existing game or film in any avatar.

### Requirement 33: Character creator

**User Story:** As a parent, I want to design how each person and pet in my family looks, so that the survivors in the game feel like my family.

#### Acceptance Criteria

1. THE Character_Creator SHALL show one Creator_Card for each Survivor and each Pet of the Household, and a form to add a Survivor or a Pet, as Requirement 8.1 states.
2. THE Creator_Card of a Survivor SHALL offer the Survivor_Type and the optional name through the existing controls, and SHALL offer the skin tone, the hair style, the hair color, the outfit color, the accessory and the mobility aid as radio groups with visible text names, and WHERE the Survivor_Type is infant, THE Creator_Card SHALL offer no mobility aid.
3. THE Creator_Card of a Pet SHALL offer the Pet type through the existing control, and SHALL offer the coat color, the coat pattern and the collar color as radio groups with visible text names.
4. THE Character_Creator SHALL offer exactly the option lists of Requirement 34.1 to 34.3.
5. WHEN the user changes one look option, THE Character_Creator SHALL update the Creator_Preview of that Creator_Card and the avatar in the House_View within one rendered frame and within 100 milliseconds, and SHALL save the look in Storage.
6. THE Character_Creator SHALL show the selected option of every radio group with a text mark or a check icon in addition to color.
7. THE Character_Creator SHALL show a "Roll the dice" button on every Creator_Card with the accessible name "Roll the dice for {label}", and WHEN the user activates it, THE Character_Creator SHALL pick a look with the Look_Roll of the Seed, save it, keep keyboard focus on the button, and announce a text summary of the new look in the polite live region.
8. THE Character_Creator SHALL show the four Survivor flags as Trait_Cards with a decorative icon and plain text each: "Wears glasses or contacts", "Takes daily medication", "Medication needs refrigeration" and "Uses a powered medical device", with the same flags, the same ids `new-flag-{flag}` and `flag-{id}-{flag}`, the same coupling rules (refrigerated medication implies daily medication, and clearing daily medication while refrigeration is set is refused with the existing message) and the same effect on the Simulation_Engine as today.
9. THE Trait_Card SHALL show its on or off state with the text "On" or "Off" and a check icon in addition to color, and SHALL be operable by keyboard.
10. THE look controls SHALL change no flag, no applicability rule, no Simulation_Engine input and no Shopping_List content.
11. WHEN the user adds a Survivor or a Pet, THE Character_Creator SHALL give the new member the Default_Look of its id and SHALL show the Walk_In of Requirement 8.3.
12. THE Character_Creator SHALL keep the Edit, Remove and confirm-remove behavior of the existing Household screen, and SHALL open the look controls of a Creator_Card with a button whose accessible name is "Customize look of {label}".
13. THE Character_Creator SHALL keep every control at least 44 by 44 CSS pixels at 390 by 844, with no horizontal scroll and no Inner_Scroll.
14. THE outfit colors and collar colors SHALL be six tokens each in `src/ui/styles/tokens.css`, and every new text and background pair SHALL be covered by the Design_Token contrast test.
15. THE Character_Creator SHALL send nothing over the network, and SHALL make no request other than own-origin static assets.
16. THE Character_Creator SHALL keep the main cartoon-spooky tone, with Wick giving short Speech_Bubble lines from a new list in the I18n_Catalog of at least 3 lines of 1 to 120 characters that give no advice.
17. WHILE the Active_Renderer is 3D, THE Creator_Card SHALL show the Creator_Preview as the member's House_3D model with its current look on a small stage, drawn by the one WebGL renderer and the one 3D_Canvas of the page session (Requirement 42.7), so that the page never holds a second WebGL context.
18. WHILE the Active_Renderer is 3D and the Reduced_Motion_Preference is not set, THE Creator_Preview SHALL show the model with a Turntable_Turn of at most one full turn per 10 seconds, under the Render_Scheduler rules of Requirements 46.10 and 46.11.
19. WHILE the Reduced_Motion_Preference is set, THE Creator_Preview SHALL show the model still, facing the viewer in three-quarter view, with no Turntable_Turn.
20. WHILE the Active_Renderer is Simple, THE Creator_Card SHALL show the Creator_Preview as the 2D SVG avatar with the current look.
21. WHEN the Active_Renderer switches while a Creator_Card is open, THE Creator_Card SHALL show the Creator_Preview of the new renderer with the same look, and SHALL keep keyboard focus on the control that had it.
22. THE Share_Card SHALL keep its 2D SVG avatars for both renderers, as Requirement 32.10 states.

### Requirement 34: Look data, saving and migration

**User Story:** As a returning player, I want my family's looks to be saved and to stay when I import an old file, so that my characters never change by accident.

#### Acceptance Criteria

1. THE Survivor_Look SHALL hold: `skinTone` with exactly 8 options (`skin-1` to `skin-8`, named in plain words from very light to dark brown), `hairStyle` with exactly 8 options (`short-crop`, `curly`, `long`, `ponytail`, `bun`, `braids`, `coily`, `bald`), `hairColor` with exactly 7 options (`black`, `dark-brown`, `brown`, `auburn`, `blonde`, `gray`, `white`), `outfitColor` with exactly 6 token ids (`outfit-1` to `outfit-6`), `accessory` with exactly 5 options (`none`, `glasses`, `hat`, `headphones`, `bow`), and `mobilityAid` with exactly 3 options (`none`, `cane`, `wheelchair`).
2. THE Pet_Look SHALL hold: `coatColor` with exactly 6 options (`cream`, `brown`, `black`, `gray`, `orange`, `white`), `coatPattern` with exactly 6 options (`solid`, `spots`, `patches`, `stripes`, `socks`, `tuxedo`), and `collarColor` with exactly 6 token ids (`collar-1` to `collar-6`).
3. THE skin tones SHALL be natural human skin tones, and THE hair colors SHALL be natural hair colors.
4. WHERE the Survivor_Type is infant, THE Survivor_Look SHALL have the mobility aid `none`.
5. THE project SHALL store the look on each Survivor and each Pet, and THE `Survivor` and `Pet` types SHALL carry it.
6. THE Default_Look SHALL be a pure function of the member id and type, deterministic, valid, and spread over the option lists, so that members with different ids in one Household usually look different.
7. THE Look_Roll SHALL be a pure function of the Seed, the member id, the member type and a roll counter, SHALL return a valid look, and SHALL return the same look for the same four inputs.
8. WHEN the user changes a Survivor_Type to infant, THE App SHALL set the mobility aid to `none` and keep every other look field, and WHEN the user changes any other type or Pet type, THE App SHALL keep the look.
9. THE project SHALL raise `STATE_VERSION` to 2, and THE state validator SHALL accept a saved state or a State_Export of version 1 or version 2 and SHALL reject any other version with the problem code `version`.
10. WHEN the validator reads a version 1 state, THE App SHALL give every Survivor and every Pet its Default_Look, SHALL give `hunt` the empty Hunt_Answers, SHALL leave every other field equal, and SHALL report no problem, so that the migration is silent.
11. WHEN the validator reads a version 2 state, THE validator SHALL require a valid look on every Survivor and every Pet, SHALL accept a missing `hunt` as empty Hunt_Answers, and IF a look field is missing or not in its option list, THEN THE validator SHALL report the problem with the path of the field, for example `household.survivors[1].look.hairStyle`.
12. WHEN the user exports the state, THE State_Export SHALL be version 2 and SHALL hold every look and the Hunt_Answers, and WHEN the user imports a State_Export, THE App SHALL produce a state equal to the exported one.
13. WHEN the user confirms delete-all-data, THE App SHALL remove every look and every Hunt_Answer with all other App data.
14. THE look SHALL be cosmetic only: THE Simulation_Engine, the scoring, the applicability rules, the Decision_Questions and the Shopping_List SHALL read no look field.
15. THE App SHALL keep every look in the browser, SHALL send no look over the network, and SHALL add no tracker.
16. THE App SHALL describe a look in text by one pure function that returns a capitalized sentence such as "Adult 1: medium skin, curly dark brown hair, blue outfit, glasses", used by the Roll announcement and by the visible look text of the Creator_Preview (Requirement 53.8).

### Requirement 35: Search spots for every physical item

**User Story:** As a parent, I want every thing I should own to have a place to look for it in my house, so that finding my supplies feels like exploring rooms.

#### Acceptance Criteria

1. THE project SHALL add the data file `src/data/search-spots.json` and its loader `src/data/loaders/search-spots.loader.ts`, with no DOM access and no network calls.
2. THE Meeting_Items SHALL be exactly the ten ids `familyMeetingPlace`, `outOfAreaContact`, `emergencyAlertsOn`, `knowsShutoffs`, `carHalfFull`, `petFriendlyDestination`, `coDetectorsEveryLevel`, `medicationPlanConfirmed`, `refrigeratedMedicinePlanConfirmed` and `devicePowerPlanConfirmed`, and THE Physical_Items SHALL be the other 23 items of `src/data/items.json`.
3. THE Search_Spot_Map SHALL hold these 16 Search_Spots and no others: in the kitchen, `pantry` (water, daysOfFood, canOpener), `junkDrawer` (extraBatteries, whistle) and `petCorner` (petFoodAndWater); in the front door hall, `hallShelf` (flashlights, radio) and `hallCloset` (goBag); in the living room, `chargingShelf` (powerBank) and `blanketBasket` (blankets); in the bedroom, `bedsideTable` (spareGlasses, cash), `dresser` (changeOfClothes, infantSupplies) and `deskDrawer` (importantDocuments); in the bathroom, `medicineCabinet` (firstAidKit, soapOrSanitizer) and `underSink` (sanitationSupplies); in the garage, `toolWall` (wrenchOrPliers) and `car` (localMaps); in the basement, `basementShelves` (dustMasks); and in the yard, `gardenShed` (shelterInPlaceKit).
4. THE Search_Spot_Map SHALL give every Physical_Item to exactly one Search_Spot, SHALL give no Meeting_Item to a Search_Spot, SHALL keep at least one Physical_Item in every Search_Spot, SHALL place every Search_Spot in one of the eight Stage_Rooms of the Room_Map, and SHALL keep at least one always-applicable Physical_Item in each of the eight rooms.
5. IF the Search_Spot_Map breaks a rule of criterion 4, THEN THE loader SHALL fail loudly with an error that names the Search_Spot_Map and the item or Search_Spot, as the structure rules require for data.
6. THE project SHALL provide pure lookups `spotOf(itemId)`, `itemsOf(spotId)` and `roomOf(itemId)`, and a function that lists the Applicable_Items of a Search_Spot by calling `itemApplies`.
7. THE counted items SHALL map as follows and SHALL keep their units: flashlights to `hallShelf` (a whole number), water to `pantry` (gallons or liters, as the unit setting says, kept at full precision in gallons), daysOfFood to `pantry` (whole days) and blankets to `blanketBasket` (a whole number).
8. THE Search_Spot names, the room names and the "go and check" lines SHALL be in `src/i18n/en.json`, SHALL carry no safety advice, and SHALL not change any item label, source link or safety text of the Item_Catalog and the Guidance_Doc.
9. THE Search_Spot_Map SHALL carry no quantity, no medical advice and no safety text.

### Requirement 36: Supplies hunt

**User Story:** As a parent carrying a phone around the house, I want to search my home room by room and answer for each thing, so that I record what we have without a long form.

#### Acceptance Criteria

1. THE App SHALL provide the Supplies_Hunt as a screen with the id `hunt` and the nav button `#nav-hunt`, as the main way to record supplies, and SHALL show the House_View with the Search_Spots of the Household.
2. WHEN the Supplies_Hunt opens, THE Supplies_Hunt SHALL show a mode choice with two buttons, "Search my real house" (Real_House_Mode) and "Search Wick's house" (Wicks_House_Mode), each with a short text that says what it does.
3. WHEN the user picks a room by click, tap or keyboard, THE Supplies_Hunt SHALL focus that room with a Camera_Pan and SHALL list its Search_Spots, and WHEN the user picks a Search_Spot, THE Supplies_Hunt SHALL open the card of that Search_Spot.
4. THE Supplies_Hunt SHALL provide a real button for each of the eight rooms and for each Search_Spot, so that the hunt works without a pointer, and each Search_Spot button SHALL have an accessible name that holds the room, the spot, the number of its Applicable_Items and how many are answered or taken.
5. WHEN a Search_Spot card is open, THE Supplies_Hunt SHALL close it on the Escape key and on a Close button, and SHALL return keyboard focus to the button of that Search_Spot.
6. THE Supplies_Hunt SHALL show progress as the text "N of 8 rooms searched" and "M of K items found", where K is the number of Applicable Physical_Items of the Household and M is the number of them found, and SHALL expose both as a `role="progressbar"` or as status text with the same words.
7. THE hunt progress SHALL count a Search_Spot as searched WHEN every Applicable_Item in it has an answer in Real_House_Mode or its card has been opened in Wicks_House_Mode, and SHALL count a room as searched WHEN every Search_Spot in it that holds an Applicable_Item is searched.
8. THE Supplies_Hunt SHALL ask only about Applicable_Items, so that an item that does not apply (pet items without a pet, infant supplies without an infant, spare glasses without glasses) is not shown, and a Search_Spot without an Applicable_Item is not offered.
9. WHILE the Household has no Survivor, THE Supplies_Hunt SHALL be locked with the existing text "gate.survivorRequired", and THE Supplies_Hunt SHALL need no chosen Threat.
10. WHEN the user activates the Finish control, THE Supplies_Hunt SHALL end the search and go on to the Family_Meeting in Real_House_Mode or to the Hunt_Result in Wicks_House_Mode.
11. THE Supplies_Hunt SHALL show a button "Quick list" with the id `hunt-quick-list` that opens the Quick_List.
12. THE Supplies_Hunt SHALL take every item label, source link and safety text from `src/data/items.json` and the Guidance_Doc only, and SHALL put every Wick line in the I18n_Catalog, with a list of at least 3 lines of 1 to 120 characters for each of: the hunt introduction, a found item, a missing item and a finished hunt, giving no advice.
13. THE Supplies_Hunt SHALL announce in the polite live region the opened Search_Spot with its item count, each answer, and each change of the progress text, as one message each, and no countdown tick.
14. THE Supplies_Hunt SHALL fit 390 by 844 CSS pixels with the Scene_Panel at least 160 CSS pixels high, the Search_Spot card below it, no horizontal scroll, no Inner_Scroll, body text of at least 16 CSS pixels, and controls of at least 44 by 44 CSS pixels.
15. WHILE the Reduced_Motion_Preference is set, THE Supplies_Hunt SHALL show every state at once, with no flying item, no stamp animation and no Hunt_Clock.
16. THE Supplies_Hunt SHALL make no network request other than own-origin static assets.
17. THE Supplies_Hunt SHALL keep the Unofficial_Notice and the statement to follow local officials visible, as the main spec requires.

### Requirement 37: Real house mode and shopping list

**User Story:** As a parent, I want to answer for each item as I check my real house and get a printable shopping list at the end, so that I know exactly what to buy.

#### Acceptance Criteria

1. WHEN a Search_Spot card opens in Real_House_Mode, THE Supplies_Hunt SHALL tell the family in text to go and check the matching place in their real home, and SHALL list the Applicable_Items of that spot with their catalog labels and source links.
2. THE Supplies_Hunt SHALL offer for each listed item the three answers Found, Don't have and Not sure as a radio group with the item label as its accessible name.
3. WHEN the user answers Found for a yes/no item, THE Supplies_Hunt SHALL set that item to true in the `has` record of the Inventory, exactly as the checkbox of the Quick_List does.
4. WHEN the user answers Found for a counted item, THE Supplies_Hunt SHALL ask for the count or the amount the household has today, with the label and unit of the Quick_List (gallons or liters for water, days for food), SHALL validate it with `checkCount` and require at least 1, SHALL show the existing error text for an invalid value, SHALL write nothing while the value is invalid, and SHALL write the same Inventory value as typing that value on the Quick_List (water through `unitToGallons`).
5. WHEN the user answers Don't have, THE Supplies_Hunt SHALL set a counted item to 0 and a yes/no item to false.
6. WHEN the user answers Not sure, THE Supplies_Hunt SHALL leave the Inventory value of that item unchanged and SHALL record the answer.
7. THE App SHALL save the Hunt_Answers in Storage, so that a reload keeps them, and a changed answer SHALL replace the earlier answer and its Inventory effect.
8. WHEN the user changes an item on the Quick_List, THE App SHALL remove the Hunt_Answer of that item, so that the Shopping_List never states more than the Inventory shows.
9. WHEN an item is answered Found, THE Supplies_Hunt SHALL add a text chip with its label (and its count) to the Go_Bag_Bar, with a flight into the bar of 600 milliseconds or less by `transform` and `opacity`, WHILE the Reduced_Motion_Preference is not set.
10. WHEN an item is answered Don't have or Not sure, THE Supplies_Hunt SHALL stamp it onto the Shopping_List with a Stamped_Label and the text "On the shopping list", with a Stamp_Thunk of 400 milliseconds or less, WHILE the Reduced_Motion_Preference is not set.
11. WHEN the user finishes the hunt, THE Supplies_Hunt SHALL record every Applicable Physical_Item that has no answer as Not sure and SHALL say so in text.
12. THE Shopping_List SHALL contain exactly the Applicable Physical_Items whose Hunt_Answer is Don't have or Not sure, each once, with no other item.
13. THE Shopping_List SHALL be grouped by room in the order of the Room_Map, with a heading of level 3 for each room that has an item, and SHALL show for each item its label, the text "Not sure" where the answer is Not sure, its Need_Quantity where the item is a counted item, and a source link of the Item_Catalog.
14. THE Need_Quantity SHALL be computed only from the number of Survivors and the 3 days of the scenario, as defined in the Glossary, with the existing `waterNeedGallons` for water shown in the unit setting, and with no other multiplier or recommended amount.
15. WHERE a counted item is answered Found with a count under its Need_Quantity, THE Supplies_Hunt SHALL show the text "You have N of M the scenario needs" and SHALL not add the item to the Shopping_List.
16. WHERE the Shopping_List is empty, THE Shopping_List SHALL show the text "Nothing on your shopping list".
17. THE Shopping_List SHALL print black on white with a box before each item and no scene art, no avatar, no Wick, no Go_Bag_Bar and no buttons, and SHALL provide a "Print the list" button.
18. THE Shopping_List screen SHALL provide a Next button to the Threat_Screen and a link back to the hunt.
19. THE Shopping_List SHALL not state medical advice, SHALL show no quantity that the Guidance_Doc and the scenario do not give, and SHALL keep the Unofficial_Notice visible.

### Requirement 38: Wick's house

**User Story:** As a player who is not at home, I want a hidden-object game in Wick's house that teaches what a kit holds, so that I can play now and check my real house later.

#### Acceptance Criteria

1. THE Wicks_House_Layout SHALL be a pure function of the Seed, a round number and the Household that decides which Applicable Physical_Items are present in Wick's house and in which Search_Spot each present item is hidden.
2. THE Wicks_House_Layout SHALL mark exactly ⌊0.3 × n⌋ of the n Applicable Physical_Items as missing from the house, SHALL hide every other item in exactly one of the 16 Search_Spots with at most 4 items in one Search_Spot, and SHALL give every present counted item a whole amount from 1 to its Need_Quantity (for water, whole gallons).
3. THE Wicks_House_Layout SHALL be the same for the same Seed, round and Household, and the first round SHALL be round 1.
4. WHEN a Search_Spot card opens in Wicks_House_Mode, THE Supplies_Hunt SHALL reveal what is hidden there, with a "Take it" button for each item, or the text "Nothing here".
5. WHEN the user takes an item, THE Supplies_Hunt SHALL add its chip to the Go_Bag_Bar as Requirement 37.9 states and SHALL write the item into the Practice_Inventory.
6. WHERE the Timer_Setting "no timer" is off and the Reduced_Motion_Preference is not set, THE Supplies_Hunt SHALL show a Hunt_Clock that counts down exactly 240 seconds, SHALL pause it WHILE the document is hidden, SHALL announce only its start and its end, and WHEN it reaches 0, SHALL end the game.
7. WHERE the Timer_Setting "no timer" is on (checked) or WHILE the Reduced_Motion_Preference is set, THE Supplies_Hunt SHALL show no Hunt_Clock and SHALL end the game only WHEN every present item is taken or the user activates the Finish control.
8. WHEN the game ends, THE Supplies_Hunt SHALL count every item that was not taken as missing, SHALL show the Hunt_Result with the text "N of M items found" and the missing items grouped by room with their source links, labeled as Wick's house practice, and SHALL offer the buttons "Play another round" (round plus 1) and "Try it with your real house".
9. WHEN the user activates "Try it with your real house", THE Supplies_Hunt SHALL switch to Real_House_Mode, SHALL discard the Practice_Inventory, and SHALL move keyboard focus to the first room button.
10. THE Practice_Inventory SHALL exist only in memory for the current page, SHALL never be written to Storage, never be exported, and never be used by the Simulation_Engine, the Plan, the Hunt_Answers or the real Shopping_List.
11. WHILE Wicks_House_Mode runs, THE App SHALL leave the real Inventory, the real Plan and the Hunt_Answers unchanged, and a test SHALL compare the saved state before and after.
12. THE Wick's house Hunt_Result SHALL not print and SHALL not count toward the real progress of Requirement 36.6.
13. WHEN the Result screen of a night opens and the Hunt_Answers are empty, THE Result screen SHALL show the invitation "Try it with your real house" with a button to the Supplies_Hunt.
14. THE Supplies_Hunt SHALL need a Household with at least one Survivor in Wicks_House_Mode, and SHALL need no Threat.
15. THE Wick's house Wick lines SHALL be cartoon-spooky and safe for readers aged 8 and older, with no gore, and SHALL give no advice.
16. THE game SHALL be fully operable by keyboard, with each hidden item reached through its Search_Spot button.
17. THE Hunt_Clock SHALL use the length and the two off conditions that the owner confirmed and that criteria 6 and 7 state (240 seconds; no Hunt_Clock WHILE the Timer_Setting "no timer" is on or the Reduced_Motion_Preference is set), and THE App SHALL offer no other Hunt_Clock length.

### Requirement 39: Family meeting and quick list

**User Story:** As a parent, I want Wick to ask me the plan questions at the kitchen table, and I want a fast list for when I just want to type, so that both ways record the same plan.

#### Acceptance Criteria

1. WHEN the hunt ends in Real_House_Mode, THE Supplies_Hunt SHALL show the Family_Meeting: the kitchen in focus, a table Prop, the Family_Avatars around it and Wick.
2. THE Family_Meeting SHALL show one Meeting_Card at a time for each Applicable Meeting_Item, with a counter "Question N of M", a Back button and a Next button, where Wick asks the item as a question in a Speech_Bubble and the card shows the catalog label and the source link.
3. THE Meeting_Card SHALL use the same checkbox control as the Quick_List with the same id `item-{id}`, and SHALL write the same Plan or Inventory field and the same value as the Quick_List does.
4. THE Meeting_Card for the family meeting place SHALL include the input `note-meetingPlace`, and THE Meeting_Card for the out-of-state contact SHALL include the input `note-outOfAreaContact` with its hint, both with the same maximum length as the Quick_List.
5. THE Meeting_Cards of the three medical confirmations SHALL show the existing medical note ("talk to your doctor, pharmacist or medical provider") and no other medical advice.
6. THE Family_Meeting SHALL ask only Applicable Meeting_Items, using `itemApplies`, and SHALL allow the user to skip a card without changing its value.
7. WHEN the user passes the last Meeting_Card, THE Supplies_Hunt SHALL show the Shopping_List.
8. THE Wick lines of the Family_Meeting SHALL come from the I18n_Catalog, SHALL give no advice, and WHERE Wick gives a hint, THE hint SHALL come from the Guidance_Doc and show its source link.
9. THE Family_Meeting SHALL fit 390 by 844 CSS pixels with no horizontal scroll, no Inner_Scroll and controls of at least 44 by 44 CSS pixels, and SHALL announce each Meeting_Card in the polite live region.
10. THE Supplies screen SHALL stay as the Quick_List with the screen id `supplies`, the nav id `#nav-supplies`, every existing control, id, validation, source link, unit control, the Survival_Clock and the `#start-night` button, and SHALL write the same Inventory and Plan as before.
11. THE Quick_List SHALL show a visible line that offers the Supplies_Hunt ("Prefer to search room by room?") with a button to it, and SHALL provide a link back to the hunt.
12. THE Quick_List SHALL open WHILE no Threat is chosen, and WHILE no Threat is chosen THE Quick_List SHALL show a text in place of the Survival_Clock that asks the user to choose a Threat, and THE `#start-night` button SHALL stay disabled.
13. THE Quick_List SHALL give keyboard and screen-reader players a complete way to record all supplies and the plan without the House_View.

### Requirement 40: App flow and navigation

**User Story:** As a player, I want one clear path through the app and the old shortcuts to keep working, so that I never get lost and nothing I used breaks.

#### Acceptance Criteria

1. THE App SHALL follow this flow: the Title_Screen, the Character_Creator, the Supplies_Hunt (mode choice, search, Family_Meeting, Shopping_List), the Threat_Screen, the Quick_List, the Night_Stage, the Finale and the Result screen.
2. THE screen ids SHALL be `household` (the Character_Creator), `hunt`, `threat`, `supplies` (the Quick_List), `night`, `result` and `manual`, THE nav buttons SHALL be `#nav-{id}`, and THE steps of the hunt (mode choice, Real_House_Mode, Wicks_House_Mode, Family_Meeting, Hunt_Result, Shopping_List) SHALL be states of the `hunt` screen and not nav items.
3. THE nav order SHALL be household, hunt, threat, supplies, night, result, manual.
4. WHEN the user activates the Next button of the Character_Creator, THE App SHALL show the Supplies_Hunt, as Requirement 28.11 schedules.
5. WHEN the user activates the Next button of the Shopping_List, THE App SHALL show the Threat_Screen, and WHEN the user activates the Next button of the Threat_Screen, THE App SHALL show the Quick_List as the review step with the Survival_Clock and the Start button.
6. THE nav locks SHALL be: `hunt` and `supplies` locked WHILE the Household has no Survivor, `night` and `result` locked WHILE the Household has no Survivor or no Threat is chosen, and `household`, `threat` and `manual` never locked.
7. WHEN a hunt step opens, THE App SHALL move keyboard focus to the heading of that step and SHALL announce the step in the polite live region.
8. THE App SHALL keep the hunt mode and step in memory while the page is open, and SHALL keep the Hunt_Answers in Storage, so that a reload starts the hunt at the mode choice with the saved answers.
9. THE App SHALL keep every nav label and id that exists today, and SHALL add `nav.hunt` with the text "Supplies hunt" and change the label of `#nav-supplies` to "Quick list" only WHERE the adapted tests of Requirement 26.24 and 26.25 read it.
10. THE App SHALL keep the Title_Screen outside the nav, reachable by the existing route, as Requirement 7.12 states.

### Requirement 41: Found items in the night

**User Story:** As a player, I want the supplies I found to show up in my house during the night, and the missing ones to show as empty outlines, so that I see what my preparation looks like.

#### Acceptance Criteria

1. THE Night_Stage SHALL draw an Item_Prop for each Applicable Physical_Item that the Inventory holds (a yes/no item that is true, or a counted item above 0), at the Search_Spot of that item, in the room of that Search_Spot.
2. THE Night_Stage SHALL draw a Missing_Outline for each Applicable Physical_Item that the Inventory does not hold, at the same position, as a dashed outline of the Item_Prop silhouette.
3. THE Night_Stage SHALL draw nothing for an item that does not apply to the Household.
4. THE Item_Prop SHALL carry `data-item` with the item id, `data-spot` with the Search_Spot id and `data-held` with `true` or `false`, and THE Missing_Outline SHALL carry `data-held="false"`: on the Simple_Stage and the Isometric_Track on the SVG group, and for both renderers on the matching entry of the Scene_Mirror.
5. THE Missing_Outline SHALL differ from the Item_Prop by a dashed stroke and an empty fill, so that the difference does not rely on color alone.
6. WHERE a counted item is held, THE Item_Prop SHALL be one drawing and the count SHALL show in the Stage_Items_Status text and not as extra drawings.
7. THE Night_Stage SHALL show the Stage_Items_Status as visible text for the focused room, in the form "Here: {held items}. Missing: {missing items}.", with the held and missing counts of the whole house, and THE Stage_Items_Status SHALL not be announced as a separate live-region message.
8. THE Night_Stage SHALL draw at most 23 prop groups, SHALL animate none of them, and SHALL draw them behind the weather, the lighting and the Card_Panel; on the Simple_Stage and the Isometric_Track with at most 8 SVG elements in each group and at most 200 elements in total, and on House_3D within the draw-call and triangle limits of Requirement 47, with at most 8 meshes in each group.
9. WHEN the Inventory changes, THE Night_Stage and the Supplies_Hunt SHALL redraw the props at once.
10. THE Supplies_Hunt SHALL draw the same Item_Props and Missing_Outlines for answered items (Found as an Item_Prop, Don't have as a Missing_Outline) with the same drawing code.
11. THE stage item props SHALL be computed by a pure function of the Household and the Inventory, with no DOM access.
12. THE Item_Props SHALL be original inline SVG on the Simple_Stage and the Isometric_Track and original low-poly primitives on House_3D, decorative with `aria-hidden="true"` (on House_3D through the hidden 3D_Canvas), rounded with soft outlines, and SHALL use warm colors only where they mark things that help the player.
13. THE Flashlight_Moment, the Go_Bag_Game and the Simulation_Engine SHALL not read the Item_Props.

### Requirement 42: 3D house

**User Story:** As a player, I want to look into a real 3D dollhouse at night, so that the house feels like a cozy place from an animated film.

#### Acceptance Criteria

1. WHILE the Active_Renderer is 3D, THE App SHALL draw House_3D on the Title_Screen, the Character_Creator, the Supplies_Hunt, the Night_Stage and the Finale once the Three_Chunk is ready (with the Simple_Stage picture before that, as Requirements 47.9 and 47.10 state), and every one of these screens SHALL show the same house with the same eight Stage_Rooms in the same places.
2. THE House_3D SHALL look like a cozy low-poly diorama: a dollhouse with the front wall removed, the kitchen, the living room, the front door hall and the garage on the main floor, the bedroom and the bathroom on the upper floor, the basement below the main floor, the yard beside the house, and a roof cut away so that both upper rooms stay fully visible from the Camera_Rig.
3. THE House_3D SHALL be built in code only from three.js box, cylinder, sphere and capsule geometries (including rounded or bevelled forms of these that the code builds), with flat shading, and with no downloaded 3D model, no texture image and no other external art asset.
4. WHEN House_3D is created, THE House_3D SHALL read every color from the Design_Tokens in `src/ui/styles/tokens.css` through the computed CSS custom properties of the document, so that the 3D scene and the DOM use one palette.
5. THE House_3D SHALL draw the Props of Requirement 2 in each room, each Prop as one named group whose name equals its `data-prop` value in the Scene_Mirror.
6. THE House_3D SHALL draw a sky backdrop, the far houses across the street and a ground plane at increasing nearness to the camera, so that the four Parallax_Layers of Requirement 3.4 exist as real depths.
7. THE House_3D SHALL render into exactly one 3D_Canvas with one WebGL renderer for the whole page session, moved between screens, so that a screen change creates no second WebGL context.
8. WHEN the Scene_Panel size changes, THE House_3D SHALL set the 3D_Canvas size and the camera aspect ratio to the new Scene_Panel size within one animation frame, with no horizontal page scroll.
9. THE House_3D SHALL use no post-processing pass, so that the draw-call budget of Requirement 47 holds.
10. THE House_3D SHALL keep the cartoon-spooky tone, safe for readers aged 8 and older, with rounded forms, no sharp spikes, no jagged teeth, no dripping edges and no gore.
11. THE House_3D SHALL contain no logo, seal, character or look-alike of any organization, game or film.
12. THE App SHALL compute the Cutaway by a pure function in `src/sim` of the focused Stage_Room and the Scene_Panel aspect ratio, which returns the Lifted_Walls, and THE House_3D SHALL hide exactly the Lifted_Walls (with the windows, Props and hooks that hang on them) and show every other part of the house.
13. FOR every Stage_Room and every aspect ratio from 0.4 to 3, THE Cutaway SHALL list every Liftable_Wall whose bounding box intersects a line segment from the camera position of Requirement 45.1 to a corner of the bounding box of a Prop of the focused room, and SHALL list no Liftable_Wall of the focused room's floor or back walls, so that no wall that the Cutaway could lift hides a Prop of the focused room.
14. FOR every Stage_Room and every aspect ratio from 0.4 to 3, every corner of the bounding box of every Prop of the focused room SHALL project inside the view frustum of the camera target of Requirement 45.1.
15. WHEN the garage is in focus, THE House_3D SHALL show the car, the generator and the tool wall completely, and THE Cutaway SHALL lift the garage's outside right wall with its window, and WHILE that wall is lifted, THE stage status text SHALL still state the lit or dark state of the windows as Requirement 13.4 requires.
16. THE Scene_Mirror SHALL write the Lifted_Walls of the focused room as `data-lifted-walls`, the sorted Liftable_Wall ids separated by spaces, for House_3D, and SHALL write an empty value WHILE the Active_Renderer is Simple.

### Requirement 43: 3D characters and Wick

**User Story:** As a parent, I want the 3D family to look like the family I designed, so that I see my own household in the house.

#### Acceptance Criteria

1. WHILE the Active_Renderer is 3D, THE House_3D SHALL draw each Family_Avatar as a chibi figure built from rounded primitives (a capsule body, a sphere head about as wide as the body, short capsule limbs), with a distinct silhouette for each Survivor_Type and each Pet type that stays distinguishable in grayscale.
2. THE House_3D SHALL show every field of the Survivor_Look: the skin tone as the color of the head and hands, each of the 8 hair styles as a distinct hair shape, the hair color, the outfit color from its outfit token, each accessory (glasses, hat, headphones, bow) as a distinct shape, and the cane and the wheelchair as distinct shapes.
3. THE House_3D SHALL show every field of the Pet_Look: the coat color, each of the 6 coat patterns as a distinct set of shapes (none for `solid`, spots, patches, stripes, socks, tuxedo), and the collar color from its collar token.
4. THE House_3D SHALL draw Wick as a round pale ghost-green body with a wobbly hem built from spheres, big kind eyes, a small smile and a lantern held in one stubby arm, with a small warm light in the lantern.
5. THE House_3D SHALL show the Avatar_Reactions idle, cheer, wince, shrug, zombified and celebrate and the Ghost_Guide expressions as poses made by object transforms only, with the timing of Requirement 14.7 and 14.8.
6. THE zombified variant on House_3D SHALL keep the skin tone and the mobility aid of the look unchanged, SHALL use the same pose and overlay for every skin tone (droopy arms, a goofy grin, a wobble), and SHALL show no wound, no blood and no gore.
7. WHEN the user changes a look, THE House_3D SHALL rebuild only the avatar of that member, in the house and in the 3D Creator_Preview, within one rendered frame and within 100 milliseconds.
8. THE House_3D SHALL build each Family_Avatar from at most 16 meshes and Wick from at most 12 meshes.
9. THE House_3D SHALL draw every skin tone, hair style and mobility aid with the same level of detail, and SHALL give a Survivor with a mobility aid the same reactions, size and role as any other Survivor, as Requirement 32.8 requires.
10. WHILE the Active_Renderer is 3D, THE House_3D SHALL draw the 3D Creator_Preview with the same avatar model code and the same look data as the Family_Avatar in the house, on a small stage of rounded primitives with a soft floor shadow and colors from the Design_Tokens, using the one WebGL renderer of Requirement 42.7.

### Requirement 44: 3D lighting, fog, sky and weather

**User Story:** As a player, I want real moonlight, warm lamps that go out and a sunrise in the 3D house, so that the night looks cinematic and tells me how it is going.

#### Acceptance Criteria

1. THE App SHALL compute the Lighting_State by a pure function of the current hour, the Dawn_Mix, whether the "Lights out" Event has been presented, the flashlight count of the Inventory, the Threat, the Fall_Hour and the Reduced_Motion_Preference, with no DOM access.
2. WHILE the Active_Renderer is 3D, THE House_3D SHALL light the scene with one cool moonlight directional light and one soft hemisphere or ambient light, with colors from the Design_Tokens.
3. WHILE the "Lights out" Event has not been presented, THE House_3D SHALL light each lamp and each candle of the house with a warm point light in the candle amber of the Design_Tokens, and SHALL show the house windows lit.
4. WHEN the "Lights out" Event is presented, THE House_3D SHALL turn off every warm point light of the house (lamps and candles) and show the house windows dark, for every Threat, for the rest of the night.
5. WHERE the Inventory holds at least one flashlight, WHEN the "Lights out" Event has been presented, THE House_3D SHALL show one spotlight in the flashlight yellow-white of the Design_Tokens that shines from the Family_Avatars into the focused room.
6. THE House_3D SHALL cast soft shadows from the moonlight only, with one shadow map of the size Requirement 47.3 sets, and THE point lights and the spotlight SHALL cast no shadow.
7. THE House_3D SHALL draw a light distance fog in a Design_Token color inside the 3D_Canvas.
8. WHEN the Dawn_Mix changes, THE House_3D SHALL set the sky color, the fog color and the moonlight color and intensity by interpolating between the night and the sunrise Design_Tokens with the Dawn_Mix.
9. WHEN the Household is Zombified, THE House_3D SHALL hold the Lighting_State at its value at the Fall_Hour.
10. THE House_3D SHALL draw each Weather_Effect of the Weather_Plan (Requirement 11.2 to 11.9) from primitives, with every Particle effect drawn as one instanced mesh, so that the drawn instance count summed over all effects stays within the Particle_Budget_3D (600 above 480 CSS pixels, 250 at 480 CSS pixels or less) as reduced by the Quality_Level of Requirement 56.
11. WHERE the Threat is a hurricane, a tornado or a flood, THE House_3D SHALL show Lightning_Events of 1 or 2 flashes that light the sky, the house and the ground together, within the limits of Requirements 13.6, 13.7 and 13.14.
12. WHILE the Reduced_Motion_Preference is set, THE House_3D SHALL draw only the still forms of Requirement 11.14, with 0 Particle instances, no sway, no flicker and no Lightning_Flash.
13. THE Lighting_State SHALL use warm colors only for the lamps, the candles, the lit windows, the flashlight, Wick's lantern and the sunrise and wildfire colors that the Art_Addendum allows.
14. WHILE the "Lights out" Event has been presented, THE Lighting_State SHALL set the hemisphere or ambient light intensity to at most 35 percent of its value before "Lights out" at the same hour and Dawn_Mix, and SHALL set the intensity of every warm house light (lamps and candles) to 0.
15. WHILE the "Lights out" Event has been presented, THE Lighting_State SHALL set the house windows to dark, and THE House_3D SHALL show the window panes in the dark-window Design_Token color.
16. WHERE the Inventory holds at least one flashlight, WHILE the "Lights out" Event has been presented, THE House_3D SHALL show the Flashlight_Beam: one cone mesh in the flashlight yellow-white of the Design_Tokens with a material opacity above 0 and at most 0.5, drawn with no depth write, together with the spotlight of criterion 5, both aimed at a target point on the floor or a wall of the focused room.
17. THE Flashlight_Beam SHALL add exactly one draw call, within the 150 draw calls of Requirement 47.1, and SHALL cast no shadow.
18. THE Scene_Mirror SHALL write `data-flashlight-beam` with the value `on` WHILE the Flashlight_Beam is shown and `off` otherwise, for both renderers, with `off` on the Simple_Stage.
19. WHEN the lights go out, THE App SHALL keep every text and control on its DOM panel with the contrast of Requirement 22.2 unchanged, because no text is drawn into the 3D_Canvas.
20. THE Stormy_Sky SHALL be clearly darker and greyer than the clear night sky: the relative luminance of `--scene-sky-night` divided by the relative luminance of `--scene-sky-storm` SHALL be at least 1.3, and the HSL saturation of `--scene-sky-storm` SHALL be at most one half of the HSL saturation of `--scene-sky-night`, as the unit test of Requirement 29.34 checks.

### Requirement 45: Camera and view drag

**User Story:** As a player, I want the camera to glide into each room and to let me turn the view a little, so that the house feels solid without making me lost or dizzy.

#### Acceptance Criteria

1. THE Camera_Rig SHALL look at House_3D from a fixed three-quarter base angle of 45 degrees yaw between the front and the side of the house and 30 degrees pitch down, with one target point and distance per Stage_Room given by a pure function of the room and the Scene_Panel aspect ratio.
2. THE camera target function SHALL frame the focused room as Requirement 3.5 requires, so that the room's bounding box projects completely inside the view for every aspect ratio from 0.4 to 3.
3. WHEN the focus changes from one Stage_Room to another, THE Camera_Rig SHALL move to the new target in 600 milliseconds or less on an ease-in-out curve, WHILE the Reduced_Motion_Preference is not set.
4. WHILE the Reduced_Motion_Preference is set, THE Camera_Rig SHALL cut to the new target at once.
5. WHERE the pointer is a mouse or a pen, WHEN the user drags on the 3D_Canvas by more than 8 CSS pixels, THE Camera_Rig SHALL turn the view with the drag, clamped by a pure function to the Drag_Limits (yaw at most 15 degrees and pitch at most 8 degrees either side of the base angle).
6. WHERE the pointer is touch, THE 3D_Canvas SHALL set `touch-action: pan-y`, THE Camera_Rig SHALL change only the yaw on a horizontal drag, and THE page SHALL keep scrolling on a vertical drag.
7. WHEN a View_Drag ends, THE Camera_Rig SHALL spring back to the base angle in 600 milliseconds or less.
8. WHILE the Reduced_Motion_Preference is set, THE Camera_Rig SHALL keep the base angle and SHALL ignore drags.
9. THE View_Drag SHALL be optional: no information, control, status or progress SHALL depend on it, and the game SHALL be completable without it.
10. WHEN a pointer press and release on the 3D_Canvas moves 8 CSS pixels or less and lands on a room or a Search_Spot that the current screen offers, THE App SHALL run the same action as the matching DOM button of Requirement 53.2.
11. WHEN the focus changes during a View_Drag, THE Camera_Rig SHALL end the drag and move to the new target.
12. WHEN a Screen_Shake runs on House_3D, THE Camera_Rig SHALL add the shake offset to the camera position without changing the target.

### Requirement 46: Render on demand, pixel ratio and visibility

**User Story:** As a player on a laptop or a phone, I want the 3D house to draw only when something changes, so that my battery and fan stay calm.

#### Acceptance Criteria

1. THE App SHALL implement the Render_Scheduler as a pure state machine in `src/sim` with the states `idle`, `once` and `running`, whose inputs are invalidate (a Scene_State change, a resize, a look change or a context change), animation start, animation end, ambient on, ambient off, hidden, visible, reduced motion on and reduced motion off, and whose output for each frame is whether to render and whether to request the next frame.
2. WHILE the scene is an Idle_Scene, THE House_3D SHALL render no frame, so that the Frame_Counter does not grow.
3. WHEN the Scene_State changes or the 3D_Canvas is resized, THE House_3D SHALL render at least one frame within 100 milliseconds.
4. WHILE a Camera_Pan, a View_Drag, a spring-back, a reaction, a Walk_In, a Star_Pop, a Screen_Shake or an Ambient_Loop runs, and the screen and the document are visible, THE House_3D SHALL render one frame per display frame from the single loop of Requirement 15.5.
5. WHEN 8 seconds pass with no Scene_State change and no pointer or keyboard input, THE House_3D SHALL pause the idle bob, sway, flicker and Turntable_Turn Ambient_Loops, and SHALL resume them at the next Scene_State change or input, while the weather Particles of the Night_Stage keep running.
6. WHEN the document becomes hidden or the screen that shows House_3D is hidden, THE House_3D SHALL stop rendering and request no frame, and WHEN both are visible again, THE House_3D SHALL render one frame and resume the running animations.
7. THE App SHALL set the renderer pixel ratio to the DPR_Cap through a pure function: at the Quality_Level `high`, the smaller of the device pixel ratio and 2 at viewport widths above 480 CSS pixels, and the smaller of the device pixel ratio and 1.5 at 480 CSS pixels or less; at the Quality_Levels `medium` and `low`, the smaller of the device pixel ratio and 1, as Requirement 56.4 states.
8. WHEN the viewport width crosses 480 CSS pixels or the device pixel ratio changes, THE App SHALL apply the new DPR_Cap and render one frame.
9. THE Scene_Mirror SHALL write the Frame_Counter as `data-frames` and the applied pixel ratio as `data-dpr`.
10. THE Render_Scheduler SHALL run the Turntable_Turn as an Ambient_Loop only WHILE a 3D Creator_Preview is visible and the Reduced_Motion_Preference is not set, SHALL pause it after the 8 seconds of criterion 5, and SHALL stop it WHEN the Creator_Card closes, the Character_Creator is hidden or the document is hidden.
11. WHEN a look control changes WHILE a 3D Creator_Preview is shown, THE House_3D SHALL render the Creator_Preview with the new look within one rendered frame and within 100 milliseconds, also WHILE the Turntable_Turn is paused or the Reduced_Motion_Preference is set.

### Requirement 47: 3D performance budget

**User Story:** As a player on a mid-range device, I want the 3D house to stay smooth and to load without delaying the start, so that the game feels polished.

#### Acceptance Criteria

1. WHILE the Active_Renderer is 3D, THE House_3D SHALL use at most 150 draw calls per rendered frame on every screen and for every Threat.
2. WHILE the Active_Renderer is 3D, THE House_3D SHALL draw at most 150,000 triangles per rendered frame.
3. THE House_3D SHALL use at most one shadow-casting light, with a shadow map of at most 2048 by 2048 at viewport widths above 480 CSS pixels and at most 1024 by 1024 at 480 CSS pixels or less at the Quality_Level `high`, and with the smaller shadow settings of Requirement 56.4 at the lower Quality_Levels.
4. THE House_3D SHALL use at most 8 point lights, 1 spotlight, 1 directional light and 1 hemisphere or ambient light at a time.
5. THE House_3D SHALL draw the Particles of one Weather_Effect with one instanced mesh, with the drawn instances of all effects within the Particle_Budget_3D (600 above 480 CSS pixels and 250 at 480 CSS pixels or less at the Quality_Level `high`, and half of that at the Quality_Levels `medium` and `low`).
6. THE Scene_Mirror SHALL write the draw calls, the triangles and the drawn Particle instances of the last rendered frame as `data-draw-calls`, `data-triangles` and `data-particles`.
7. WHEN `npm run build` runs, a size check script in `scripts/` that runs after `vite build` SHALL log the name and the gzip size of the Three_Chunk, against a target of 300 kB or less after gzip, and THE Three_Chunk size SHALL not fail the build.
8. THE size check script SHALL fail the build with a message that names the main entry chunk WHEN the main entry chunk contains three.js code.
9. THE App SHALL start the request for the Three_Chunk only after the Title_Screen heading, text and enabled Start button are rendered, SHALL mark that moment with the performance mark `title-interactive`, and SHALL show the Simple_Stage house on the Title_Screen until House_3D is ready, then show House_3D with no shift of any text or control.
10. WHEN the user activates the Start button before the Three_Chunk is ready, THE App SHALL show the Character_Creator at once with the Simple_Stage picture, and SHALL show House_3D WHEN the Three_Chunk is ready.
11. WHILE the Active_Renderer is Simple, THE App SHALL make no request for the Three_Chunk.
12. WHILE the Active_Renderer is Simple, THE Simple_Stage SHALL keep the earlier SVG budget: at most 1200 SVG elements for the house picture, at most 120 animated elements, animation of `transform` and `opacity` only, no Particles and at most one `requestAnimationFrame` loop.
13. THE frame-time limits of Requirements 15.6 and 15.7 SHALL be measured by the Perf_Test in a headed Chromium on the Baseline_GPU, and THE Perf_Test SHALL read both Renderer_Strings (`UNMASKED_RENDERER_WEBGL` through `WEBGL_debug_renderer_info`, and `RENDERER`) of each GPU run and record them, as Requirements 15.16 to 15.18 state.
14. IF a Renderer_String that the Perf_Test reads names a software renderer (SwiftShader or llvmpipe), THEN THE Perf_Test SHALL fail with a message that no GPU was used, and the failure SHALL follow Requirement 15.15.
15. IF a limit of criteria 1 to 5 is exceeded, THEN THE implementer SHALL merge geometry, lower the Particle count or simplify the scene until the limit holds, and SHALL record the measured values and the change in `docs/progress-log.md`.
16. IF the Three_Chunk is larger than 300 kB after gzip, THEN THE size check script SHALL log a warning that names the chunk, its size and the 300 kB target and SHALL let the build pass, and THE implementer SHALL record a note in `docs/blockers.md` with the size and continue the work.
17. WHEN the 3D_Proof is built and WHEN a Delivery_Group is complete, THE implementer SHALL record the gzip size of the Three_Chunk that the size check script logged in `docs/progress-log.md`.
18. WHILE a 3D Creator_Preview is shown, THE House_3D SHALL keep the house and the Creator_Preview together within the limits of criteria 1 to 4, so that the Creator_Preview adds no second shadow-casting light and no light beyond criterion 4.

### Requirement 48: Graphics setting and Simple fallback

**User Story:** As a player on a slow device or a browser without WebGL, I want a Simple graphics mode that keeps the whole game, so that I can always play.

#### Acceptance Criteria

1. THE App SHALL show the Graphics_Setting in every settings panel of the App as a radio group named "Graphics" with the options "3D" and "Simple", each with visible text and operable by keyboard.
2. WHEN the user picks an option of the Graphics_Setting, THE App SHALL save it in Storage as `settings.graphics` with the value `3d` or `simple`, and SHALL switch the Active_Renderer within 1 second without a reload.
3. WHEN the Active_Renderer switches, THE App SHALL keep the Household, the Inventory, the Plan, the Threat, the current screen and card, the Survival_Meter, the Decision_Answers, the hunt mode and step and the Hunt_Answers unchanged, and SHALL keep keyboard focus on the control that had it.
4. WHEN the saved state has no `settings.graphics`, THE App SHALL use 3D WHERE WebGL_Support is true and Simple WHERE WebGL_Support is false, and SHALL write no `settings.graphics` until the user picks an option.
5. THE state validator SHALL accept a missing `settings.graphics` and the values `3d` and `simple`, SHALL report any other value with the path `settings.graphics` and the problem code `range`, and SHALL keep STATE_VERSION 2.
6. WHEN the user exports the state, THE State_Export SHALL hold `settings.graphics` WHERE it is set, and WHEN the user imports it, THE App SHALL restore it, and WHEN the user confirms delete-all-data, THE App SHALL remove it.
7. IF WebGL_Support is false, THEN THE App SHALL use the Simple_Stage, SHALL disable the "3D" option, and SHALL show the text "3D graphics are not available on this device." next to the Graphics_Setting.
8. IF the Three_Chunk fails to load or the House_3D renderer cannot be created, THEN THE App SHALL use the Simple_Stage for the rest of the page session, SHALL keep all state, and SHALL announce "Switched to Simple graphics." once in the polite live region.
9. WHILE the Active_Renderer is Simple, THE App SHALL show the Simple_Stage wherever the House_View appears, and every Event_Card, Decision_Card, Flashlight_Moment, Go_Bag_Game, Supplies_Hunt step, Family_Meeting, Shopping_List, Finale and Result screen SHALL stay fully playable.
10. THE Simple_Stage SHALL carry the fixes of Requirements 1, 4, 5 and 6, the Props of Requirement 2, the Timeline_Track, the Cast_Strip with the 2D SVG avatars that show the saved look, the weather text and still weather forms of Requirement 52.4, the lit and dark windows of Requirement 13.4, and the Item_Props and Missing_Outlines of Requirement 41.
11. WHEN the user changes the Graphics_Setting, THE App SHALL announce the new value ("Graphics: 3D" or "Graphics: Simple") once in the polite live region.
12. THE Reduced_Motion_Preference SHALL not change the Active_Renderer.

### Requirement 49: WebGL context loss

**User Story:** As a player, I want the game to keep going if the graphics driver drops the 3D view, so that I never lose my night.

#### Acceptance Criteria

1. WHEN a Context_Loss occurs, THE App SHALL switch the Active_Renderer to Simple within 1 second, SHALL keep every value that Requirement 48.3 lists, and SHALL neither reload the page nor restart the night.
2. WHEN the first Context_Loss of a page session occurs, THE App SHALL announce "3D graphics stopped. Switched to Simple graphics." once in the polite live region, and SHALL announce nothing for any later Context_Loss in the same page session.
3. WHEN a Context_Loss occurs, THE App SHALL leave the saved `settings.graphics` unchanged.
4. WHEN a `webglcontextrestored` event occurs, THE App SHALL stay on the Simple_Stage for the rest of the page session and SHALL release the old House_3D resources.
5. WHEN the user picks "3D" in the Graphics_Setting after a Context_Loss, THE App SHALL create a new House_3D with a new 3D_Canvas and switch back to 3D, and IF that creation fails, THEN THE App SHALL stay on the Simple_Stage as Requirement 48.8 states.
6. WHEN a Context_Loss occurs, THE Scene_Mirror SHALL write `data-renderer="simple"` and `data-context-lost="true"`.

### Requirement 50: Scene mirror

**User Story:** As a maintainer, I want the scene state written into the DOM, so that tests can check the 3D house without reading pixels or needing a GPU.

#### Acceptance Criteria

1. THE App SHALL compute the Scene_State by a pure function in `src/sim` of the Household with its looks, the Inventory, the Threat, the current screen and card, the open Creator_Card, the hour, the presented Events, the Fall_Hour, the Reduced_Motion_Preference and the viewport width class, with no DOM access.
2. THE House_3D and the Simple_Stage SHALL draw only from the Scene_State, and THE Scene_Mirror SHALL be written from the same Scene_State value in the same update, so that the Scene_Mirror equals the state the renderer draws.
3. THE Scene_Mirror SHALL be one element with the id `scene-mirror` and the test id `scene-mirror`, with the `hidden` attribute and `aria-hidden="true"`, outside the tab order, present on every screen that shows the House_View.
4. THE Scene_Mirror root SHALL carry `data-renderer` (`3d`, `simple`, or `iso` on the Isometric_Track), `data-room`, `data-weather` (the sorted Weather_Effect ids separated by spaces), `data-windows` and `data-far-windows` (`lit` or `dark`), `data-lights` (`on` or `off`), `data-flashlight` (`on` or `off`), `data-dawn-mix` and `data-water-level` (two decimals), `data-camera` (`moving` or `still`), `data-motion` (`full` or `reduced`), `data-particles`, `data-shake-count`, `data-frames`, `data-draw-calls`, `data-triangles`, `data-dpr` and `data-context-lost`.
5. THE Scene_Mirror SHALL hold one child per Stage_Room with `data-room` and one element per Prop inside it with `data-prop`, one element per Item_Prop and Missing_Outline with `data-item`, `data-spot` and `data-held`, one element per Family_Avatar with `data-member` (the member id), `data-reaction` and the `data-look-*` attributes of Requirement 32.5, and one element for Wick with `data-expression`.
6. THE Scene_Mirror serializer and its parser SHALL be pure functions, and parsing the serialized Scene_State SHALL give a Scene_State equal to the original (round trip).
7. WHILE the Active_Renderer is Simple, THE Scene_Mirror SHALL write `0` for `data-frames`, `data-draw-calls` and `data-triangles`.
8. WHEN the Scene_State changes, THE Scene_Mirror SHALL update in the same animation frame as the House_View, and THE render counters SHALL update after each rendered frame.
9. THE Scene_Mirror SHALL hold no typed name, so that it holds the member ids only.
10. THE Scene_Mirror and the 3D_Canvas SHALL be hidden in print media.
11. WHILE a Creator_Card is open, THE Scene_Mirror SHALL hold one element with `data-preview` (the member id), `data-preview-renderer` (`3d` or `simple`), the `data-look-*` attributes of Requirement 32.5 for the look the Creator_Preview shows, and `data-turntable` (`turning`, `paused` or `still`), and SHALL hold no such element WHILE no Creator_Card is open.
12. THE Scene_Mirror root SHALL also carry `data-lifted-walls` (Requirement 42.16), `data-flashlight-beam` (`on` or `off`, Requirement 44.18) and `data-quality` (`high`, `medium`, `low` or `simple`, Requirement 56.10), and THE Scene_Mirror serializer and parser of criterion 6 SHALL round-trip these attributes.

### Requirement 51: Checkpoint and 3D proof

**User Story:** As the owner, I want to see a small 3D proof on a preview link before the team commits to 3D, so that I can choose 3D or the isometric drawing with real evidence.

#### Acceptance Criteria

1. THE tasks SHALL deliver Group 1a first: the pinning tests of Requirement 20, then the 3D_Proof, then its Draft_Deploy, and then the stop of criterion 8, before any other task of this spec.
2. THE 3D_Proof SHALL show House_3D with all eight Stage_Rooms and the Props of Requirement 2, one Family_Avatar with a fixed sample Survivor_Look that differs from the Default_Look and has the `curly` hair style, the `glasses` accessory and the `wheelchair` mobility aid, Wick, a Camera_Pan between the kitchen and the garage, the lights going out (warm point lights off, windows dark and the flashlight spotlight on), and the "Rain and lightning" demo of criteria 12 to 14 (hurricane rain and one Lightning_Flash event).
3. THE 3D_Proof SHALL be a proof screen reachable at the URL `/?proof=3d`, with the DOM buttons "Go to the kitchen", "Go to the garage", "Lights out" (and "Lights on" after it) and "Rain and lightning", and THE App SHALL keep its existing flow, screens and tests unchanged WHEN the query is absent.
4. THE 3D_Proof SHALL load three.js only as the Three_Chunk, SHALL write the Scene_Mirror attributes `data-renderer`, `data-room`, `data-lights`, `data-windows`, `data-flashlight`, `data-weather`, `data-particles`, `data-motion`, `data-frames`, `data-draw-calls` and `data-triangles`, the proof-only attribute `data-lightning-count` (the number of Lightning_Flash flashes shown since the "Rain and lightning" button was last activated), and the room and Prop entries, SHALL keep the 3D_Canvas `aria-hidden="true"`, SHALL cut at once under the Reduced_Motion_Preference, and SHALL show the text of Requirement 48.7 WHEN WebGL_Support is false.
5. THE Group 1a tasks SHALL add three.js and `@types/three` and the documentation of Requirement 54.
6. WHEN the 3D_Proof is built, THE project SHALL pass `npm run build`, `npm test` and `npm run test:e2e` with 0 failed and 0 skipped tests, including an end-to-end test of the 3D_Proof that reads the Scene_Mirror in the `chromium-3d` project and checks the fallback text in the default project.
7. WHEN the gate of criterion 6 passes, THE implementer SHALL make a Draft_Deploy with `netlify deploy --build` without `--prod`, SHALL verify that the draft URL answers with HTTP 200, SHALL leave the Live_Site unchanged, and SHALL record the date, the draft URL, the draw calls, the triangles, the drawn rain Particle count of the "Rain and lightning" demo and the gzip size of the Three_Chunk (Requirement 47.17) in `docs/progress-log.md`.
8. WHEN the Draft_Deploy is recorded, THE implementer SHALL give the draft URL to the owner and SHALL stop, and no task of Group 1b or later SHALL start until the owner states the Checkpoint decision.
9. WHEN the owner states the decision, THE implementer SHALL record it with its date in `docs/progress-log.md`.
10. WHERE the owner chooses the 3D_Track, THE tasks SHALL continue with Group 1b and the 3D_Track requirements, and THE proof screen SHALL be removed in Group 2 once House_3D runs on the real screens.
11. WHERE the owner chooses the Isometric_Track, THE tasks SHALL apply Requirement 31 and Requirements 29.28 and 29.29, SHALL drop Requirements 42 to 49 and the 3D parts of Requirements 53 to 55, SHALL add no Graphics_Setting, and SHALL run the removals of Requirement 31.7 as the first task of Group 1b.
12. WHILE the Reduced_Motion_Preference is not set, WHEN the user activates the "Rain and lightning" button, THE 3D_Proof SHALL show the hurricane rain of Requirement 11.2 as one instanced mesh with its drawn instances within the Particle_Budget_3D (Requirement 44.10), and one Lightning_Event of 1 or 2 flashes that lights the sky, the house and the ground, within the limits of Requirements 13.6, 13.7 and 13.14, so that no more than 3 flashes occur in any one second, and THE 3D_Proof SHALL follow the Particle_Budget_3D and the lightning rules of the Checkpoint_Fixes until Group 2 removes it.
13. WHILE the Reduced_Motion_Preference is set, WHEN the user activates the "Rain and lightning" button, THE 3D_Proof SHALL show the still stormy sky with 0 rain Particles and no Lightning_Flash, and SHALL show the visible text "Lightning is off because reduced motion is on." from the I18n_Catalog.
14. THE end-to-end test of criterion 6 SHALL verify the "Rain and lightning" button in the `chromium-3d` project by reading the Scene_Mirror: with full motion, `data-weather` names the rain effect, `data-particles` is above 0 and within the Particle_Budget_3D at 1280 and 390 CSS pixels, and `data-lightning-count` reaches 1 or 2 and never exceeds 2; under the Reduced_Motion_Preference, `data-particles` is 0, `data-lightning-count` stays 0 and the text of criterion 13 is visible.

### Requirement 52: Renderer scope

**User Story:** As a maintainer, I want to know which criteria apply to the 3D house, to the Simple stage or to both, so that each renderer is built and tested to the right rules.

#### Acceptance Criteria

1. THE criteria of Requirements 1, 4, 5, 6, 8, 9, 10, 12, 14, 16 to 30, 33 to 41 and 50 SHALL apply to both renderers, with the per-renderer forms that their wording names.
2. THE criteria of Requirement 2 and of Requirement 3 SHALL apply to both renderers, with the per-renderer forms of criteria 2.1, 2.13, 2.14, 2.16, 3.1, 3.3 and 3.4.
3. THE criteria of Requirement 7 SHALL apply to both renderers, and the House_3D part of criterion 7.2 SHALL apply only WHILE the Active_Renderer is 3D.
4. THE criteria 1, 10, 11, 13, 15, 16 and 18 of Requirement 11 SHALL apply to both renderers, criteria 2 to 9, 12 and 14 SHALL apply to House_3D (through Requirement 44) and to the Isometric_House, and WHILE the Active_Renderer is Simple, THE Simple_Stage SHALL show for its Threat only the still forms of criterion 11.14 and the blazing sun, as still SVG with no Particles.
5. THE criteria 1, 4, 5, 9, 10, 11, 12 and 13 of Requirement 13 SHALL apply to both renderers, and criteria 2, 3, 6, 7 and 8 SHALL apply to House_3D (through Requirement 44) and to the Isometric_House only.
6. THE criteria of Requirement 15 SHALL apply to both renderers, with criteria 6 to 8 measured as they state and with Requirement 47.12 as the Simple_Stage budget.
7. THE criteria of Requirement 32 SHALL apply to both renderers, with the per-renderer forms of criteria 32.1 to 32.3, 32.5, 32.9 and 32.10.
8. THE criteria of Requirements 42 to 47, 49 and 56 SHALL apply to House_3D only, except criterion 47.12, which applies to the Simple_Stage, criteria 47.9 to 47.11, which apply to the loading of the Three_Chunk, and criteria 42.16, 44.18 and 56.10, which also state the Scene_Mirror value under Simple.
9. THE criteria of Requirements 48, 51, 53, 54, 55, 57 and 58 SHALL apply to the 3D_Track, for the renderers that their wording names.
10. THE criteria of Requirement 31 and Requirements 29.28 and 29.29 SHALL apply only on the Isometric_Track.
11. WHERE the Isometric_Track is chosen, THE per-renderer forms that name the Isometric_Track or the Isometric_House SHALL apply, the criteria that name only House_3D or the Simple_Stage SHALL not apply, and THE Scene_Mirror SHALL write `data-renderer="iso"`.
12. WHEN a task changes the House_View, THE Review_Pass of Requirement 25 SHALL take the screenshots of each changed state with both renderers on the 3D_Track.
13. THE Creator_Preview criteria (Requirements 33.5 and 33.17 to 33.22, 43.7, 43.10, 46.10, 46.11, 47.18, 50.11 and 53.8) SHALL apply per renderer: the 3D Creator_Preview on the turntable stage WHILE the Active_Renderer is 3D, the 2D SVG Creator_Preview WHILE the Active_Renderer is Simple or on the Isometric_Track, and the 2D SVG Share_Card for both renderers.

### Requirement 53: 3D accessibility, tokens and print

**User Story:** As a player who uses a keyboard or a screen reader, I want the 3D view to be pure decoration over a complete DOM game, so that I never need to see or click the 3D picture.

#### Acceptance Criteria

1. THE 3D_Canvas SHALL carry `aria-hidden="true"` and `role="presentation"`, SHALL have no `tabindex`, and SHALL hold no fallback content that a screen reader reads.
2. THE App SHALL give every room and every Search_Spot that the 3D_Canvas lets the user click a matching real DOM button with an accessible name, in a room list and a spot list outside the 3D_Canvas, so that the whole game works by keyboard and screen reader without the 3D_Canvas, and the same lists SHALL serve the Simple_Stage.
3. THE App SHALL show every card, text, status and control in the DOM above the 3D_Canvas on solid panels that meet the contrast of Requirement 22.2, and SHALL draw no text into the 3D_Canvas.
4. THE geometry sizes and positions, the camera angles and distances, the light intensities, the shadow map sizes and the instance counts of House_3D SHALL be exempt from the Design_Token rule of Requirement 22.7 and SHALL live as named constants in one module under `src/ui/three/`, and every House_3D color SHALL come from the Design_Tokens.
5. THE 3D_Canvas SHALL sit below the Card_Panel, every text and every control in the stacking order, and SHALL receive no pointer event inside the area of the Card_Panel or of any control.
6. WHEN a canvas pick of Requirement 45.10 runs an action, THE App SHALL move keyboard focus and announce the result as the matching DOM button does.
7. THE App SHALL state the lights, the windows, the weather and the items of the focused room in visible text for both renderers, as Requirements 11.16, 13.4 and 41.7 require, so that no information lives only in the 3D picture.
8. THE Creator_Preview SHALL be decorative for both renderers (the 3D Creator_Preview through the `aria-hidden="true"` 3D_Canvas, the 2D SVG Creator_Preview with `aria-hidden="true"` and an empty text alternative), and THE Creator_Card SHALL show the look description of Requirement 34.16 as visible text next to the Creator_Preview, updated with every look change, so that the look is never shown only in the picture.

### Requirement 54: three.js dependency, documentation and privacy

**User Story:** As a maintainer and a contest entrant, I want the one new library pinned, credited and served from our own site, so that the entry stays honest, private and reproducible.

#### Acceptance Criteria

1. THE project SHALL add `three` (three.js, MIT license) as the only new runtime dependency in the `dependencies` of `package.json`, pinned to one exact version with no range prefix, and SHALL add `@types/three` as a devDependency pinned to the exact version that matches it.
2. THE App SHALL load three.js only by dynamic `import()` into the Three_Chunk, bundled by Vite and served from the App's own origin, with no CDN, no import map to another origin and no download at run time.
3. THE House_3D SHALL use only the three.js core and the addons that ship inside the `three` package.
4. THE project SHALL update `.kiro/steering/tech.md` so that its allowed dependencies list `three` (exact version, MIT, the only runtime dependency, imported only under `src/ui/three/`, loaded as the Three_Chunk) and `@types/three`, and so that its npm scripts list `npm run test:perf` with a note that it runs headed on the real GPU outside the 0-failed gate.
5. THE project SHALL record three.js and `@types/three` in `docs/progress-log.md` with name, version, license, reason and the gzip size of the Three_Chunk.
6. THE project SHALL list three.js in the Asset_Record (`docs/assets.md`) with name, authors ("three.js authors"), license (MIT) and source URL, together with the statement that all 3D art is built in code with no models or textures.
7. THE project SHALL credit three.js in `README.md` with its MIT license and copyright notice, and SHALL document `npm run test:perf` there.
8. THE House_3D SHALL make no network request, so that the only new request of the 3D_Track is the own-origin request for the Three_Chunk, and THE existing privacy and network end-to-end tests SHALL pass in the `chromium` and `chromium-3d` projects, and the own-origin request check of the `webkit-3d` smoke tests SHALL pass in the `webkit-3d` project.

### Requirement 55: Tests for the 3D track

**User Story:** As a maintainer, I want the pure 3D rules tested by properties and the renderers tested end to end without needing a GPU, so that the 3D track can ship with the same confidence as the rest.

#### Acceptance Criteria

1. THE test suite SHALL include fast-check properties, each run for at least 100 generated cases, for these pure modules in `src/sim`: (a) the camera target of every Stage_Room frames the room's bounding box completely for every aspect ratio from 0.4 to 3 and is the same for the same input; (b) the drag clamp keeps yaw within 15 degrees and pitch within 8 degrees of the base, is idempotent, and returns the base angle for a zero drag; (c) the DPR_Cap equals the smaller of the device pixel ratio and the cap of the width, is at most 2, is at most 1.5 at widths of 480 CSS pixels or less, and is nondecreasing in the device pixel ratio; (d) for any input sequence, the Render_Scheduler renders no frame while idle or hidden, renders at least one frame after an invalidate while visible, and never runs continuously from an Ambient_Loop while reduced motion is on; (e) the Lighting_State has the warm house lights on exactly WHEN "Lights out" has not been presented, the flashlight on exactly WHEN "Lights out" has been presented and the Inventory holds at least one flashlight, sky and light colors that move monotonically with the Dawn_Mix, a value held at the Fall_Hour, and no Lightning_Flash under reduced motion; (f) the Particle count for every Threat, renderer, width, Quality_Level and reduced-motion flag stays within the Particle_Budget of that renderer (the Particle_Budget_3D for House_3D, halved at the Quality_Levels `medium` and `low`, and the Particle_Budget_Simple otherwise) and is 0 under reduced motion; (g) the Scene_State is the same for the same game state, its items held and missing equal the stage item props of Requirement 29.32, and parsing the serialized Scene_Mirror gives an equal Scene_State; (h) the Active_Renderer function returns Simple whenever WebGL_Support is false or a Context_Loss occurred, returns Simple for the Renderer_Choice `simple`, and returns 3D for a missing Renderer_Choice exactly WHEN WebGL_Support is true; (i) exporting and then importing a state with any valid `settings.graphics` gives an equal state.
2. THE test suite SHALL include unit tests that the size check script of Requirements 47.7, 47.8 and 47.16 fails on a main chunk that contains three.js, logs the gzip size of the Three_Chunk on every run, and logs a warning that names the chunk, its size and the 300 kB target while still passing on a Three_Chunk above 300 kB after gzip, and that the layers test of Requirement 27.6 finds `three` imported only under `src/ui/three/`.
3. THE `playwright.config.ts` SHALL define three projects: the default project `chromium`, which launches Chromium with WebGL turned off (`--disable-webgl` and `--disable-3d-apis`) so that every existing spec runs on the Simple_Stage with the fallback active in headless CI; the project `chromium-3d`, which runs only `tests/e2e/3d/**` with WebGL through software rendering (SwiftShader with `--enable-unsafe-swiftshader`), reads only the Scene_Mirror and the DOM, and makes no pixel comparison; and the project `webkit-3d` of criterion 11; all three projects SHALL run in `npm run test:e2e` and in the 0-failed gate.
4. THE `chromium-3d` end-to-end tests SHALL verify: that the 3D_Canvas carries `aria-hidden="true"`; that the Three_Chunk request starts after the `title-interactive` mark; that the Start button leads to the Character_Creator while the Three_Chunk is held back by 3 seconds with `page.route`; that the Graphics_Setting survives a reload for both values and that no Three_Chunk request happens under Simple; that a Context_Loss forced through `WEBGL_lose_context` switches `data-renderer` to `simple` with one announcement while the night continues with the same card and Survival_Meter, that a restore keeps Simple, and that picking 3D returns to `3d`; that the draw calls, triangles and Particles of the Scene_Mirror stay within Requirement 47 for every Threat at 1280 and 390 CSS pixels; that the Frame_Counter does not grow over 2 seconds on an Idle_Scene under reduced motion, on the Supplies_Hunt after 9 seconds without input, and while the page is hidden; that `data-dpr` is 2 at 1280 and 1.5 at 390 CSS pixels with a device scale factor of 3; that the automated accessibility scans of the Title_Screen, the Character_Creator, a Night_Stage Event_Card and a Decision_Card before and after the answer produce zero violations; and that a full night makes only own-origin requests.
5. THE default-project end-to-end tests SHALL verify without WebGL that the Scene_Mirror reads `data-renderer="simple"`, that the Graphics_Setting shows the text of Requirement 48.7 with the "3D" option disabled, that no Three_Chunk request happens, and that a whole night (every card, the decisions, the Flashlight_Moment, the Go_Bag_Game and the Finale), the Supplies_Hunt, the Family_Meeting and the Shopping_List can be played to the end.
6. THE project SHALL keep every existing end-to-end spec unchanged for the renderer change, because the default project runs them on the Simple_Stage, and SHALL record the two projects and the new files under `tests/e2e/3d/` in `docs/progress-log.md`.
7. THE Perf_Test SHALL stay outside both end-to-end projects, as Requirement 15.13 states.
8. THE `chromium-3d` end-to-end tests SHALL verify the 3D Creator_Preview: that the Scene_Mirror preview element of Requirement 50.11 reads `data-preview-renderer="3d"` and the `data-look-*` values of the chosen look within 100 milliseconds after each look control change, and that `data-frames` grows after the change; that the page holds exactly one canvas with a WebGL context while the Creator_Preview and House_3D are both shown; that `data-turntable` reads `turning` with full motion, `paused` after 9 seconds without input, and `still` under the Reduced_Motion_Preference, with a Frame_Counter that does not grow over 2 seconds while `paused` or `still` without a state change; and that the visible look text of Requirement 53.8 matches the chosen look.
9. THE default-project end-to-end tests SHALL verify that the Creator_Preview without WebGL is the 2D SVG avatar, that the Scene_Mirror preview element reads `data-preview-renderer="simple"` with the chosen look, and that the Share_Card avatars are 2D SVG in both end-to-end projects.
10. THE test suite SHALL include a fast-check property, run for at least 100 generated input sequences, that the Render_Scheduler runs the Turntable_Turn only WHILE a 3D Creator_Preview is visible, the document is visible and the Reduced_Motion_Preference is not set, and renders at least one frame after every look change while the Creator_Preview is visible.
11. THE `playwright.config.ts` SHALL define the project `webkit-3d`, which runs in the Playwright WebKit browser, with 1 worker, the specs under `tests/e2e/3d/` whose title carries the tag `@webkit-smoke`, and which reads only the Scene_Mirror and the DOM and makes no pixel comparison; the tagged subset SHALL hold at least one test each for the rooms and Props in the Scene_Mirror, lights out with the Flashlight_Beam, weather Particles within the Particle_Budget, the reduced-motion still state, and own-origin requests only.
12. WHEN a `webkit-3d` test runs, THE test SHALL read `data-renderer` from the Scene_Mirror and SHALL verify the 3D path WHERE the page reports WebGL_Support true, and the Simple fallback path (the text of Requirement 48.7, `data-renderer="simple"`, `data-quality="simple"`, no Three_Chunk request) WHERE the page reports WebGL_Support false, SHALL record the path that ran as a Playwright test annotation `renderer-path` with the value `3d` or `simple`, and SHALL never skip, so that the project passes the 0-failed and 0-skipped gate on Windows with or without WebGL2 in WebKit.
13. WHEN the `webkit-3d` project first runs on Lane A, THE implementer SHALL record in `docs/progress-log.md` which `renderer-path` each tagged test took.
14. THE `chromium-3d` and `webkit-3d` projects SHALL set the Quality_Hold to `high` by an init script in every test except the adaptive quality tests of criterion 15, so that a slow software renderer never changes the budgets those tests read.
15. THE `chromium-3d` end-to-end tests SHALL verify adaptive quality through the Quality_Hold synthetic frame time: a synthetic frame time of 30 milliseconds steps `data-quality` from `high` to `medium` and then `low`; a synthetic frame time of 45 milliseconds then switches `data-renderer` to `simple` with `data-quality="simple"`, one polite announcement of the I18n_Catalog message of Requirement 56.7 and the "Try 3D again" button, with the same card and Survival_Meter; activating "Try 3D again" with no synthetic frame time returns `data-quality` to `high` and `data-renderer` to `3d`; and a synthetic frame time of 10 milliseconds keeps `high`.
16. THE `chromium-3d` end-to-end tests SHALL verify that the garage in focus gives a `data-lifted-walls` value that names the garage's outside right wall, and that lights out with a flashlight gives `data-flashlight-beam="on"` and a `data-draw-calls` value of at most 150.
17. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, of the Quality_Controller of Requirement 56: it never returns a level above the current level, returns the current level WHEN the 95th percentile of the Frame_Samples is 25 milliseconds or less, returns the current level WHEN the Warm_Up_Window holds fewer than 20 samples, steps `high` to `medium` and `medium` to `low` WHEN the 95th percentile is above 25 milliseconds, steps `low` to `simple` exactly WHEN the 95th percentile is above 40 milliseconds, never returns a level below `simple`, keeps `simple` at `simple`, and returns the same level for the same inputs.
18. THE test suite SHALL include a fast-check property, run for at least 100 generated inputs, that the Lighting_State after "Lights out" has a hemisphere or ambient intensity of at most 35 percent of the Lighting_State before "Lights out" at the same hour, Dawn_Mix and Threat, every warm house light at intensity 0, the windows dark, and the Flashlight_Beam on exactly WHEN the Inventory holds at least one flashlight.
19. THE test suite SHALL include a fast-check property, run for at least 100 generated aspect ratios from 0.4 to 3 for every Stage_Room, of the Cutaway rules of Requirements 42.13 and 42.14, and a unit test that the garage Cutaway lifts the garage's outside right wall.
20. THE test suite SHALL include a fast-check property, run for at least 100 generated cases, that the Lighting_State during a Lightning_Flash raises the hemisphere or ambient intensity to at most 3 times its value before the flash, has no Lightning_Flash under reduced motion, and returns to the Lighting_State without the flash when the Lightning_Event ends.

### Requirement 56: Adaptive quality

**User Story:** As a player on an ordinary laptop, I want the 3D house to lower its own quality when it runs slow, and to fall back to Simple graphics if it is still too slow, so that the game stays smooth without me changing settings.

#### Acceptance Criteria

1. THE App SHALL define the Quality_Levels in this order from highest to lowest: `high`, `medium`, `low` and `simple`.
2. THE App SHALL compute the next Quality_Level by the Quality_Controller, a pure function in `src/sim` with no DOM access, whose inputs are the Frame_Samples of one Warm_Up_Window and the current Quality_Level, and whose output is the next Quality_Level.
3. THE Quality_Controller SHALL return the current level WHEN the Warm_Up_Window holds fewer than 20 Frame_Samples or the 95th percentile of the Frame_Samples is 25 milliseconds or less, SHALL return `medium` from `high` and `low` from `medium` WHEN the 95th percentile is above 25 milliseconds, SHALL return `simple` from `low` WHEN the 95th percentile is above 40 milliseconds and `low` otherwise, SHALL return `simple` from `simple`, and SHALL never return a level higher than the current level.
4. THE House_3D SHALL apply each Quality_Level as follows: at `high`, the DPR_Cap of Requirement 46.7, the shadow map of Requirement 47.3 and the full Particle_Budget_3D; at `medium`, a device pixel ratio of at most 1, a shadow map of at most 1024 by 1024, half of the Particle_Budget_3D (300 above 480 CSS pixels and 125 at 480 CSS pixels or less) and no shadow from any point light or the spotlight; at `low`, everything of `medium` and no shadow-casting light at all; and at `simple`, the Simple_Stage.
5. WHEN House_3D starts rendering in a page session, WHEN the user activates "Try 3D again", and WHEN the user picks "3D" in the Graphics_Setting while the Active_Renderer is Simple, THE App SHALL set the Quality_Level to `high` and SHALL open a Warm_Up_Window.
6. WHILE a Warm_Up_Window is open, THE App SHALL add to it only the Frame_Samples of frames that House_3D actually rendered while the Render_Scheduler was in the state `running` and the document was visible, SHALL add no interval across an idle gap or a hidden period, and SHALL start no animation, Camera_Pan or frame for the purpose of measuring.
7. WHEN a Warm_Up_Window holds Frame_Samples that add up to at least 3 seconds and number at least 20, THE App SHALL close it, apply the Quality_Level that the Quality_Controller returns within one animation frame, render one frame, and open a new Warm_Up_Window WHEN the level changed to `medium` or `low`, and SHALL stop measuring for the rest of the page session WHEN the level stayed the same.
8. WHEN the Quality_Controller returns `simple`, THE App SHALL switch the Active_Renderer to Simple within 1 second, SHALL announce the I18n_Catalog message "3D graphics were too slow on this device. Switched to Simple graphics." once in the polite live region for that switch, and SHALL show a button "Try 3D again" next to the Graphics_Setting and in the status area of the Scene_Panel.
9. WHILE the Active_Renderer is Simple because the Quality_Controller returned `simple`, THE Graphics_Setting SHALL keep the saved Renderer_Choice selected and SHALL show the text "Running Simple graphics because 3D was too slow." from the I18n_Catalog next to it.
10. THE Scene_Mirror SHALL write the current Quality_Level as `data-quality`, with `simple` WHILE the Active_Renderer is Simple for any reason.
11. WHEN the Quality_Level changes, THE App SHALL keep every value that Requirement 48.3 lists unchanged, SHALL keep keyboard focus on the control that had it (or, WHERE that control is the "Try 3D again" button that is then hidden, SHALL move focus to the heading of the current screen), SHALL leave `settings.graphics` unchanged, and SHALL announce no change to `medium` or `low`.
12. THE Quality_Level SHALL be session-only: THE App SHALL never write it to Storage or a State_Export, and a reload SHALL start at `high`.
13. WHERE the `sessionStorage` key `zr-quality-test` holds a valid JSON object, THE App SHALL apply the Quality_Hold: the field `hold` (`high`, `medium` or `low`) keeps that Quality_Level fixed and closes no Warm_Up_Window, and the field `frameMs` (a number from 1 to 1000) replaces the value of every measured Frame_Sample by that number, and IF the key is absent or invalid, THEN THE App SHALL ignore it.
14. WHEN a Context_Loss occurs, THE App SHALL follow Requirement 49, SHALL set `data-quality` to `simple`, and SHALL open no Warm_Up_Window until the user picks "3D" or activates "Try 3D again".
15. THE House_3D SHALL keep the limits of Requirement 47.1 to 47.5 at every Quality_Level.
16. WHILE the Reduced_Motion_Preference is set, THE Quality_Controller SHALL receive only the Frame_Samples of frames rendered for a state change, a resize or a context change, so that the Quality_Level stays the same when too few frames are rendered to fill a Warm_Up_Window.

### Requirement 57: Configurable end-to-end port

**User Story:** As a maintainer running three git worktrees at once, I want each worktree's end-to-end suite on its own port, so that the suites never collide.

#### Acceptance Criteria

1. THE `playwright.config.ts` SHALL read the port from the environment variable E2E_PORT, with the default 5173 WHEN E2E_PORT is not set, and SHALL use it for `use.baseURL`, for the `webServer` command (`npm run dev -- --port <port> --strictPort`) and for the `webServer` URL.
2. THE `playwright.perf.config.ts` SHALL read E2E_PORT the same way, with the same default and the same three uses.
3. IF E2E_PORT is set to a value that is not a whole number from 1024 to 65535, THEN THE configuration SHALL throw an error that names E2E_PORT and the value it read.
4. THE `webServer` of both configurations SHALL start Vite with `--strictPort`, so that a busy port fails the run with Vite's error instead of moving to another port.
5. THE end-to-end tests and the Perf_Test SHALL reach the App only through relative URLs on the `baseURL`, and a unit test SHALL verify that no file under `tests/e2e/` holds the literal `localhost:5173` or `127.0.0.1:5173`.
6. WHEN three worktrees run `npm run test:e2e` at the same time with E2E_PORT 5173, 5174 and 5175, THE three suites SHALL each start their own Vite server and test only that server.
7. THE project SHALL document E2E_PORT, its default and the Lane ports in `README.md` and in `.kiro/steering/tech.md` with the npm scripts.
8. THE E2E_PORT change SHALL be delivered by Lane A on `main` before Lanes B and C run their first end-to-end suite.

### Requirement 58: Parallel lanes

**User Story:** As the owner, I want the remaining work split into three parallel lanes that merge safely, so that the spec finishes sooner without breaking the Live_Site.

#### Acceptance Criteria

1. THE work after Group 1a SHALL run in three Lanes, each in its own git worktree, as `.kiro/specs/showtime/lanes.md` describes: Lane A on `main` in this folder with E2E_PORT 5173, Lane B in `../zombie-ready-lane-b` on the branch `lane-b` with E2E_PORT 5174, and Lane C in `../zombie-ready-lane-c` on the branch `lane-c` with E2E_PORT 5175.
2. Lane A SHALL deliver the E2E_PORT of Requirement 57, the Checkpoint_Fixes, Group 2 and Group 6, SHALL make every merge into `main`, and SHALL make every Netlify deploy.
3. Lane B SHALL deliver Group 1b, Group 3 and the Finale of Requirement 9.
4. Lane C SHALL deliver first the pure modules of Group 4 (the Search_Spot_Map and its loader, the Hunt_Answer reducer, the hunt progress, the Shopping_List, the Wicks_House_Layout, the Practice_Inventory reducer and the stage item props) and the Timeline_Track of Requirement 10, and then the Supplies_Hunt screens of Group 4, as Requirement 28.16 states.
5. Each Lane SHALL change only the files that `.kiro/specs/showtime/lanes.md` assigns to it, and SHALL change a Shared_File only by adding to it, never by rewriting or removing another Lane's content.
6. IF a Lane needs a change to a file that `.kiro/specs/showtime/lanes.md` assigns to another Lane, THEN THE Lane SHALL record the need in its Lane_Log and leave the change to the owning Lane.
7. Each Lane SHALL commit after every task, with the task number in the commit message.
8. Lanes B and C SHALL write their progress entries to their Lane_Log (`docs/progress-log/lane-b.md` and `docs/progress-log/lane-c.md`), and every criterion of this spec that asks for a `docs/progress-log.md` entry SHALL be met on Lanes B and C by an entry in the Lane_Log.
9. WHEN Lane A merges a branch, Lane A SHALL fold the new entries of that branch's Lane_Log into `docs/progress-log.md` in date order, with the Lane named in each entry.
10. WHEN the last Delivery_Group of every Lane is merged into `main`, Lane A SHALL run the final gate: `npm run build`, `npm test` and `npm run test:e2e` with 0 failed and 0 skipped tests, then `npm run test:perf` alone on the machine with no other Lane's test suite running, then `netlify deploy --prod --build`, then the progress-log entry and the HTTP 200 check of Requirement 28.7.
11. `npm run test:perf` SHALL run only on Lane A, alone on the machine, at the final gate of criterion 10.
12. Lanes B and C SHALL make no Netlify deploy.
13. WHEN a merge has a conflict in a Shared_File, Lane A SHALL keep the additions of both sides and SHALL run the full gate of Requirement 28.3 before any deploy.
14. Each worktree SHALL run its own `npm install` and SHALL share no `node_modules`, `dist` or `test-results` folder with another worktree.
15. THE tasks marked optional with `*` SHALL be skipped in every Lane, as Requirement 28.15 states.
16. Lane D (`../zombie-ready-lane-d`, branch `lane-d`, E2E_PORT 5176, spec `.kiro/specs/art-pass/`) and Lane E (`../zombie-ready-lane-e`, branch `lane-e`, E2E_PORT 5177, spec `.kiro/specs/third-person/`) SHALL run their own specs, SHALL make no Netlify deploy and SHALL not run `npm run test:perf`. WHEN Lane A merges into `main`, Lane A SHALL also merge `lane-d` and `lane-e`, each up to its newest commit that passes the full gate, then deploy, check HTTP 200 and run `git push origin main`.
17. WHEN both the Quality_Controller of Requirement 56 and the Lane D post-processing exist in `main`, THE App SHALL have exactly one controller that measures frames and picks the Quality_Level (`src/sim/quality.ts` with `src/ui/three/quality-controller.ts`), and THE post-processing level SHALL be a function of that Quality_Level.
