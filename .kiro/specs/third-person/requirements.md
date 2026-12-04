# Requirements Document

## Introduction

Third-person is a feature spec for Zombie-Ready that extends the Showtime_Spec (`.kiro/specs/showtime/`). It makes the House_3D characters charming and lets the player walk one family member through the 3D house in third person during the Supplies_Hunt. It delivers expressive chibi Family_Avatars, Pets and Wick, procedural animation made by object transforms only, a pure navigation grid over the house layout, an optional Walk_Mode with keyboard, click and tap controls, a follow camera, stairs between floors, Search_Spots that glow when the player is near, the Scene_Mirror attributes that tests read, and a development playground.

Walk_Mode is optional fun on top of the DOM game. Every room and Search_Spot keeps its real DOM button, which does the same thing. The 3D_Canvas stays `aria-hidden="true"`, and every state the walk shows is also stated in text.

All rules of the Showtime_Spec stay in force, with these changes, which apply only inside Walk_Mode:

- Showtime Requirement 45.1 (fixed base angle with one target per Stage_Room) and 45.3 (Camera_Pan of 600 ms or less between room targets): WHILE Walk_Mode is active and the Reduced_Motion_Preference is not set, the camera follows the Player with damping instead (Requirement 9 of this spec). Under the Reduced_Motion_Preference the camera keeps the Showtime per-room targets and cuts at once (Showtime 45.4 is unchanged).
- Showtime Requirements 45.5 to 45.8 (View_Drag): WHILE Walk_Mode is active, the View_Drag is off, because a drag or tap on the scene steers the Player.
- Showtime Requirement 45.10 (canvas pick runs the matching DOM button action): WHILE Walk_Mode is active, a tap on the floor walks the Player there, and a tap on a Search_Spot walks there and searches it, which is the action of the matching Search_Spot button.
- Showtime Requirement 53.4 (House_3D numbers live in one constants module): the character and walk numbers live in `src/ui/three/characters/constants.ts` and `src/ui/three/player/constants.ts`, so that parallel lanes do not edit the same file. Colors still come only from the Design_Tokens.

The Simulation_Engine, the pinned content, the damage values, `src/data/*.json` and every piece of safety text stay unchanged. Walk_Mode adds no safety text and no network request.

## Glossary

Terms of the main spec, the game-feel spec and the Showtime_Spec are reused unchanged, among them House_3D, 3D_Canvas, Three_Chunk, Scene_Mirror, Frame_Counter, Render_Scheduler, Ambient_Loop, Idle_Scene, Camera_Rig, View_Drag, Family_Avatar, Avatar_Reaction, Survivor_Look, Pet_Look, Survivor_Type, Ghost_Guide, Supplies_Hunt, Search_Spot, Search_Spot_Map, Stage_Room, Reduced_Motion_Preference and Review_Pass.

- **Third_Person_Spec**: This spec, `.kiro/specs/third-person/`.
- **Character_Rig**: The set of named transform groups of one figure (root, body, head, arms, legs, wheels, eyes, brows, mouth, tail) that a Pose moves.
- **Pose**: A pure value of numbers and one mouth shape that says how each part of a Character_Rig is offset, turned and scaled at one moment.
- **Pose_Function**: The pure function in `src/sim/animation.ts` that returns the Pose for a time, a seed, a reaction, the time since the reaction started, the walk phase and amount, and the Reduced_Motion_Preference.
- **Mouth_Shape**: One of `smile` (happy), `worried`, `cheer` (open, cheering) and `silly` (the zombified goofy grin).
- **Walk_Mode**: The optional third-person mode in which the player moves one Family_Avatar, the Player, through House_3D.
- **Player**: The Family_Avatar that Walk_Mode moves.
- **Level**: One walkable floor of the house: `basement`, `main` (the main floor and the yard) or `upper`.
- **Nav_Grid**: The pure walkable grid of square cells, one grid per Level, built from `src/sim/house-layout.ts`, with the furniture blocked and the doorways open.
- **Portal**: A pair of Portal_Pads on two Levels or two areas that are joined: the basement stairs, the upper stairs and the yard door.
- **Portal_Pad**: The walkable cells of one end of a Portal. Stepping onto it moves the Player to the other end.
- **Walker**: The pure state of the Player: Level, position, heading, walk speed, distance walked and the remaining path.
- **Walk_Surface**: The focusable DOM element over the Scene_Panel that takes the movement keys and the pointer input of Walk_Mode, with a visible hint.
- **Walk_Hint**: The visible text "Use the arrow keys to walk, Space to search (round 3; it first read "E to search")" of the Walk_Surface.
- **Near_Spot**: The Search_Spot closest to the Player within the near radius, or none.
- **Floor_Fade**: The quick fade to night blue and back that hides the jump between Levels.
- **Follow_Camera**: The Walk_Mode camera that follows the Player from behind and above with damping.
- **Walk_Host**: The interface by which a House_3D runtime lends its scene, camera, panel and single frame loop to Walk_Mode.
- **Walk_Playground**: The development-only page at `/?playground=walk`.

