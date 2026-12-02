// Deterministic story-variant choice. The seed only ever picks which story line is shown;
// scoring.ts never reads it, so outcomes do not depend on the seed. Pure.

export type Seed = number | string;

/** 32-bit FNV-1a hash of a string. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** One step of the xorshift32 generator. */
export function xorshift32(state: number): number {
  let x = state >>> 0 || 1;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x >>> 0;
}

/** Index of the story variant to show for one event. Without a seed the first variant is used. */
export function variantIndex(seed: Seed | undefined, eventId: string, count: number): number {
  if (seed === undefined || count <= 1) return 0;
  return xorshift32(hashString(`${String(seed)}:${eventId}`)) % count;
}