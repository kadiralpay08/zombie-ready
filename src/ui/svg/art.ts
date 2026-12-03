// Hand-drawn cartoon art as inline SVG markup. Colors come from CSS classes that use the
// design tokens (styles/identity.css), so the markup has no color values. Every piece here
// is decorative: the text next to it carries the meaning, so each SVG is aria-hidden and
// hidden in print (data-decorative).

const svg = (viewBox: string, cls: string, body: string): string =>
  `<svg class="${cls}" viewBox="${viewBox}" aria-hidden="true" focusable="false" data-decorative>${body}</svg>`;

/** A goofy shambling zombie, arms out, one eye bigger than the other. */
const LURKING = `
<path class="ink-line z-skin" d="M34 22c6-9 24-10 31-1 6 8 5 20 1 27-4 6-11 9-17 9-8 0-14-3-17-9-4-7-4-18 2-26z"/>
<path class="ink-line z-hair" d="M36 20c3-6 9-8 14-5 4-4 10-3 13 1"/>
<circle class="ink-line z-eye" cx="41" cy="34" r="6.5"/>
<circle class="z-pupil" cx="42.5" cy="35" r="2.4"/>
<circle class="ink-line z-eye" cx="58" cy="33" r="4"/>
<circle class="z-pupil" cx="57.5" cy="33.5" r="1.6"/>
<path class="ink-line" d="M40 47c4 3 12 3 17-1"/>
<path class="ink-thin" d="M43 45v4M48 46v4M53 45v4"/>
<path class="ink-line z-shirt" d="M33 56c5 4 26 4 32 0l4 32H30z"/>
<path class="ink-thin" d="M44 66l3 5 3-5M58 74h5"/>
<path class="ink-line z-skin" d="M34 60c-9 1-17 4-24 6-3 1-3 6 1 6 8-1 16-3 24-4M64 60c9 0 17 2 24 3 3 1 3 6-1 6-8 0-16-1-24-2"/>
<path class="ink-line" d="M38 88l-2 9M60 88l2 9"/>`;

/** The same zombie, eyes shut and yawning, with the sun coming up behind it. */
const DAWN = `
<circle class="ink-line z-sun" cx="74" cy="30" r="14"/>
<path class="ink-thin z-rays" d="M74 8v6M90 14l-4 4M96 30h-6M58 14l4 4"/>
<path class="ink-line z-skin" d="M24 30c6-9 24-10 31-1 6 8 5 20 1 27-4 6-11 9-17 9-8 0-14-3-17-9-4-7-4-18 2-26z"/>
<path class="ink-line" d="M28 40c3 2 7 2 9 0M45 40c3 2 7 2 9 0"/>
<ellipse class="ink-line z-mouth" cx="40" cy="54" rx="5" ry="6"/>
<path class="ink-thin" d="M58 22l4-3M63 26l5-2"/>
<path class="ink-line z-shirt" d="M23 64c5 4 26 4 32 0l4 30H20z"/>
<path class="ink-line z-skin" d="M24 70c-6-6-8-14-5-20M54 70c6-6 8-14 5-20"/>`;

/** A sleepy zombie head for the clock when the household sees dawn. */
export const zombieLurking = (cls = "zombie"): string => svg("0 0 100 100", cls, LURKING);
export const zombieDawn = (cls = "zombie"): string => svg("0 0 100 100", cls, DAWN);

/** A hand-drawn tick for PASS and a cross for FAIL, used next to the text. */
export const passIcon = (): string =>
  svg("0 0 24 24", "icon icon--pass", `<path class="ink-line" d="M4 13c3 2 5 5 6 6 3-6 6-10 10-14"/>`);
export const failIcon = (): string =>
  svg("0 0 24 24", "icon icon--fail", `<path class="ink-line" d="M5 5c5 4 9 9 14 14M19 5c-5 4-9 9-14 14"/>`);

/** A torn strip of duct tape across the top edge of a component. */
export const tapeStrip = (): string =>
  svg("0 0 120 24", "tape", `<path class="tape-fill" d="M2 4l6 2 5-3 7 2 6-2 8 3 7-2 9 2 8-3 7 3 8-2 7 2 9-2 8 3 6-2 7 2 4-1v16l-5 2-7-3-6 2-8-2-7 3-9-2-6 2-8-3-7 2-9-1-6 2-8-3-6 2-7-1-6 2-5-2z"/><path class="tape-lines" d="M10 9h100M10 15h100"/>`);

/** Every markup string exported here, for the accessibility tests. */
export const ALL_ART: Readonly<Record<string, string>> = {
  zombieLurking: zombieLurking(),
  zombieDawn: zombieDawn(),
  passIcon: passIcon(),
  failIcon: failIcon(),
  tapeStrip: tapeStrip(),
};