## Requirements

### Requirement 1: Expressive faces

**User Story:** As a young player, I want the family to make faces, so that the characters feel alive and I can tell how they feel.

#### Acceptance Criteria

1. THE House_3D SHALL draw each Survivor's face with two eyes with a white highlight, two eyebrows and a mouth, as separate transform groups of the Character_Rig, all in front of the head and in front of glasses lenses where worn.
2. THE Character_Rig SHALL show the Mouth_Shapes `smile`, `worried`, `cheer` and `silly` by scaling and turning one mouth shape, with `smile` for idle, `cheer` for cheer and celebrate, `worried` for wince and shrug, and `silly` for zombified.
3. THE Character_Rig SHALL blink by scaling the eyes vertically for at most 180 milliseconds, on a schedule from the member's seed, so that two members do not blink in step.
4. THE eyebrows SHALL lift for cheer and celebrate, tilt up at the inner ends for wince and shrug, and sit level for idle and zombified.
5. THE `silly` face SHALL be a lopsided wide grin with round eyes of different sizes and no teeth, no wound, no blood and no gore.

### Requirement 2: Hair, clothing, accessories and body types

**User Story:** As a parent, I want each family member to look clearly different, so that I recognize my family in the house.

#### Acceptance Criteria

1. THE House_3D SHALL give each of the 8 hair styles a hair shape whose silhouette differs from every other style, and `bald` SHALL have no hair mesh.
2. THE Survivor model SHALL have sleeves in the outfit color with a cuff, a collar, trousers in a pants token color and rounded shoes, and SHALL show skin only on the head and the hands.
3. THE accessories glasses, hat, headphones and bow SHALL each have a distinct rounded shape on the head group, so that they move with the head.
4. THE House_3D SHALL give each Survivor_Type its own proportions (adult, teen, child, infant, olderAdult) through a new export `buildCharacter(look, kit, options)`, so that the silhouettes stay distinguishable in grayscale, and `buildSurvivor(look, kit, name)` SHALL keep its signature and return the adult figure.
5. THE Survivor model SHALL use at most 16 meshes for every combination of hair style, accessory, mobility aid and Survivor_Type (Showtime Requirement 43.8).
6. THE model SHALL use the same parts, the same face and the same level of detail for every skin tone.

### Requirement 3: Mobility aids with dignity

**User Story:** As a player who uses a wheelchair or a cane, I want my character to look capable and move like everyone else, so that I feel included.

#### Acceptance Criteria

1. THE wheelchair SHALL have a seat, a backrest with push handles, armrests, footrests, two large rear wheels with hand rims and visible spokes, and two front casters, all rounded.
2. WHEN a Survivor in a wheelchair moves, THE rear wheels SHALL turn by the distance moved divided by the wheel radius, and the arms SHALL push the hand rims.
3. THE cane SHALL be a rounded stick with a curved handle held in the right hand, and SHALL move with that hand.
4. THE Survivor with a mobility aid SHALL have the same face, the same reactions, the same head size and the same role as every other Survivor, and SHALL be able to be the Player.

### Requirement 4: Pets

**User Story:** As a family with a pet, I want our dog, cat or other pet in the house, so that the whole family is there.

#### Acceptance Criteria

1. THE project SHALL add a new export `buildPet(type, look, kit, name)` that builds a dog, a cat or an other pet from a Pet_Look, each with its own silhouette that stays distinguishable in grayscale: the dog with a snout and floppy ears, the cat with rounded upright ears and a long tail, the other pet as a round critter with round ears and a puff tail.
2. THE pet model SHALL show the coat color token, each of the 6 coat patterns as a distinct set of shapes (none for `solid`, spots, patches, stripes, socks, tuxedo) in a contrasting coat token, and a collar in the collar token with a round tag.
3. THE pet model SHALL use at most 16 meshes, with eyes that blink and a tail that wags while the Reduced_Motion_Preference is not set.

### Requirement 5: Wick, the glowing ghost

**User Story:** As a player, I want Wick to look like a soft glowing ghost with a little lantern, so that the guide feels magical and friendly.

#### Acceptance Criteria

