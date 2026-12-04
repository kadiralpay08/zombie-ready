# Art direction: the cozy haunted house

Zombie-Ready looks like a cozy, friendly-spooky animated Halloween film: a cartoon haunted house at night, glowing ghosts, soft fog, warm light. It is never horror and is safe for readers aged 8 and older. No gore, no blood, no graphic injury.

All colors, sizes, spacing, radii, shadows and durations come from the Design_Tokens in `src/ui/styles/tokens.css`. Do not hard-code values in scenes or components. House_3D geometry sizes, camera angles, light intensities, shadow-map sizes and instance counts are named constants in `src/ui/three/constants.ts` (or in the pure `src/sim` module that owns them), and every House_3D color is read from the tokens.

## Palette
- Base: deep night blues (backgrounds, walls, sky).
- Glow: ghost greens and purples (accents, ghosts, highlights, stamped labels).
- Warm light: candle amber and flashlight yellow-white. This is the only warm color family for things in the game. It marks things that help the player: the Courage_Candle, the Kit_Beam, the Flashlight_Beam, windows, Wick's lantern, Item_Props that help, the dawn sun. The sunrise palette and the wildfire sky may also use warm colors as decorative scene colors (see the Art_Addendum); they never carry status.
- Status colors (pass, fail) are always paired with text and an icon, never used alone.
- One palette for the whole app, defined once as tokens.

## Shape language
- Rounded shapes everywhere: round corners, pill buttons, blobby silhouettes, thick soft outlines.
- No sharp spikes, no jagged teeth, no dripping or melting edges on characters or lettering.
- Each Survivor_Type and Pet type has its own silhouette that stays distinguishable in grayscale.

## Animation principles
- Bouncy squash-and-stretch: an element squashes on landing and stretches on take-off, then settles.
- Every reaction lasts 600 ms or less and does not loop. Ambient loops (weather Particles, fog drift, idle bob, sway, flicker and the Turntable_Turn) are the only loops, and they run only while reduced motion is off.
- A Camera_Pan between rooms lasts 600 ms or less. The candle flame may flicker while Low (30 or less, above 0).
- Screen_Shake is allowed only at earthquake Events (showtime Requirement 12): 400 ms or less, 6 CSS px or less, once per card at most, never on a Decision_Card, a Flashlight_Moment or the Go_Bag_Game, never moving text or controls. There is no other screen shake. No lightning flash more than 3 times in any one second.
- Under `prefers-reduced-motion`: no squash-and-stretch, idle bob, flicker, sway, beam animation, Camera_Pan, parallax, View_Drag, slides, fades, flashes, Particles, Screen_Shake, Walk_In, Star_Pop, Turntable_Turn or countdowns. Every state change appears instantly, and every effect with a still form is shown still.

## Fog and light
- Fog is soft and low-contrast: layered inline SVG shapes behind and in front of the scene on the Simple_Stage, and the light distance fog inside the 3D_Canvas on House_3D. It never covers text or controls.
- Light is warm and local: candle glow, flashlight beam, lit windows. Everything else stays in night blue.
- Cards and text always sit on a surface that meets the contrast rules below, never directly on fog or glow.
- Fog, glow and other scene art are decorative: `aria-hidden="true"` with an empty text alternative.

## Fonts
- Display_Font: used for headings and Stamped_Labels only. Self-hosted WOFF2 under the SIL Open Font License. Selection criterion: a friendly, hand-cut face with no dripping, melting or blood-like letterforms (this honors the no-gore rule). First choice: **Griffy**. Fallback if Griffy is hard to read at Stamped_Label sizes: **Mystery Quest**, with the same criterion. Record any switch in `docs/progress-log.md`.
- Body font: **Atkinson Hyperlegible**, for body text, card text and every text of 3 lines or more.
- Load all fonts from our own origin. No font service, no CDN.
- The retired font Special Elite is not used.

