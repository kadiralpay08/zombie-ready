// Input validation helpers for the forms. Pure. Each returns the value to keep
// and an error key for the UI (null when the input is valid).
import { MAX_COUNT } from "./inventory.ts";
import type { PetType, SurvivorType } from "./household.ts";
import { isPetType, isSurvivorType } from "./household.ts";

export const NAME_MAX_LENGTH = 50;

export type CountError = "count.invalid";
export type NameError = "name.tooLong";
export type TypeRequiredError = "type.required";

export interface Checked<T, E> {
  readonly value: T;
  readonly error: E | null;
}

/**
 * A typed count must be a whole number from 0 to 9999. On any other input the last valid
 * value is kept and an error is returned (Requirement 2.5).
 */
export function checkCount(input: string, lastValid: number): Checked<number, CountError> {
  const text = input.trim();
  if (!/^\d+$/.test(text)) return { value: lastValid, error: "count.invalid" };
  const n = Number(text);
  if (!Number.isSafeInteger(n) || n > MAX_COUNT) return { value: lastValid, error: "count.invalid" };
  return { value: n, error: null };
}

/**
 * Names are trimmed. An empty or whitespace-only name means no name. A trimmed name longer
 * than 50 characters is rejected, and the entered text is kept for the user to fix.
 */
export function checkName(input: string): Checked<string | null, NameError> {
  const trimmed = input.trim();
  if (trimmed === "") return { value: null, error: null };
  if ([...trimmed].length > NAME_MAX_LENGTH) return { value: trimmed, error: "name.tooLong" };
  return { value: trimmed, error: null };
}

export function checkSurvivorType(input: unknown): Checked<SurvivorType | null, TypeRequiredError> {
  return isSurvivorType(input) ? { value: input, error: null } : { value: null, error: "type.required" };
}

export function checkPetType(input: unknown): Checked<PetType | null, TypeRequiredError> {
  return isPetType(input) ? { value: input, error: null } : { value: null, error: "type.required" };
}