1. THE House_3D SHALL draw Wick with a translucent ghost-green body, a soft emissive glow, a faint aura around the body, a wobbly hem, big kind eyes, rosy cheeks, a small mouth, a stubby free arm and a stubby arm holding a little lantern with warm amber glass and a small warm light.
2. THE Wick model SHALL use at most 12 meshes and SHALL keep the exported `buildWick(kit, name)` signature and its `group`, `lanternArm` and `lanternLight` fields.
3. THE Wick model SHALL show the expressions idle, cheer and wince through its rig: a hop and a wide smile for cheer, a small shrink and a worried mouth for wince.
4. WHILE the Reduced_Motion_Preference is not set, Wick SHALL bob gently and the hem SHALL wobble; WHILE it is set, Wick SHALL hold still.

### Requirement 6: Procedural animation

**User Story:** As a player, I want the characters to breathe, look around, walk and react with bounce, so that the house feels like a cartoon.

#### Acceptance Criteria

1. THE App SHALL compute every Pose with the pure Pose_Function in `src/sim/animation.ts`, with no DOM access and no three.js, and THE Character_Rig SHALL apply the Pose by object position, rotation and scale only.
2. WHILE the Reduced_Motion_Preference is not set and the character is idle, THE Pose SHALL include a breathing squash of at most 3 percent, blinking and an occasional glance of the head.
3. WHILE the Player moves, THE Pose SHALL swing the arms and legs in opposite phase with a small bob, at a phase that follows the distance walked, and a zombified Survivor SHALL walk with the silly zombie shuffle (stiff short steps, arms forward, a side wobble).
4. WHEN an Avatar_Reaction starts, THE Pose SHALL show an anticipation of 150 milliseconds or less, then the reaction, then a follow-through that settles, with the whole reaction lasting 600 milliseconds or less and not looping (Showtime Requirement 14.8).
5. WHEN a reaction has settled, THE Pose SHALL hold the reaction's still pose: arms up for cheer and celebrate, arms in for wince, open hands for shrug, and droopy arms forward for zombified.
6. WHILE the Reduced_Motion_Preference is set, THE Pose_Function SHALL return the same still pose at every time for the same reaction, with no breathing, blinking, glance, walk swing, bob or anticipation.
7. WHEN 8 seconds pass with no input and no movement, THE idle breathing, blinking, glance and Wick bob SHALL pause (Showtime Requirement 46.5), and SHALL resume at the next input.

### Requirement 7: Navigation grid

**User Story:** As a player, I want to walk through doorways and up the stairs but not through walls or furniture, so that the house feels solid.

#### Acceptance Criteria

1. THE App SHALL build the Nav_Grid by a pure function in `src/sim/navigation.ts` from the room boxes of `src/sim/house-layout.ts`, with one grid per Level, square cells of 0.25 world units, and no DOM and no three.js.
2. THE Nav_Grid SHALL mark a cell walkable WHEN a circle of the Player radius around its center lies inside a room's floor or a doorway and clear of the walls, and its center keeps 0.2 world units from every furniture block (furniture is low and soft-edged, so the Player may brush it).
3. THE Nav_Grid SHALL open the doorways between the living room and the kitchen, the kitchen and the front door hall, the front door hall and the garage, and the bedroom and the bathroom.
4. THE Nav_Grid SHALL join the Levels with three Portals: the basement stairs (basement and living room), the upper stairs (living room and bedroom) and the yard door (garage and yard), so that every Stage_Room can be reached from every other Stage_Room.
5. THE path function SHALL return, for two walkable points on one Level that are connected, a path of walkable points whose straight segments cross only walkable cells, and SHALL return null WHEN no path exists.
6. THE Walker step function SHALL be pure and deterministic and SHALL never move the Player onto a cell that is not walkable, for any input sequence and frame interval.
7. THE function that names the room at a point SHALL return the Stage_Room whose box holds the point on that Level, so that a doorway cell belongs to the room on its side of the partition.

### Requirement 8: Walk controls

**User Story:** As a player, I want to steer my character with the keyboard or by tapping the floor, so that I can explore in the way that suits me.

#### Acceptance Criteria

1. WHILE the Walk_Surface has keyboard focus, THE arrow keys and W, A, S and D SHALL move the Player back, left, front and right in the house (away from the viewer, left, toward the viewer and right), and SHALL not scroll the page.
2. WHEN the user clicks or taps a walkable floor point on the Player's Level, THE Player SHALL walk there along the path of Requirement 7.5, and WHEN the point is not walkable, to the nearest walkable cell within 1 world unit, or not at all.
3. WHEN a movement key is pressed during a click-to-walk path, THE Player SHALL drop the path and follow the key.
4. WHILE the Reduced_Motion_Preference is set, each key press SHALL move the Player by one step of 0.5 world units at once, a click SHALL place the Player at the target at once, and THE Player SHALL show no walk swing.
5. THE Player SHALL turn to face the direction of movement, smoothly while the Reduced_Motion_Preference is not set and at once while it is set.