## Ghost_Guide: "Wick"
Wick is the app's mascot: a small, friendly lantern ghost. A round, pale ghost-green body with a wobbly hem, big kind eyes, a tiny smile, and a little lantern held in one stubby arm that glows warm amber. Wick cheers on a pass, winces in a friendly way on a fail, and speaks in short cartoon-spooky Speech_Bubbles. Wick is original: drawn as inline SVG on the Simple_Stage and in DOM panels, and as a low-poly House_3D model built from spheres (with a small warm light in the lantern) while the Active_Renderer is 3D. Every picture of Wick is `aria-hidden="true"`; every Speech_Bubble is real text in the DOM. Any advice Wick gives comes only from `docs/official-guidance.md` and links its source.

## Family_Avatar style
- One original cartoon Family_Avatar per Survivor_Type (adult, teen, child, infant, older adult) and Pet type (dog, cat, other): a hand-drawn inline SVG on the Simple_Stage, the Creator_Preview while the Active_Renderer is Simple, and the Share_Card; a chibi House_3D model, seen in three-quarter view, while the Active_Renderer is 3D.
- Same rounded shape language, thick soft outline, big simple faces, a distinct silhouette per type.
- Reactions: idle, cheer, wince, shrug, zombified, celebrate.
- Zombified variant: silly and harmless. Goofy grin, droopy arms, a wobble. No wounds, no blood, no gore.
- Dawn: celebrate in front of a rising sun.
- The same avatars, with the same saved look, appear on the Title_Screen, the Character_Creator, the Supplies_Hunt, the Night_Stage, the Finale, the Result screen and the Share_Card. Avatars are `aria-hidden="true"`; the name or label shows as visible text under each one, and every reaction that matters is also stated in text.

## Originality rules
- No character, name, logo, music, sound or look-alike from any existing game or film. No stock art.
- No logos or seals of FEMA, CDC, NWS, the Red Cross or any other organization.
- Fonts, images and sounds must be licensed OFL, CC0 or CC-BY, and each is listed in the Asset_Record (`docs/assets.md`) and credited in `README.md`.
- All 3D art is built in code from primitives. No downloaded 3D model, no texture image.

## Accessibility rules for dark scenes
- WCAG 2.1 AA: 4.5:1 for normal text, 3:1 for large text and for the boundaries of controls and icons. Every new text and background pair is covered by the Design_Token contrast unit test.
- Focus indicators are visible and at least 3:1 against adjacent colors.
- Status is never shown by color alone: add text or an icon.
- Text sits on solid or near-solid surfaces, not on fog, glow or the beam.
- Body text is at least 16 px at a 390 px viewport. No horizontal page scroll.
- Everything works by keyboard alone. Decorative art is hidden from screen readers. The 3D_Canvas is `aria-hidden="true"`, and every interaction with it has a DOM equivalent.
- The printed Field_Manual is black on white with no scene art, avatars or Wick.

## Review_Pass process
Every task that changes the UI includes a Review_Pass:
1. Take Playwright screenshots of every changed screen state at **1280 by 800** and **390 by 844**. Add **1440 by 900** for any change to the Night_Stage layout, a card, the Supplies_Hunt or the Character_Creator. When the House_View changes, shoot both renderers (3D and Simple).
2. Store them in `.playwright-mcp/`, which is git-ignored. Screenshots never go into version control.
3. Compare them with this file. Look for palette, shape, motion, contrast, layout and overflow differences. On cards, check that no card scrolls inside itself and that the whole card is inside the viewport. At 390 by 844, controls on the Supplies_Hunt and the Character_Creator are at least 44 by 44 CSS px.
4. Fix differences and re-shoot. At most **two** refinement passes per task.
5. If a difference remains after two passes, record it in `docs/blockers.md` and continue.
6. Record the pass count and result in `docs/progress-log.md` (Lanes B and C write it in their Lane_Log under `docs/progress-log/`).

## Art_Addendum: the 3D_Track (showtime spec)

The owner kept the 3D_Track at the Checkpoint on 2026-12-03. These rules add to the ones above, and win where an older sentence seems to differ.

