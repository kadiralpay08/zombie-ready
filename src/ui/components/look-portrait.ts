// Look portraits for the Character_Creator: one original cartoon figure per Survivor_Type and Pet type,
// drawn as inline SVG from a saved look. Every color is a Design_Token read through `var(--...)`.
// The figures are decorative: callers put them in an `aria-hidden` wrapper and show the name as text.
import type { PetType, SurvivorType } from "../../model/household.ts";
import type { PetLook, SurvivorLook } from "../../model/look.ts";

const OUTLINE = "stroke:var(--scene-outline);stroke-width:3;stroke-linejoin:round;stroke-linecap:round";

/** Body scale by Survivor_Type: five silhouettes that stay apart in grayscale (height and width differ). */
const SCALE: Readonly<Record<SurvivorType, { readonly s: number; readonly w: number }>> = {
  adult: { s: 1, w: 1 },
  teen: { s: 0.9, w: 0.86 },
  child: { s: 0.74, w: 0.9 },
  infant: { s: 0.52, w: 1.1 },
  olderAdult: { s: 0.94, w: 1.08 },
};

function fill(color: string): string {
  return `style="fill:${color};${OUTLINE}"`;
}

function hair(style: SurvivorLook["hairStyle"], color: string): { back: string; front: string } {
  const f = fill(color);
  const cap = `<path d="M26 31 C26 14 54 14 54 31 C50 24 44 22 40 22 C36 22 30 24 26 31 Z" ${f}/>`;
  switch (style) {
    case "short-crop":
      return { back: "", front: `<path d="M26.5 30 C25 15 55 15 53.5 30 C50 25 30 25 26.5 30 Z" ${f}/>` };
    case "curly":
      return {
        back: "",
        front: [28, 34, 40, 46, 52].map((x, i) => `<circle cx="${x}" cy="${i % 2 === 0 ? 22 : 18}" r="6" ${f}/>`).join(""),
      };
    case "long":
      return { back: `<rect x="23" y="20" width="34" height="38" rx="14" ${f}/>`, front: cap };
    case "ponytail":
      return { back: `<ellipse cx="59" cy="34" rx="5" ry="10" ${f}/>`, front: cap };
    case "bun":
      return { back: "", front: `<circle cx="40" cy="12" r="7" ${f}/>${cap}` };
    case "braids":
      return {
        back: `<rect x="22" y="28" width="7" height="28" rx="3.5" ${f}/><rect x="51" y="28" width="7" height="28" rx="3.5" ${f}/>`,
        front: cap,
      };
    case "coily":
      return {
        back: "",
        front: [25, 31, 37, 43, 49, 55].map((x, i) => `<circle cx="${x}" cy="${i % 2 === 0 ? 24 : 18}" r="6.5" ${f}/>`).join(""),
      };
    case "bald":
      return { back: "", front: "" };
  }
}

function accessory(kind: SurvivorLook["accessory"]): string {
  const line = `style="fill:none;stroke:var(--scene-outline);stroke-width:2.5;stroke-linecap:round"`;
  switch (kind) {
    case "glasses":
      return `<circle cx="34" cy="33" r="5" ${line}/><circle cx="46" cy="33" r="5" ${line}/><path d="M39 33 H41" ${line}/>`;
    case "hat":
      return `<ellipse cx="40" cy="22" rx="19" ry="5" ${fill("var(--candle-amber)")}/><path d="M29 22 C29 6 51 6 51 22 Z" ${fill("var(--ghost-purple-deep)")}/>`;
    case "headphones":
      return `<path d="M25 34 C23 8 57 8 55 34" style="fill:none;stroke:var(--scene-outline);stroke-width:4;stroke-linecap:round"/><rect x="21" y="30" width="8" height="12" rx="4" ${fill("var(--ghost-green-deep)")}/><rect x="51" y="30" width="8" height="12" rx="4" ${fill("var(--ghost-green-deep)")}/>`;
    case "bow":
      return `<ellipse cx="53" cy="17" rx="6" ry="4" transform="rotate(-25 53 17)" ${fill("var(--outfit-4)")}/><ellipse cx="63" cy="14" rx="6" ry="4" transform="rotate(25 63 14)" ${fill("var(--outfit-4)")}/><circle cx="58" cy="16" r="3" ${fill("var(--outfit-4)")}/>`;
    case "none":
      return "";
  }
}

