// Focus helpers (Requirement 11.10 and the screen-change focus rule in the design).

/** Move focus to the first heading of a new screen. */
export function focusHeading(container: HTMLElement): void {
  const heading = container.querySelector<HTMLElement>("h2");
  if (heading === null) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: false });
}

/** Move focus to an error message or an invalid field, making the target focusable if needed. */
export function focusError(el: HTMLElement): void {
  if (!el.matches("input, select, textarea, button, a[href], [tabindex]")) el.setAttribute("tabindex", "-1");
  el.focus();
}