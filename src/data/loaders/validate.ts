// Shared catalog validation. A failure rejects the whole catalog: loaders validate
// every entry before returning anything, so no partial data is ever loaded. Pure.

export type CatalogName = "items" | "events" | "threats" | "cities" | "roomMap" | "decisions" | "decisionSchedule" | "goBag" | "searchSpotMap";

export class CatalogValidationError extends Error {
  readonly catalogName: CatalogName;
  readonly entryId: string;
  readonly reason: string;

  constructor(catalogName: CatalogName, entryId: string, reason: string) {
    super(`Catalog "${catalogName}", entry "${entryId}": ${reason}`);
    this.name = "CatalogValidationError";
    this.catalogName = catalogName;
    this.entryId = entryId;
    this.reason = reason;
  }
}

/** Throw a CatalogValidationError unless `condition` holds. */
export function check(condition: boolean, catalog: CatalogName, entryId: string, reason: string): asserts condition {
  if (!condition) throw new CatalogValidationError(catalog, entryId, reason);
}

/** A readable id for an entry that may be malformed. */
export function entryIdOf(entry: unknown, position: number): string {
  if (typeof entry === "object" && entry !== null && "id" in entry && typeof entry.id === "string" && entry.id !== "") {
    return entry.id;
  }
  return `#${position}`;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate every entry with `validateEntry`, which returns the typed entry or throws.
 * Also checks that ids are unique. Returns the typed list only if all entries pass.
 */
export function assertCatalog<T extends { readonly id: string }>(
  catalog: CatalogName,
  raw: unknown,
  validateEntry: (entry: unknown, entryId: string) => T,
): T[] {
  check(Array.isArray(raw), catalog, "(root)", "expected a list of entries");
  const seen = new Set<string>();
  const out: T[] = [];
  raw.forEach((entry, i) => {
    const id = entryIdOf(entry, i);
    const typed = validateEntry(entry, id);
    check(!seen.has(typed.id), catalog, typed.id, "duplicate id");
    seen.add(typed.id);
    out.push(typed);
  });
  return out;
}