### Requirement 9: Follow camera and cutaway

**User Story:** As a player, I want the camera to stay with my character at a friendly dollhouse angle and the walls to get out of the way, so that I always see where I am.

#### Acceptance Criteria

1. WHILE Walk_Mode is active and the Reduced_Motion_Preference is not set, THE Follow_Camera SHALL look at a point above the Player from the front and above, at a fixed yaw, pitch and distance from the walk constants, and SHALL move toward that place with exponential damping that settles within 1 second.
2. WHILE Walk_Mode is active and the Reduced_Motion_Preference is set, THE camera SHALL use the Showtime per-room target of the Player's room and SHALL cut to the new room target at once when the room changes.
3. WHILE Walk_Mode is active, THE House_3D SHALL lift away the floor above and the right-hand partition of the Player's room by the existing cutaway function, so that no wall or floor hides the Player.
4. WHEN the Player changes Level, THE Follow_Camera SHALL jump to its new place during the Floor_Fade with no glide.
5. WHEN Walk_Mode ends, THE House_3D SHALL return the camera, the family placement and the cutaway to the host's room focus.

### Requirement 10: Stairs and the floor fade

**User Story:** As a player, I want stairs to take me up and down with a quick fade, so that moving between floors is easy and never dizzying.

#### Acceptance Criteria

1. WHEN the Player steps onto a Portal_Pad from a cell that is not part of it, THE Walk_Mode SHALL move the Player to the arrival point of the other end, on that end's Level.
2. WHILE the Reduced_Motion_Preference is not set, THE move SHALL be hidden by a Floor_Fade that fades the Scene_Panel to night blue and back in 400 milliseconds or less in total, by opacity only, with no flash.
3. WHILE the Reduced_Motion_Preference is set, THE move SHALL happen at once with no fade.
4. THE Walk_Mode SHALL draw each Portal_Pad on the Player's Level as a soft rounded pad with an arrow shape, and SHALL hide the pads of the other Levels.
5. Wick SHALL follow the Player at a short distance with damping, and SHALL move to the new Level with the Player.

### Requirement 11: Searching spots in the walk

**User Story:** As a player, I want spots to glow when I walk up to them and to search them with one key or a tap, so that the hunt feels like exploring.

#### Acceptance Criteria

1. THE Walk_Mode SHALL draw a soft glow marker at each Search_Spot it is given on the Player's Level, and SHALL make the Near_Spot's marker brighter and larger.
2. THE Near_Spot SHALL be the Search_Spot closest to the Player within 1 world unit on the Player's Level, or none.
3. WHEN E, Space or Enter is pressed on the Walk_Surface while there is a Near_Spot, THE Walk_Mode SHALL call `onSearch(spotId)` once.
4. WHEN the user taps or clicks a Search_Spot marker, THE Player SHALL walk to it and Walk_Mode SHALL call `onSearch(spotId)` once on arrival, or at once WHEN the Player is already near it.
5. THE Walk_Mode SHALL place each Search_Spot at its given position, else at the default anchor of its spot id, else at the walkable cell nearest its room's center.
6. THE DOM room and Search_Spot buttons of the host screen SHALL stay present and working while Walk_Mode is active.

### Requirement 12: Accessibility of the walk

**User Story:** As a player who uses a keyboard or a screen reader, I want the walk to be optional and to tell me what happens, so that I never miss anything.

#### Acceptance Criteria

1. THE Walk_Surface SHALL be one DOM element with `tabindex="0"`, `role="application"`, an accessible name and an `aria-describedby` that points at the Walk_Hint, and THE 3D_Canvas SHALL keep `aria-hidden="true"`, `role="presentation"` and no `tabindex`.
2. THE Walk_Surface SHALL show the Walk_Hint as visible text on a solid surface that meets 4.5:1 contrast, and a visible focus ring of at least 3:1 against the adjacent colors while it has focus.
3. WHEN the Player's room changes, THE Walk_Mode SHALL announce the room name once in the polite live region, and WHEN a new Near_Spot appears, THE Walk_Mode SHALL announce the spot name and the search key once, and SHALL announce nothing for a step that changes neither.
4. Every string of Walk_Mode SHALL come from `src/i18n/en.json`, and the Walk_Mode SHALL draw no text into the 3D_Canvas.
5. THE Floor_Fade, the spot markers and the Portal_Pads SHALL be decorative, with `aria-hidden="true"` on every DOM part.

