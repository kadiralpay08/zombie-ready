// The capitalized label shown on every screen ("adult 1" -> "Adult 1"). Pure (Requirements 5.1, 5.4, 5.5, 27.1).

/**
 * Upper-case the first letter and keep the rest, including the numbering, unchanged.
 * Idempotent. A first character whose upper case is more than one character (such as "ß")
 * is left as is, so the rest of the label never shifts.
 */
export function capitalizeLabel(label: string): string {
  if (label.length === 0) return label;
  const first = label[0]!;
  const upper = first.toUpperCase();
  return upper.length === 1 ? upper + label.slice(1) : label;
}