### The 3D house
- House_3D is a cozy low-poly diorama: a dollhouse with the front wall removed. Kitchen, living room, front door hall and garage on the main floor; bedroom and bathroom upstairs; the basement below; the yard beside the house; the roof cut away.
- It is built only from three.js boxes, cylinders, spheres and capsules (and rounded or bevelled forms of them built in code), flat-shaded, with every color read from the Design_Tokens. No downloaded models, no textures, no post-processing.
- The Cutaway lifts exactly the walls, floor slabs and roof that would hide a Prop of the focused room. Floors and back walls of the focused room always stay.
- The Simple_Stage (2D SVG cross-section) is the fallback when WebGL2 is missing, the Three_Chunk fails or the context is lost, and it is the picture of the Graphics_Setting "Simple". Both renderers draw from the same Scene_State, so every rule here that names the House_View holds for both.
- The Graphics_Setting offers "3D" and "Simple". Adaptive Quality_Levels (`high`, `medium`, `low`, `simple`) step quality down on slow frames: lower pixel ratio, smaller shadow map, half the Particles, and finally the Simple_Stage.

### Camera and parallax
- The Camera_Rig keeps a fixed three-quarter angle: 45 degrees yaw, 30 degrees pitch down, one target per room.
- One Camera_Pan of 600 ms or less, on an ease-in-out curve, per room change. No pan when the room stays the same; an instant cut under reduced motion.
- Parallax order during a pan, from least to most movement: sky, far houses, the house, foreground fog. The Simple_Stage moves its room tiles as one layer.
- The optional View_Drag turns the view at most 15 degrees yaw and 8 degrees pitch either way and springs back in 600 ms or less. Nothing depends on it, and reduced motion ignores it.

### Scene layer order (back to front)
- House_3D: the sky backdrop, the far houses, House_3D with its Props, Item_Props, Family_Avatars and Wick (sorted by the depth buffer), the weather, the scene fog, all inside the 3D_Canvas. Then the DOM Vignette. Then the Card_Panel, the text and the controls above all scene art.
- Simple_Stage: sky, sunrise layer, far houses, the House_View with Props, Item_Props and Family_Avatars, weather, lighting, foreground fog. Then the Card_Panel and controls above all scene art.

### Lighting
- One cool moonlight (the only shadow caster) and one soft hemisphere light set the night. Warm point lights sit in lamps and candles, and the house windows glow.
- Light_Pools mark things that help the player. The Vignette darkens the edges of the Scene_Panel only; neither the Vignette nor the weather ever sits over text or the Card_Panel.
- Lights out is dramatic: the ambient (hemisphere) light drops to at most 35 percent of its value, every warm house light goes to 0, the windows turn the dark-window token color, and with at least one flashlight the Flashlight_Beam appears: one soft cone in flashlight yellow-white, opacity above 0 and at most 0.5, with a spotlight that lights a clear circle in the focused room.
- The Stormy_Sky (`--scene-sky-storm`) is clearly darker and greyer than the clear night sky (`--scene-sky-night`): at least 1.3 times less luminous and at most half the saturation.
- A Lightning_Event has 1 or 2 flashes, at most one event in any 8 seconds, never more than 3 flashes in any one second. Each flash briefly lights the sky, the house and the ground together, raises the ambient light to at most 3 times its value, stays below the WCAG 2.3.1 general-flash step, and then returns every light to the current Lighting_State.
- Warm colors in the scene: the lamps, candles, lit windows, flashlight, Wick's lantern, and the decorative sunrise and wildfire colors. The sunrise colors are the `--scene-sky-dawn`, `--scene-fog-dawn` and `--scene-moonlight-dawn` tokens in the scene block of `src/ui/styles/tokens.css`. The wildfire sky colors live in the same `--scene-*` block, named for the wildfire. Neither ever carries status.
- The Dawn_Mix (0 until hour 40, 1 at hour 72) moves the sky, fog and moonlight from night to sunrise. On a Zombified night it holds at the Fall_Hour.

### Weather
- Each Threat has its own Weather_Effects: hurricane rain and bent trees, a tornado funnel and debris, flood water (at most a quarter of the house height, never receding), a wildfire's orange smoky sky and embers, earthquake cracks (rounded lines) and tilted Props, winter snow and frosted windows, heat shimmer and a blazing sun, and dark far-house windows in a power outage.
- Particle_Budget_3D: 600 drawn instances above 480 CSS px and 250 at 480 CSS px or less, halved at the Quality_Levels `medium` and `low`. Particle_Budget_Simple: 60 and 30; the Simple_Stage draws no Particles. Each Particle effect on House_3D is one instanced mesh.
- Under reduced motion: 0 Particles, no sway, no flicker, no lightning; still forms only (bent trees, funnel, water at its level, smoky sky, Stormy_Sky, frosted and dark windows, cracks).
- The weather is always also stated in text ("Weather: ..."), for both renderers.