function mobility(kind: SurvivorLook["mobilityAid"]): { behind: string; front: string } {
  switch (kind) {
    case "cane":
      return {
        behind: "",
        front: `<path d="M64 60 V92 M64 60 C64 52 72 52 72 58" style="fill:none;stroke:var(--scene-outline);stroke-width:4.5;stroke-linecap:round"/>`,
      };
    case "wheelchair":
      return {
        behind: "",
        front: `<circle cx="40" cy="88" r="14" style="fill:none;stroke:var(--scene-outline);stroke-width:4.5"/><circle cx="40" cy="88" r="3" ${fill("var(--scene-metal)")}/><path d="M22 70 V86 H36" style="fill:none;stroke:var(--scene-outline);stroke-width:4.5;stroke-linecap:round"/>`,
      };
    case "none":
      return { behind: "", front: "" };
  }
}

/** The face: two dots and a small smile, the same for everyone. */
const FACE = `<circle cx="34.5" cy="34" r="2" style="fill:var(--scene-outline)"/><circle cx="45.5" cy="34" r="2" style="fill:var(--scene-outline)"/><path d="M36 40 Q40 44 44 40" style="fill:none;stroke:var(--scene-outline);stroke-width:2;stroke-linecap:round"/>`;

/** Crop windows of the shared 80 by 100 figure box, for the option thumbnails. */
export type PortraitCrop = "full" | "head" | "body";
const VIEWBOX: Readonly<Record<PortraitCrop, string>> = { full: "0 0 80 100", head: "14 2 52 52", body: "0 44 80 56" };

/** One Survivor as inline SVG markup (an `svg` element string). */
export function survivorPortrait(type: SurvivorType, look: SurvivorLook, crop: PortraitCrop = "full"): string {
  const { s, w } = SCALE[type];
  const skin = `var(--${look.skinTone})`;
  const hairColor = `var(--hair-${look.hairColor})`;
  const outfit = `var(--${look.outfitColor})`;
  const h = hair(look.hairStyle, hairColor);
  const aid = mobility(look.mobilityAid);
  const seated = look.mobilityAid === "wheelchair";
  const stoop = type === "olderAdult" ? "translate(2 3)" : "";
  // Full figures scale from the feet; the head and body crops show the adult size so the option reads clearly.
  const scale = crop === "full" ? `translate(40 98) scale(${w * s} ${s}) translate(-40 -98)` : "";
  const legs = seated
    ? ""
    : `<rect x="29" y="74" width="9" height="22" rx="4.5" ${fill(`var(--night-700)`)}/><rect x="42" y="74" width="9" height="22" rx="4.5" ${fill(`var(--night-700)`)}/>`;
  const body = `<rect x="27" y="48" width="26" height="34" rx="12" ${fill(outfit)}/><rect x="19" y="52" width="9" height="22" rx="4.5" ${fill(skin)}/><rect x="52" y="52" width="9" height="22" rx="4.5" ${fill(skin)}/>`;
  const head = `<g transform="${stoop}">${h.back}<circle cx="40" cy="33" r="15" ${fill(skin)}/>${FACE}${h.front}${accessory(look.accessory)}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX[crop]}" class="portrait portrait--${type}" focusable="false" aria-hidden="true"><g transform="${scale}">${aid.behind}${legs}${body}${head}${aid.front}</g></svg>`;
}

