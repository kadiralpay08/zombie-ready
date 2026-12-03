# Art direction: the cozy haunted house

Zombie-Ready looks like a cozy, friendly-spooky animated Halloween film: a cartoon haunted house at night, glowing ghosts, soft fog, warm light. It is never horror and is safe for readers aged 8 and older. No gore, no blood, no graphic injury.

All colors, sizes, spacing, radii, shadows and durations come from the Design_Tokens in `src/ui/styles/tokens.css`. Do not hard-code values in scenes or components.

## Palette
- Base: deep night blues (backgrounds, walls, sky).
- Glow: ghost greens and purples (accents, ghosts, highlights, stamped labels).
- Warm light: candle amber and flashlight yellow-white. This is the only warm color family. It marks things that help the player: the Courage_Candle, the Kit_Beam, windows, the dawn sun.
- Status colors (pass, fail) are always paired with text and an icon, never used alone.
- One palette for the whole app, defined once as tokens.

## Shape language
- Rounded shapes everywhere: round corners, pill buttons, blobby silhouettes, thick soft outlines.
- No sharp spikes, no jagged teeth, no dripping or melting edges on characters or lettering.
- Each Survivor_Type and Pet type has its own silhouette that stays distinguishable in grayscale.

## Animation principles
- Bouncy squash-and-stretch: an element squashes on landing and stretches on take-off, then settles.
- Every reaction lasts 600 ms or less and does not loop. The one exception is a gentle idle bob.
- Room slides last 600 ms or less. The candle flame may flicker while Low (30 or less, above 0).
- No screen shake. No lightning flash more than 3 times in any one second.
- Under `prefers-reduced-motion`: no squash-and-stretch, idle bob, flicker, beam animation, slides, fades, flashes or countdowns. Every state change appears instantly.

## Fog and light
- Fog is soft, low-contrast, layered inline SVG shapes behind and in front of the scene. It never covers text or controls.
- Light is warm and local: candle glow, flashlight beam, lit windows. Everything else stays in night blue.
- Cards and text always sit on a surface that meets the contrast rules below, never directly on fog or glow.
- Fog, glow and other scene art are decorative: `aria-hidden="true"` with an empty text alternative.

## Fonts
- Display_Font: used for headings and Stamped_Labels only. Self-hosted WOFF2 under the SIL Open Font License. Selection criterion: a friendly, hand-cut face with no dripping, melting or blood-like letterforms (this honors the no-gore rule). First choice: **Griffy**. Fallback if Griffy is hard to read at Stamped_Label sizes: **Mystery Quest**, with the same criterion. Record any switch in `docs/progress-log.md`.
- Body font: **Atkinson Hyperlegible**, for body text, card text and every text of 3 lines or more.
- Load all fonts from our own origin. No font service, no CDN.
- The retired font Special Elite is not used.

## Ghost_Guide: "Wick"
Wick is the app's mascot: a small, friendly lantern ghost. A round, pale ghost-green body with a wobbly hem, big kind eyes, a tiny smile, and a little lantern held in one stubby arm that glows warm amber. Wick cheers on a pass, winces in a friendly way on a fail, and speaks in short cartoon-spooky Speech_Bubbles. Wick is original, drawn as inline SVG, `aria-hidden="true"`; every Speech_Bubble is real text. Any advice Wick gives comes only from `docs/official-guidance.md` and links its source.

## Family_Avatar style
- One original hand-drawn cartoon inline SVG per Survivor_Type (adult, teen, child, infant, older adult) and Pet type (dog, cat, other).
- Same rounded shape language, thick soft outline, big simple faces, a distinct silhouette per type.
- Reactions: idle, cheer, wince, shrug, zombified, celebrate.
- Zombified variant: silly and harmless. Goofy grin, droopy arms, a wobble. No wounds, no blood, no gore.
- Dawn: celebrate in front of a rising sun.
- The same avatars appear on the Night_Stage, Result screen and Share_Card. Avatars are `aria-hidden="true"`; the name or label shows as visible text under each one, and every reaction that matters is also stated in text.

## Originality rules
- No character, name, logo, music, sound or look-alike from any existing game or film. No stock art.
- No logos or seals of FEMA, CDC, NWS, the Red Cross or any other organization.
- Fonts, images and sounds must be licensed OFL, CC0 or CC-BY, and each is listed in the Asset_Record (`docs/assets.md`) and credited in `README.md`.

## Accessibility rules for dark scenes
- WCAG 2.1 AA: 4.5:1 for normal text, 3:1 for large text and for the boundaries of controls and icons. Every new text and background pair is covered by the Design_Token contrast unit test.
- Focus indicators are visible and at least 3:1 against adjacent colors.
- Status is never shown by color alone: add text or an icon.
- Text sits on solid or near-solid surfaces, not on fog, glow or the beam.
- Body text is at least 16 px at a 390 px viewport. No horizontal page scroll.
- Everything works by keyboard alone. Decorative art is hidden from screen readers.
- The printed Field_Manual is black on white with no scene art, avatars or Wick.

## Review_Pass process
Every task that changes the UI includes a Review_Pass:
1. Take Playwright screenshots of every changed screen state at **1280 px** and **390 px** wide.
2. Store them in `.playwright-mcp/`, which is git-ignored. Screenshots never go into version control.
3. Compare them with this file. Look for palette, shape, motion, contrast, layout and overflow differences.
4. Fix differences and re-shoot. At most **two** refinement passes per task.
5. If a difference remains after two passes, record it in `docs/blockers.md` and continue.
6. Record the pass count and result in `docs/progress-log.md`.