### What may animate
- DOM and SVG: `transform` and `opacity` only. Never width, height, top, left, margin or padding.
- House_3D: object position, rotation and scale, material opacity, light intensity, and light and sky colors only.
- One `requestAnimationFrame` loop, driven by the Render_Scheduler. House_3D renders only when something changes or an animation or ambient loop runs, and never while hidden. Ambient loops pause after 8 seconds with no change or input.

### Performance budgets
- Simple_Stage: at most 1200 SVG elements for the house, at most 120 animated elements, no Particles.
- House_3D: at most 150 draw calls and 150,000 triangles per frame; at most 1 shadow-casting light with a 2048 shadow map above 480 CSS px and 1024 at 480 CSS px or less (smaller at lower Quality_Levels); at most 8 point lights, 1 spotlight, 1 directional and 1 hemisphere light; pixel ratio capped at 2 (1.5 at 480 CSS px or less, 1 at `medium` and `low`).
- Frame time on the Baseline_GPU (the integrated AMD Radeon 780M, standing for ordinary laptops): 95th percentile frame interval of 20 ms or less, and 40 ms or less at 4x CPU throttling.
- The Three_Chunk is loaded by dynamic `import()` from our own origin, after the Title_Screen is interactive, with a 300 kB gzip target.

### Characters
- Family_Avatars on House_3D are chibi figures from rounded primitives: a capsule body, a sphere head about as wide as the body, short capsule limbs. At most 16 meshes each; Wick at most 12.
- The same model code and look data draw the avatar in the house and on the turntable stage of the 3D Creator_Preview, which turns slowly while reduced motion is off. While the Active_Renderer is Simple, and always on the Share_Card, the avatars are 2D SVG.
- Survivor_Look: skin tone, 8 hair styles, hair color, outfit color, accessory (none, glasses, hat, headphones, bow) and mobility aid (none, cane, wheelchair). Pet_Look: coat color, 6 coat patterns (solid, spots, patches, stripes, socks, tuxedo) and collar color. All from token-backed option lists.
- Every skin tone, hair style and mobility aid gets the same detail, size, reactions and role. A Survivor with a cane or a wheelchair cheers, winces and celebrates like everyone else.
- Reactions are poses made by object transforms (anticipation 150 ms or less, whole reaction 600 ms or less, no loop). The zombified variant keeps the skin tone and the mobility aid, uses the same droopy arms, goofy grin and wobble for everyone, and shows no wound, blood or gore.

### Title_Screen and Finale composition
- Title_Screen: the house at night seen from outside, lit windows glowing, a slow camera drift (still under reduced motion), Wick floating by the door, the "Zombie-Ready" logo in the Display_Font as a real level-1 heading, the question "Would your family survive 72 hours?" as text, one big Start button, and the Unofficial_Notice, all inside the viewport. The Simple_Stage house shows until House_3D is ready, with no shift of text or controls.
- Dawn_Finale: full screen, the sun rising over the house, the family cheering in the celebrate reaction, and the stars popping in one by one (each Star_Pop 600 ms or less, 400 ms or less apart), with "N of 3 stars" as text.
- Zombie_Finale: full screen, the family in the silly zombified shuffle, and the Fall_Hour stamped on the scene as a Stamped_Label with a Stamp_Thunk.
- Under reduced motion both show their final picture at once. Headline, hour and stars sit on solid panels, never on the sun, the glow or the fog.

### Items and the Supplies_Hunt
- Item_Props are small drawings of held items at their Search_Spot. They are warm only where they mark things that help the player.
- A Missing_Outline is a dashed empty outline (dashed edge lines with no fill on House_3D), always with a text equivalent in the Stage_Items_Status.
- The Supplies_Hunt follows the same palette, shape and motion rules as the Night_Stage.
