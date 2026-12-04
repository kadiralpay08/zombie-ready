# Requirements Document

## Introduction

Art-pass is a feature spec for Zombie-Ready that extends the showtime spec (`.kiro/specs/showtime/`). It is lane D of the parallel build. The showtime 3D_Track built House_3D with the eight furnished Stage_Rooms, but the rooms are sparse, the lighting is flat and the house floats in an empty night. Art-pass turns House_3D into a polished, cozy-spooky indie-game diorama: lived-in rooms with clutter, wall and floor detail and baked ambient occlusion, friendly Halloween dressing, a real exterior with a porch, a yard and a neighborhood, a moonlit sky, richer lighting, a post-processing pipeline that follows the showtime Quality_Level, a hero camera path for the Title_Screen, and a dev-only art gallery for review.

All showtime rules stay in force except the ones this spec names as changed:

- **Showtime Requirement 42.9** ("no post-processing pass") is replaced by Requirement 8 of this spec: a bloom, grade-and-vignette and antialiasing pipeline that is on at the High and Medium Quality_Levels and off at the Low Quality_Level and on the Simple_Stage.
- **Showtime Requirement 47.1** (150 draw calls per frame) is refined by Requirement 12: the scene and shadow passes keep the 150 limit, and the whole frame including the post-processing passes stays within 250 draw calls.
- **Showtime Requirement 44.13** (warm colors only for lamps, candles, lit windows, the flashlight, Wick's lantern, sunrise and wildfire) is extended by Requirement 4.7: muted pumpkin orange and the orange string-light bulbs are decorative Halloween scene colors that never carry status.
- **Showtime Requirement 42.3** (primitives only) is kept, and soft shapes (fog, halos, Light_Pools, blob shadows) are flat cylinders with per-vertex alpha, so no texture is used.

Unchanged: the Simulation_Engine, the pinned content, every safety string, the Scene_Mirror attributes, the exported APIs of `src/ui/three/` (additions only), the light limits of showtime Requirement 47.3 and 47.4, the Particle_Budget, the Render_Scheduler, the Reduced_Motion_Preference rules and the flash limits.

## Glossary

Showtime terms are reused unchanged: House_3D, Stage_Room, Prop, Scene_Mirror, Three_Chunk, 3D_Canvas, Simple_Stage, Camera_Rig, Camera_Pan, Cutaway, Render_Scheduler, Ambient_Loop, Idle_Scene, Lighting_State, Light_Pool, Particle_Budget, Perf_Test, Title_Screen, Review_Pass, Reduced_Motion_Preference, Design_Tokens.

- **Art_Pass**: This spec, `.kiro/specs/art-pass/`.
- **Clutter**: Small decorative objects in a Stage_Room that are not Props (rugs, books, frames, plants, toys, pots and pans, laundry, shoes, a bike, jars). Clutter carries no `data-prop` and no game meaning.
- **Decor_Set**: The merged, vertex-colored mesh that holds all Clutter, wall details and floor patterns of one Stage_Room, built as a child of that room's group so the Cutaway lifts it with the room.
- **Baked_AO**: Ambient occlusion baked into vertex colors at build time: darker near floors, wall corners, ceilings and under furniture footprints.
- **Blob_Shadow**: A soft dark disc with per-vertex alpha under a character.
- **Halloween_Dressing**: Jack-o'-lanterns, cobwebs, string lights, a door wreath and paper bats.
- **Exterior**: Everything outside the rooms that belongs to the house plot: the facade on the outer faces of the walls, the porch, the rear lawn, the retaining wall and stoop, the path stones, the mailbox, the fences, grass tufts and trees.
- **Neighborhood**: The neighbor houses across the street (the far houses of showtime Requirement 42.6) and the distant hills.
- **Sky_Set**: The starfield, the big moon with its halo and the drifting clouds.
- **Ground_Fog**: Low, soft, translucent fog discs around the base of the diorama and along the street.
- **Post_Pipeline**: The post-processing chain: render, bloom, output, grade and vignette, FXAA.
- **Quality_Level**: The showtime Quality_Level (Requirement 56): `high`, `medium`, `low` or `simple`, chosen by Lane A's Quality_Controller. It sets how much of the Post_Pipeline runs.
- **Hero_Camera**: The pure camera path for the Title_Screen: a slow drift around the house exterior, or one still frame under the Reduced_Motion_Preference.
- **Hero_View**: The House_3D view mode that follows the Hero_Camera with no Cutaway.
- **Ambient_Decor**: The optional decor motion: candle flicker, cloud drift, fog drift and bat flight.
- **Art_Gallery**: The dev-only review page at `/?gallery=art`.
- **Software_GPU**: A WebGL renderer string that names SwiftShader, llvmpipe or Microsoft Basic Render.

## Requirements

### Requirement 1: Lived-in rooms

**User Story:** As a player, I want every room to look lived in, so that the house feels like a real family home.

#### Acceptance Criteria

1. THE House_3D SHALL draw Clutter in every Stage_Room: rugs and a bookshelf with books, plants and picture frames and toys in the living room; pots and pans, jars, a fruit bowl and a rug in the kitchen; shoes by the door, an umbrella stand, a doormat and a wreath in the front door hall; a bike, boxes and a shelf in the garage; a rug, a laundry basket, a nightstand with books and toys in the bedroom; a towel, a bath mat, a sink and a plant in the bathroom; jars, boxes and crates on and near the shelves in the basement; flowers, a small pumpkin patch and grass tufts in the yard.
2. THE Clutter SHALL use one consistent style: rounded low-poly primitives (boxes with soft bevels, cylinders, spheres and capsules), flat shading, Design_Token colors and the thick outline shell of showtime Requirement 2.13 on objects larger than 0.3 world units.
3. THE House_3D SHALL keep every Prop of showtime Requirement 2 as one named group whose name equals its `data-prop` value, and THE Clutter SHALL add no `data-prop` entry to the Scene_Mirror.
4. THE Clutter of a Stage_Room SHALL be part of that room's Decor_Set, so that the Cutaway lifts it with the room.
5. THE Clutter SHALL stay clear of the family's stage mark and of every Prop's footprint, so that no Clutter hides a Family_Avatar, Wick or a Prop from the base camera angle.

### Requirement 2: Wall and floor details

**User Story:** As a player, I want walls and floors with real surfaces, so that rooms look finished rather than like boxes.

#### Acceptance Criteria

1. THE House_3D SHALL draw a floor pattern in every indoor Stage_Room: wooden planks in the living room, the bedroom and the front door hall, checker tiles in the kitchen, small tiles in the bathroom, concrete slabs in the garage and stone flags in the basement.
2. THE House_3D SHALL cover the back wall of every indoor Stage_Room with a wallpaper pattern of vertical stripes or panels in two shades of the room's wall token.
3. THE House_3D SHALL give every window a frame and curtains or a valance, and SHALL keep the baseboards and cornices of the showtime house.
4. THE House_3D SHALL hang picture frames on the back walls of the living room, the bedroom and the front door hall, with rounded frames and plain color fields (no image, no logo).
5. THE floor patterns and wallpaper SHALL be vertex-colored parts of the Decor_Set, so that they add no draw call beyond the Decor_Set.

### Requirement 3: Baked ambient occlusion and contact shadows

**User Story:** As a player, I want objects to sit on the floor with soft shadows, so that the diorama looks solid.

#### Acceptance Criteria

1. THE House_3D SHALL bake ambient occlusion into the vertex colors of the Decor_Set and of the Props: darker near the floor, near the back and side walls, in the corners and near the ceiling.
2. THE Baked_AO SHALL darken the floor under and around each Prop footprint with a soft falloff, so that furniture shows a contact shadow.
3. THE Baked_AO factor SHALL be computed by a pure function of the position, the room box and the footprints, SHALL stay between 0.55 and 1, and SHALL never brighten a color.
4. THE House_3D SHALL draw a Blob_Shadow under the Family_Avatar and under Wick, which moves with the family.
5. THE moonlight SHALL stay the only shadow-casting light (showtime Requirement 44.6), and THE Clutter SHALL cast no real-time shadow, so that the shadow pass does not grow.

### Requirement 4: Friendly Halloween dressing

**User Story:** As a player, I want the house dressed for Halloween in a cozy way, so that it feels festive and never scary.

#### Acceptance Criteria

1. THE House_3D SHALL show jack-o'-lanterns on the porch steps and in the yard, with round eyes and a smiling mouth made of rounded shapes (no jagged teeth, no spikes), glowing in the candle amber of the Design_Tokens, each group with a Light_Pool on the ground.
2. THE House_3D SHALL show soft friendly cobwebs in upper room corners as thin pale lines of low contrast, with no spider larger than a button and no sharp points.
3. THE House_3D SHALL show orange and purple string lights along the roof ridge, the front edge of the upper floor and the porch roof, each line with a gentle sag.
4. THE House_3D SHALL show a round wreath on the front door, both inside and on the porch side, made of leaf spheres with a purple bow.
5. THE House_3D SHALL show a few paper bats with rounded scalloped wings and friendly faces, flying slow loops near the roof.
6. THE Halloween_Dressing SHALL stay cartoon-cozy, safe for readers aged 8 and older, with no gore, no skulls, no blood and no dripping shapes.
7. THE pumpkin bodies SHALL use a muted pumpkin token and THE string lights SHALL use an orange and a purple bulb token; these decorative colors SHALL never carry status, which extends showtime Requirement 44.13.

### Requirement 5: Exterior, porch and yard

**User Story:** As a player watching the Title_Screen, I want the outside of the house to look like a real home on a street, so that the house feels like a place.

#### Acceptance Criteria

1. THE House_3D SHALL draw a facade on the outer faces of the back and side walls: horizontal siding, window frames with shutters and flower boxes around exterior window panes that light and darken with the house windows, an exterior front door, and a garage door.
2. THE House_3D SHALL draw a front porch at the front door on the street side, with a deck, two steps, two posts, a porch roof, a wall lamp, a doormat and the jack-o'-lanterns of Requirement 4.1.
3. THE House_3D SHALL draw a rear lawn between the house and the street with a stone retaining wall, a stoop of steps down to the street, path stones from the porch to the stoop, a mailbox, a picket fence with a gate, grass tufts and layered low-poly trees.
4. THE yard Props (`fence`, `trees`, `moon`) SHALL keep their names and stay inside the yard group, with the trees redrawn as layered rounded canopies.
5. THE Exterior SHALL use instanced meshes for repeated items (grass tufts, background trees), so that each repeated kind costs one draw call.

### Requirement 6: Neighborhood, sky and fog

**User Story:** As a player, I want a moonlit neighborhood around the house, so that the night feels deep and calm.

#### Acceptance Criteria

1. THE House_3D SHALL draw the far houses as neighbor houses with a pitched roof, a chimney, a door, a porch light and two lit windows, varied in size and siding tint, and SHALL keep the group name `far-houses` and its window material, so that power-outage darkening still works.
2. THE House_3D SHALL draw two rings of distant low-poly hills in night-blue tones that fade into the distance fog.
3. THE House_3D SHALL draw a starfield of at least 150 stars of varied size and soft tint on the sky dome, a big moon with a soft halo, and a few rounded clouds that drift slowly.
4. THE House_3D SHALL draw Ground_Fog as layered soft translucent discs around the base of the diorama and along the street, below the main floor, so that it never covers a room interior seen from the Camera_Rig.
5. THE Sky_Set, the Ground_Fog, the Light_Pools and the Blob_Shadows SHALL be built from flat cylinders or spheres with per-vertex alpha, with no texture image.

### Requirement 7: Lighting and materials

**User Story:** As a player, I want warm light inside and cool moonlight outside, so that the house looks cozy against the night.

#### Acceptance Criteria

1. THE House_3D SHALL keep one hemisphere fill light and one cool moonlight directional light, and SHALL aim the moonlight from the azimuth of the sky moon (high above the back of the house) so that it rims roofs, trees and the yard, within the light limits of showtime Requirement 47.4 and with no added point light or spotlight.
2. THE windows, lamp shades, candles, the porch lamp, the jack-o'-lantern faces and the string-light bulbs SHALL be emissive or unlit-bright, so that they read as light sources and feed the bloom of Requirement 8.
3. WHEN the house lights go out (showtime Requirement 44.4), THE House_3D SHALL also darken the porch lamp, the string-light bulbs, the jack-o'-lantern faces, the exterior window panes and the warm Light_Pools, for the rest of the night.
4. THE House_3D SHALL keep a strong warm-inside and cool-outside contrast: warm colors only on the light sources and Light_Pools of this requirement, night blues, ghost greens and purples everywhere else.
5. THE House_3D SHALL read every new color from new Design_Tokens added to `src/ui/styles/tokens.css`, and every new 3D token SHALL exist there with a valid color.

### Requirement 8: Post-processing pipeline

**User Story:** As a player, I want glowing lights and a soft filmic finish, so that the scene looks like an animated film.

#### Acceptance Criteria

1. WHILE the Quality_Level is `high` or `medium`, THE House_3D SHALL render through the Post_Pipeline: a render pass, a threshold bloom pass (`UnrealBloomPass` from `three/examples/jsm`) that blooms only bright emissive pixels, an output pass, one grade-and-vignette pass and an FXAA pass.
2. WHILE the Quality_Level is `high`, THE bloom SHALL run at half the drawing-buffer resolution; WHILE it is `medium`, THE bloom SHALL run at a quarter of the drawing-buffer resolution with a lower strength.
3. WHILE the Quality_Level is `low` or `simple`, THE House_3D SHALL render with no post-processing pass, with the canvas antialiasing of showtime Requirement 42.
4. THE vignette SHALL stay subtle (edges darkened by at most 35 percent) and THE grade SHALL only lift shadows toward night blue and add a slight contrast, with no hue shift of the Design_Token colors in mid-tones beyond a small tint.
5. THE Post_Pipeline SHALL use only modules of the `three` package, and SHALL add no runtime dependency.
6. THE Post_Pipeline SHALL resize with the 3D_Canvas within the same frame, and SHALL be disposed with House_3D.
7. THE draw calls and triangles that the Scene_Mirror reports SHALL include the post-processing passes.

### Requirement 9: Quality levels

**User Story:** As a player on an ordinary laptop, I want the art to scale down with the 3D quality level, so that the game stays smooth.

#### Acceptance Criteria

1. THE Post_Pipeline SHALL be a pure function of the Quality_Level of showtime Requirement 56 (`high`, `medium`, `low`, `simple`) and the viewport width: full at `high`, cheaper at `medium`, off at `low` and `simple`.
2. THE Art_Pass SHALL not measure frame times and SHALL not choose the Quality_Level: Lane A's Quality_Controller (`src/sim/quality.ts`, showtime Requirement 56) is the only code that does (`.kiro/specs/showtime/lanes.md` rule 10).
3. WHILE no Quality_Controller has set a level, THE House_3D SHALL assume `high`, or `low` WHERE the WebGL renderer string names a Software_GPU, without reading any frame time.
4. WHEN a caller sets the Quality_Level, THE House_3D SHALL apply it within one frame and render one frame.
5. THE House_3D SHALL expose the current Quality_Level in its counters, and THE Art_Gallery SHALL let the reviewer force each level.

### Requirement 10: Ambient decor motion and reduced motion

**User Story:** As a player, I want small living details, and as a motion-sensitive player I want them to stay still when I ask.

#### Acceptance Criteria

1. WHERE the caller turns Ambient_Decor on, THE House_3D SHALL flicker the jack-o'-lantern Light_Pools and faces gently, drift the clouds and the Ground_Fog slowly, and fly the paper bats in slow loops, as an Ambient_Loop of the Render_Scheduler.
2. THE Ambient_Decor SHALL be off by default, so that an Idle_Scene renders no frame (showtime Requirement 46.2).
3. WHEN 8 seconds pass with no input while only Ambient_Decor runs, THE House_3D SHALL pause it, and SHALL resume it at the next pointer or keyboard input (showtime Requirement 46.5).
4. WHILE the Reduced_Motion_Preference is set, THE House_3D SHALL show the Ambient_Decor as a still picture: steady candle glow, clouds, fog and bats in fixed places, and no continuous loop.
5. THE flicker SHALL change brightness smoothly by at most 25 percent and SHALL contain no flash, so that the flash limits of showtime Requirement 16.3 hold.

### Requirement 11: Hero camera for the Title_Screen

**User Story:** As the Title_Screen author (lane B), I want a ready hero camera, so that the title shows the house like a film opening.

#### Acceptance Criteria

1. THE App SHALL provide a pure exported function `heroCameraAt(timeMs, aspect, reduced)` that returns a camera position and target on a slow sway (up to 26 degrees of yaw to each side, one cycle in at least 60 seconds) in front of the street side of the house, so the house is seen closed (facade, porch, door with wreath, lit windows and string lights), with the camera always above the neighbor rooftops and outside the plot. This replaces the earlier full orbit, which showed the open cutaway side of the house (coordinator review notes).
2. WHILE the Reduced_Motion_Preference is set, THE `heroCameraAt` function SHALL return one fixed still frame (the street-side three-quarter view with the moon in view) for every time.
3. THE `heroCameraAt` framing SHALL keep the whole house inside the view for every aspect ratio from 0.4 to 3.
4. THE House_3D SHALL offer a Hero_View that follows `heroCameraAt` with no Cutaway (every room shown) and runs as an Ambient_Loop while the Reduced_Motion_Preference is not set, SHALL hide the row of neighbor houses across the street (they would stand in front of the lawn; a second row behind the plot takes their place), and SHALL return to the room view with the normal Cutaway.
5. THE Hero_Camera SHALL be documented in `design.md` for lane B, and its exports SHALL stay stable.

### Requirement 12: Budgets and performance

**User Story:** As a judge on an ordinary laptop, I want the richer house to stay smooth, so that the polish never costs frame rate.

#### Acceptance Criteria

1. THE House_3D scene and shadow passes SHALL stay within 150 draw calls and 150,000 triangles for every view that lifts a wall, and within 200 draw calls and 150,000 triangles for the views that lift no wall (the Hero_View, the exterior view and the yard focus), checked in Node by unit tests; the 200 is a showtime 47.1 change that the Radeon 780M measurement of Requirement 12.5 must confirm.
2. THE whole frame including the Post_Pipeline passes SHALL stay within 250 draw calls.
3. THE Art_Pass SHALL merge each room's Decor_Set into one mesh, merge each Prop group's outline into its room's outline mesh, and use instanced meshes for repeated items.
4. THE House_3D SHALL keep at most 8 point lights, 1 spotlight, 1 directional light and 1 hemisphere light (showtime Requirement 47.4).
5. THE implementer SHALL measure the frame interval with a temporary headed frame-time check of the Art_Gallery (not `npm run test:perf`, which only Lane A runs, lanes.md rule 12) on the integrated AMD Radeon 780M and the RTX 4060, at the `high`, `medium` and `low` Quality_Levels, and SHALL record the 95th-percentile frame interval, the draw calls, the triangles and the GPU renderer string in `docs/progress-log/lane-d.md`.
6. IF the 780M exceeds the 20 millisecond 95th-percentile frame interval at the starting Quality_Level, THEN THE implementer SHALL simplify the scene or lower that level's settings until it holds, or record a blocker.

### Requirement 13: Art gallery

**User Story:** As the art reviewer, I want one page that shows every room, the exterior and the title shot, so that I can screenshot the art without playing.

#### Acceptance Criteria

1. WHILE the build is a development build (`import.meta.env.DEV`), THE App SHALL show the Art_Gallery at `/?gallery=art` instead of the game, and THE production build SHALL contain no Art_Gallery code.
2. THE Art_Gallery SHALL show House_3D with one button per Stage_Room (a close-up of that room), an "Exterior" button (the street-side porch view), a "Title shot" button (the Hero_View), a "Lights out" toggle, an "Ambient motion" toggle and one button per Quality_Level.
3. THE Art_Gallery SHALL write a Scene_Mirror with `data-renderer`, `data-room`, `data-view`, `data-quality`, `data-lights`, `data-frames`, `data-draw-calls` and `data-triangles`, and the room and Prop entries.
4. THE Art_Gallery SHALL keep the 3D_Canvas `aria-hidden="true"`, put every control on a solid panel with visible text, work by keyboard alone, and take every string from `src/i18n/en.json`.
5. IF WebGL2 is unavailable, THEN THE Art_Gallery SHALL show the text of showtime Requirement 48.7.

### Requirement 14: Compatibility and tests

**User Story:** As the lead (lane A), I want the art pass to merge cleanly, so that the other lanes keep working.

#### Acceptance Criteria

1. THE Art_Pass SHALL keep every exported API of `src/ui/three/` and every Scene_Mirror attribute unchanged, adding only new exports, new optional options and new methods.
2. THE Art_Pass SHALL edit `scene-graph.ts`, `house3d.ts`, `materials.ts`, `primitives.ts` and `renderer.ts` only with small wiring changes, put the new code under `src/ui/three/art/`, and leave `lights.ts`, `weather3d.ts`, `camera-rig.ts`, `house-scene.ts`, `avatar3d.ts` and `wick3d.ts` unchanged.
3. THE pure helpers of the Art_Pass (Baked_AO, the quality settings, Hero_Camera, layout math) SHALL import neither the DOM nor `three`, and SHALL have unit tests and fast-check property tests.
4. THE Art_Pass SHALL keep `npm run build`, `npm test` and `npm run test:e2e` green, and SHALL add an end-to-end test of the Art_Gallery in the `chromium-3d` project that reads only the Scene_Mirror and the DOM.
5. THE Art_Pass SHALL record every task, test run, Review_Pass and choice in `docs/progress-log/lane-d.md`, with screenshots at 1280 by 800 and 390 by 844 in `.playwright-mcp/lane-d/`.
