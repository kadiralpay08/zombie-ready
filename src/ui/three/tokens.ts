// Reads House_3D colors from the Design_Tokens through the computed CSS custom properties of
// :root, so the 3D scene and the DOM share one palette (Requirements 42.4, 53.4). This file holds
// no color values; a missing or malformed token throws, so the caller can fall back to Simple.
import { Color, SRGBColorSpace } from "three";
import { parseCssColor } from "./palette.ts";
import type { TokenName } from "./palette.ts";

/** Returns the raw value of a custom property (without the leading "--"), or "" if it is not set. */
export type TokenSource = (name: TokenName) => string;

export interface Palette {
  /** The token color in the renderer's working color space. Throws for a missing token. */
  color(name: TokenName): Color;
}

/** The computed custom properties of the document root. */
export function cssTokenSource(root: Element = document.documentElement): TokenSource {
  const style = getComputedStyle(root);
  return (name) => style.getPropertyValue(`--${name}`);
}

export function createPalette(source: TokenSource): Palette {
  const cache = new Map<TokenName, Color>();
  return {
    color(name) {
      const hit = cache.get(name);
      if (hit) return hit;
      const raw = source(name);
      const rgb = parseCssColor(raw);
      if (rgb === null) throw new Error(`House_3D: design token --${name} is missing or not a color (got "${raw.trim()}")`);
      const c = new Color().setRGB(rgb.r, rgb.g, rgb.b, SRGBColorSpace);
      cache.set(name, c);
      return c;
    },
  };
}