function petPattern(pattern: PetLook["coatPattern"]): string {
  const mark = `style="fill:var(--night-900);fill-opacity:0.55"`;
  const white = `style="fill:var(--coat-white);${OUTLINE.replace("stroke-width:3", "stroke-width:2")}"`;
  switch (pattern) {
    case "spots":
      return `<circle cx="28" cy="66" r="4" ${mark}/><circle cx="52" cy="62" r="5" ${mark}/><circle cx="44" cy="78" r="3.5" ${mark}/>`;
    case "patches":
      return `<ellipse cx="30" cy="68" rx="9" ry="7" ${mark}/><ellipse cx="53" cy="74" rx="8" ry="6" ${mark}/>`;
    case "stripes":
      return `<path d="M30 56 L34 70 M40 54 L42 72 M50 56 L48 70" style="fill:none;stroke:var(--night-900);stroke-opacity:0.55;stroke-width:3.5;stroke-linecap:round"/>`;
    case "socks":
      return `<rect x="22" y="82" width="12" height="9" rx="4.5" ${white}/><rect x="46" y="82" width="12" height="9" rx="4.5" ${white}/>`;
    case "tuxedo":
      return `<ellipse cx="40" cy="70" rx="9" ry="13" ${white}/>`;
    case "solid":
      return "";
  }
}

/** One Pet as inline SVG markup. A dog has floppy ears, a cat has round ears and a tail, any other pet is a small blob with a tuft. */
export function petPortrait(type: PetType, look: PetLook, crop: PortraitCrop = "full"): string {
  const coat = `var(--coat-${look.coatColor})`;
  const collar = `var(--${look.collarColor})`;
  const f = fill(coat);
  const ears =
    type === "dog"
      ? `<ellipse cx="22" cy="44" rx="7" ry="13" transform="rotate(15 22 44)" ${fill(`var(--coat-brown)`)}/><ellipse cx="58" cy="44" rx="7" ry="13" transform="rotate(-15 58 44)" ${fill(`var(--coat-brown)`)}/>`
      : type === "cat"
        ? `<path d="M23 40 L25 22 L38 32 Z" ${f}/><path d="M57 40 L55 22 L42 32 Z" ${f}/>`
        : `<circle cx="27" cy="30" r="7" ${f}/><circle cx="53" cy="30" r="7" ${f}/>`;
  const tail =
    type === "cat"
      ? `<path d="M60 84 C76 80 76 62 68 60" style="fill:none;stroke:var(--scene-outline);stroke-width:9;stroke-linecap:round"/><path d="M60 84 C76 80 76 62 68 60" style="fill:none;stroke:${coat};stroke-width:4.5;stroke-linecap:round"/>`
      : type === "dog"
        ? `<path d="M62 78 C72 74 72 66 68 62" style="fill:none;stroke:var(--scene-outline);stroke-width:9;stroke-linecap:round"/><path d="M62 78 C72 74 72 66 68 62" style="fill:none;stroke:${coat};stroke-width:4.5;stroke-linecap:round"/>`
        : `<circle cx="64" cy="84" r="4" ${f}/>`;
  const snout = type === "dog" ? `<ellipse cx="40" cy="44" rx="8" ry="6" ${fill("var(--coat-cream)")}/><ellipse cx="40" cy="41.5" rx="3" ry="2" style="fill:var(--scene-outline)"/>` : `<ellipse cx="40" cy="43" rx="2.2" ry="1.6" style="fill:var(--scene-outline)"/>`;
  const whiskers = type === "cat" ? `<path d="M26 44 H33 M26 48 L33 46 M54 44 H47 M54 48 L47 46" style="fill:none;stroke:var(--scene-outline);stroke-width:1.8;stroke-linecap:round"/>` : "";
  const body = `<ellipse cx="40" cy="74" rx="24" ry="18" ${f}/>${petPattern(look.coatPattern)}<rect x="24" y="84" width="9" height="11" rx="4.5" ${f}/><rect x="47" y="84" width="9" height="11" rx="4.5" ${f}/>`;
  const head = `${ears}<circle cx="40" cy="38" r="17" ${f}/><circle cx="34" cy="35" r="2.2" style="fill:var(--scene-outline)"/><circle cx="46" cy="35" r="2.2" style="fill:var(--scene-outline)"/>${snout}${whiskers}`;
  const collarBand = `<rect x="29" y="52" width="22" height="6" rx="3" ${fill(collar)}/>`;
  const box = crop === "full" ? VIEWBOX.full : crop === "head" ? "14 14 52 46" : "6 48 68 50";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" class="portrait portrait--${type}" focusable="false" aria-hidden="true">${tail}${body}${head}${collarBand}</svg>`;
}