### Requirement 13: API, Scene_Mirror and tests

**User Story:** As the developer of the Supplies_Hunt screen, I want a small, documented API and a mirror of the walk, so that I can plug Walk_Mode in and test it without WebGL pixels.

#### Acceptance Criteria

1. THE module `src/ui/three/player/walk-mode.ts` SHALL export `createWalkMode(host, { spots, startRoom, onSearch(spotId), onRoomChange(roomId) })` that returns an object with `dispose()`, documented in the design document.
2. WHILE Walk_Mode is active, THE Scene_Mirror SHALL carry `data-walk="on"`, `data-player-room` (the Stage_Room id), `data-player-level`, `data-player-x` and `data-player-z` (two decimals) and `data-near-spot` (the spot id or empty), and WHEN Walk_Mode ends, SHALL carry `data-walk="off"` and drop the player attributes.
3. THE `chromium-3d` end-to-end tests SHALL walk the Player from one room to another by keyboard, search a spot by keyboard, check the room announcement, check one step under the Reduced_Motion_Preference, and check that the Frame_Counter does not grow while the walk is idle under the Reduced_Motion_Preference.
4. THE test suite SHALL include unit tests and fast-check properties (each with at least 100 cases) for the Nav_Grid, the path function, the Walker step and the Pose_Function, and unit tests for the mesh limits and the distinct shapes of the characters.

### Requirement 14: Playground and performance

**User Story:** As a developer, I want a playground for the walk and a walk loop that stays light, so that I can test it early and it runs well on an ordinary laptop.

#### Acceptance Criteria

1. WHERE the build is a development build (`import.meta.env.DEV`), THE App SHALL show the Walk_Playground at `/?playground=walk` with House_3D, one avatar, Wick, three demo Search_Spots with DOM buttons, reaction buttons and visible status text, and a production build SHALL contain no playground code.
2. THE Walk_Mode SHALL request frames only through the Walk_Host's single loop, only while Walk_Mode is active and the page is visible, and only while the Player moves, the camera settles, a reaction or Floor_Fade runs, or the idle Ambient_Loop of Requirement 6.7 runs.
3. THE scene with Walk_Mode active SHALL stay within the Showtime limits of 150 draw calls and 150,000 triangles per frame and 8 point lights, with the spot markers and the Portal_Pads drawn as instanced meshes.
4. THE Walk_Mode SHALL add no network request and no runtime dependency.

## Round 2: Halloween costumes and the family acting out the night

Round 2 adds two features. Their glossary terms:

