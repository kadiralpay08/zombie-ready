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
- **Walk_Hint**: The visible text "Use the arrow keys to walk, E to search" of the Walk_Surface.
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
