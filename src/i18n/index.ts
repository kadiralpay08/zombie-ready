// String access. Every user-facing string lives in en.json; keys stay stable so a
// translation file can be added later. Pure.
import en from "./en.json";

export type Strings = Readonly<Record<string, string>>;
export const STRINGS: Strings = en;

/**
 * Look up a string and fill "{name}" placeholders. An unknown key returns the key itself,
 * so a missing string is visible on screen and caught by the tests instead of crashing.
 */
export function t(key: string, params: Readonly<Record<string, string | number>> = {}, strings: Strings = STRINGS): string {
  const template = strings[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export function hasString(key: string, strings: Strings = STRINGS): boolean {
  return key in strings;
}