- **Costume**: A Halloween costume a Survivor wears on top of its Survivor_Look: `none`, `witch` (witch hat and cape), `vampire` (cape with a high collar), `pumpkin-head` (a carved jack-o'-lantern helmet with the face visible through the cut-out), `sheet-ghost` (a bedsheet with two eye holes), `superhero` (mask and cape), `skeleton-pajamas` (a onesie with cartoon bones), `cat` (cat ears and tail) or `robot-box` (a cardboard robot box).
- **Pet_Costume**: A costume for a Pet: `none`, `pumpkin-collar`, `bat-wings` or `witch-hat`.
- **Drape**: The part of a Costume that hangs from the body and sways: the cape of the witch, vampire and superhero, and the tail of the cat.
- **Night_Choreography**: The pure module `src/sim/night-choreography.ts` that maps every Event and outcome and every Decision_Question and answer to a Stage_Room, a Formation, a Night_Action and a mood.
- **Formation**: How the family gathers in the room: `huddle`, `line`, `arc` or `scatter`.
- **Night_Action**: One action pose from a fixed list, such as `huddleBlankets`, `crouchCover`, `carryWater`, `checkRadio`, `shineFlashlights`, `lookOutWindow`, `peekPantry`, `holdPet`, `cheer`, `slump` and `zombieShuffle`.
- **Choreo_Player**: The House_3D part `src/ui/three/player/night-choreo.ts` that walks the family to the card's room and plays the Night_Action.
- **Night_Playground**: The development-only page at `/?playground=night` that plays a scripted sequence of cards.

### Requirement 15: The costume catalog and API

**User Story:** As the developer of the Character_Creator, I want a fixed list of costumes and a small API, so that I can add a costume control and save the choice.

#### Acceptance Criteria

1. THE module `src/ui/three/characters/costumes.ts` SHALL export `COSTUMES` (the 9 Costume ids in the order of the glossary), `PET_COSTUMES` (the 4 Pet_Costume ids) and type guards for both.
2. THE builders SHALL take the Costume as a new optional input: `buildCharacter(look, kit, { name, type, costume })` and `buildPet(type, look, kit, name, costume)`, and WHEN no Costume is given they SHALL read an optional `costume` field of the look, and otherwise use `none`.
3. THE module SHALL export `applyCostume(figure, costumeId, kit)` and `applyPetCostume(figure, costumeId, kit)`, which return a new figure with the same look, Survivor_Type or pet type, name and transform, put it in the old figure's place in its parent, and dispose the old figure's geometries.
4. `buildSurvivor(look, kit, name)`, `buildWick(kit, name)` and their return types SHALL keep their signatures and fields, and a figure built with Costume `none` SHALL be the figure of round 1.
5. Every Costume and Pet_Costume SHALL have a visible name in `src/i18n/en.json` under `costume.survivor.<id>` and `costume.pet.<id>`.

### Requirement 16: Costumes that fit every Survivor

**User Story:** As a player, I want my whole family to dress up, whatever they look like, so that everyone joins the costume party.

#### Acceptance Criteria

1. THE House_3D SHALL draw each Costume over every Survivor_Type, hair style, accessory, mobility aid and skin tone, with the same parts and detail for every skin tone and mobility aid.
2. THE face (eyes, brows and mouth) SHALL stay visible with every Costume: through the cut-out of the pumpkin helmet, through the open front of the robot helmet, and on the sheet of the bedsheet ghost, whose eyes sit in two eye holes.
3. WHEN a Costume covers the head (pumpkin, sheet ghost, robot), THE hair SHALL be hidden under it; WHEN a Costume sits on the head (witch hat, cat ears), it SHALL sit on top of the hair style; and each accessory SHALL either show on the Costume or be hidden under it, never cut through it.
4. THE wheelchair and the cane SHALL stay complete and usable with every Costume: a cape falls behind the backrest, the cat tail curls up beside it, and the hands stay free to push the rims or hold the cane.
5. Every Costume SHALL be friendly and silly: rounded shapes only, no sharp spikes, no fangs, no blood, no wounds and no gore (the skeleton pajamas show cartoon bones on a onesie, the vampire has a high collar and no fangs).
6. THE costumed Survivor SHALL use at most 16 meshes (Showtime Requirement 43.8): head and body costume parts merge into the existing head and body meshes, and a Drape takes the arms' outline shells' place.

### Requirement 17: Pet costumes

**User Story:** As a family with a pet, I want our pet to dress up too, so that it is part of the party.

#### Acceptance Criteria

1. THE House_3D SHALL draw each Pet_Costume on the dog, the cat and the other pet: a pumpkin collar with a small pumpkin charm in place of the tag, two rounded bat wings with scalloped edges on the back, or a tiny floppy witch hat on the head.
2. THE costumed pet SHALL use at most 16 meshes and SHALL keep its coat pattern visible.

### Requirement 18: Costume motion

**User Story:** As a player, I want capes and tails to sway and wings to flap gently, so that the costumes feel alive, and I want them still when I ask for less motion.

#### Acceptance Criteria

1. WHILE the Reduced_Motion_Preference is not set, THE Drape SHALL sway gently (at most 0.08 radians at rest) and swing back while the figure walks, and the bat wings SHALL flap slowly, computed by pure functions in `src/sim/animation.ts`.
2. WHILE the Reduced_Motion_Preference is set, every Costume and Pet_Costume SHALL hold one still pose.
3. THE Drape sway and the wing flap SHALL pause with the idle loop after 8 seconds without input (Requirement 6.7).

### Requirement 19: Costume playground and handoff

**User Story:** As a developer and reviewer, I want to see every costume on several characters, so that I can check them before the creator control exists.

#### Acceptance Criteria

1. WHERE the build is a development build, THE character lineup at `/?playground=characters` SHALL offer a `costumes` set with every Costume on several Survivor_Types, skin tones, hair styles, accessories and both mobility aids, and a `pet-costumes` set with every Pet_Costume on every pet type.
2. THE Lane_Log SHALL contain a "Costume handoff" section with the exact API, the Costume ids and the i18n keys, so that Lane B can add the Character_Creator control and the saved field.

### Requirement 20: Night_Choreography

**User Story:** As a player, I want the family to act out each card of the night, so that the story feels like a cartoon.

#### Acceptance Criteria

1. THE Night_Choreography SHALL map every Event id with each outcome (`pass`, `fail`, `zombified`) and every Decision_Question with each answer (`correct`, `wrong`, `unanswered`) to a Stage_Room, a Formation, a Night_Action and a mood (`happy`, `worried` or `silly`), by a pure deterministic function with no DOM and no three.js.
2. THE Stage_Room SHALL be the Room_Map room of the Event, or the `room` of the Decision_Question, so that the family is where the camera looks (Showtime Requirement 1.15).
3. THE Night_Action SHALL fit the card: for example `checkRadio` for the warning, `shineFlashlights` when the lights go out, `carryWater` when the taps run dry, `huddleBlankets` on the cold night, `crouchCover` for earthquake and tornado questions, `zombieShuffle` with the `silly` mood whenever the family is zombified, and `cheer` or `slump` otherwise.
4. THE Night_Choreography SHALL give each member a walkable floor slot of the Formation inside the Stage_Room, at least 0.4 world units from every other slot, and a heading that shows the faces to the camera.
5. THE move plan SHALL bring every member from its place to its slot along walkable paths in at most 2 seconds, popping a member to the arrival point of the last Portal when the room is on another Level or behind the yard door, and under the Reduced_Motion_Preference SHALL place every member at its slot at once.
6. THE test suite SHALL check with unit tests that every Event and Decision_Question of the bundled catalogs is covered for every outcome or answer, and with fast-check properties (at least 100 cases) that slots are walkable, inside the room and apart, and that every move lasts at most 2 seconds.

### Requirement 21: The family acts out the card in 3D

**User Story:** As a player, I want to see my family walk to the room and act out the card while I read it, without ever waiting for them.

#### Acceptance Criteria

1. THE module `src/ui/three/player/night-choreo.ts` SHALL export `createNightChoreography(host, family)` that returns `{ play(card, outcome), dispose() }`, where `family` lists the members to move (Survivors and Pets) and Wick floats beside them.
2. WHEN `play` is called, THE Choreo_Player SHALL walk each member (with the walk cycle, the wheelchair push or the zombie shuffle) to its slot within 2 seconds, then play the Night_Action pose with its anticipation and follow-through, and SHALL return at once, so that the card text and the Next control are never delayed or blocked.
3. WHEN `play` is called during a move, THE Choreo_Player SHALL start the new move from where each member is.
4. THE Choreo_Player SHALL show a small hand prop for the actions that need one (radio, flashlight, phone, water jug, can, first aid kit, blanket), drawn as instanced meshes, and SHALL keep the scene within the Showtime draw-call and triangle limits.
5. THE Choreo_Player SHALL announce nothing in the live region and SHALL draw no text in the 3D_Canvas; the card's own text already states what happens.
6. WHILE the Reduced_Motion_Preference is set, THE family SHALL appear in the room at once in the still action pose, and THE Choreo_Player SHALL draw one frame per card.
7. THE Choreo_Player SHALL write `data-choreo-card`, `data-choreo-room`, `data-choreo-action` and `data-family-room` to the Scene_Mirror, where `data-family-room` is the room every member stands in once the move ends.

### Requirement 22: Wiring and tests

**User Story:** As the lead developer, I want the choreography to plug into the Night_Stage with the smallest possible hook, and tests that prove it follows the cards.

#### Acceptance Criteria

1. WHERE the Group 2 House_View is on `main` (the commit `showtime task 3.22:`), THE Night_Stage SHALL call the Choreo_Player when it shows a card in 3D, through additive wiring in `house3d.ts` and at most one additive line in `src/ui/screens/night.ts`; until then the wiring waits, and the Night_Playground plays a scripted sequence of cards.
2. THE `chromium-3d` end-to-end tests SHALL play a short sequence of cards and check through the Scene_Mirror that `data-family-room` follows each card's Stage_Room, that the Next control works at once, and that under the Reduced_Motion_Preference the family is in the room right after each card.
3. WHERE the build is a development build, THE Night_Playground SHALL show House_3D with a family of two adults, a child and a dog plus Wick, the scripted cards with their visible titles and outcomes, Next and Previous buttons, and a query option to dress the family in a Costume.

## Round 3: owner playtest fixes (Dec 4, 01:00)

The owner played the walk playground. Walk_Mode must block Props, show the walls and the floor ahead, search with a key that works, and Wick and the family must feel alive. This round changes these Showtime and round 1 rules: the Search key of Requirement 11 (E, Space or Enter) becomes F, Space or Enter, because Q and E now nudge the camera; the Follow_Camera of Requirement 9 gains Camera_Zones (a per-room framing) in place of one fixed framing, in walk mode only; Wick's follow of Requirement 10.5 becomes a float with maneuvers.

### Requirement 23: Props block the walk

**User Story:** As a player, I want to bump into the kitchen counter instead of walking through it.

#### Acceptance Criteria

1. THE Nav_Grid SHALL block the footprint of every Prop that stands on the floor (stove, fridge, table, car, generator, sofa, tv, bed, lamp, tub, shelves, water heater) plus the Player radius, with the footprint taken from `PROP_BOXES` so the grid cannot drift from what is drawn.
2. THE walls, doorways and Portals SHALL keep working as before.
3. FOR every floor-standing Prop, NO walkable cell center SHALL lie inside its footprint, and every Search_Spot SHALL stay within half of the Near_Spot radius of its anchor and be reachable from its room's entry.

### Requirement 24: The camera shows what is ahead

**User Story:** As a player, I want to see the wall I walk into and the spots in the room without moving the camera by hand.

#### Acceptance Criteria

1. THE module `src/sim/walk-camera.ts` SHALL give every Stage_Room one or two Camera_Zones, each with a rectangle on the floor and a framing (target and position) that shows the zone's floor, the Player and the room's Search_Spots.
2. WHEN the Player enters another Camera_Zone, THE Follow_Camera SHALL ease to its framing in 600 ms or less, and WHILE the Reduced_Motion_Preference is set it SHALL cut at once.
3. THE zone SHALL change only after the Player is a small margin inside the new zone, so the camera never flickers at an edge.
4. THE Follow_Camera SHALL keep the camera-claim contract with House_3D: while claimed, the host leaves the camera, the family and the cutaway to Walk_Mode.
5. WHEN a wall, slab, roof or tall Prop of a Liftable_Wall group lies between the camera and the Player, a Search_Spot of the room or the floor ahead, THE Walk_Mode SHALL lift it, by the sightline test of the pure function `walkCutaway`, through the additive `setLiftedWalls` of the House_Scene.
6. WHEN Q or E is pressed, THE camera SHALL turn its yaw by 45 degrees (at most one step either way) with its normal ease, and SHALL spring back to the zone framing when the Player enters another Camera_Zone; this works the same by keyboard only.

### Requirement 25: Searching works

**User Story:** As a player, I want to stand next to a glowing spot, see what to press, and have the search happen.

#### Acceptance Criteria

1. THE search keys SHALL be F, Space and Enter, and every hint, label and string SHALL name them (no string names E).
2. WHILE the Player is a Near_Spot, THE Walk_Surface SHALL show the visible prompt "Press Space to search the {spot}" on a solid panel and announce it once.
3. WHEN a search key is pressed at a Near_Spot, THE Walk_Mode SHALL call `onSearch` once, the same call as the DOM spot button, and SHALL show and announce a visible result line in the Walk_Surface.
4. WHEN the Walk_Surface is created, THE Walk_Mode SHALL focus it, so the keys work at once, and a click or tap on the 3D picture SHALL focus it again.
5. THE end-to-end tests SHALL walk to a Search_Spot by keyboard and search it with each of F and Space.

### Requirement 26: Wick floats and does maneuvers

**User Story:** As a player, I want Wick to swoop and loop around me as I walk.

#### Acceptance Criteria

1. THE pure module `src/sim/wick-flight.ts` SHALL give Wick's offset from the Player over time: a bobbing float at a short distance, and every 4 to 7 seconds (seeded) one maneuver of the list swoop, figure-eight, loop-the-loop, doorframe peek and, when the Player finds an item, a spin.
2. WHILE Wick travels, THE ghost SHALL face where it goes, and WHEN it talks (a Speech_Bubble or a found item) it SHALL turn to the Player.
3. WHILE the Reduced_Motion_Preference is set, THE ghost SHALL hold its place beside the Player with no maneuvers and no bob.
4. THE maneuvers SHALL stay inside the walkable room (clamped to the room box), last 2.5 seconds or less, never hide the Player's face, and cost no extra meshes.

### Requirement 27: Calm by default

**User Story:** As a player, I want my family to stand calmly until something scary happens.

#### Acceptance Criteria

1. THE idle pose of every Survivor and Pet SHALL be calm: breathing, looking around and small weight shifts, with a phase and a rate that differ per member so no two move in sync.
2. THE scared and fleeing poses SHALL play only for the scary moments: lights out, a lightning flash, a failed or zombified card, the storm's peak and the Night_Choreography beats whose mood is afraid.
3. THE unit tests SHALL check that the idle pose of every Survivor_Type and Pet type has no scared or fleeing part, and that members with different seeds differ.

### Requirement 28: Gate for round 3

**User Story:** As the lead developer, I want the round proven before the merge.

#### Acceptance Criteria

1. THE property and unit tests of Requirements 23 to 27 SHALL pass, and the `chromium-3d` end-to-end tests SHALL walk between rooms, change a Camera_Zone and search a spot by keyboard.
2. THE Review_Pass SHALL show the kitchen counter collision, a zone change, a search, Wick's maneuvers and calm idles at 1280 and 390.
