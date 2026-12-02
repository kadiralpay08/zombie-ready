// Export and import of the full App state as a JSON file (Requirement 9.6 to 9.9).
// The UI turns the text into a download and reads the chosen file; this module only
// converts and validates, using the same validator as persistence.ts. No DOM access.
import { parseState } from "./app-state.ts";
import type { AppState, StateCheck } from "./app-state.ts";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const EXPORT_FILE_NAME = "zombie-ready-plan.json";

export function exportState(state: AppState): string {
  return `${JSON.stringify(state, null, 2)}\n`;
}

/** Validate imported file text. Files over 5 MB are rejected before parsing. */
export function importState(text: string, byteLength: number = new TextEncoder().encode(text).length): StateCheck {
  if (byteLength > MAX_IMPORT_BYTES) return { ok: false, problem: { code: "tooLarge", path: "(file)" } };
  return parseState(text);
}