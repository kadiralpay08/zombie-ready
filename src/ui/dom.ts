// Small DOM helpers. All copy passed to them comes from t() (en.json).

export type Child = Node | string | number | null | undefined | false;
export type Handler = (event: Event) => void;
export type Props = Readonly<Record<string, string | number | boolean | null | undefined | Handler>>;

/** Keys set as element properties rather than attributes. */
const PROPERTIES = new Set(["value", "checked", "disabled", "hidden", "selected"]);

/**
 * Create an element. "text" sets textContent, "class" sets className, "onclick"-style keys
 * add listeners, and every other key becomes an attribute (true means present, false or
 * null means absent).
 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (typeof value === "function") {
      el.addEventListener(key.slice(2), value);
    } else if (key === "text") {
      if (value !== null && value !== undefined && value !== false) el.textContent = String(value);
    } else if (key === "class") {
      if (typeof value === "string") el.className = value;
    } else if (PROPERTIES.has(key)) {
      Reflect.set(el, key, key === "value" ? String(value ?? "") : value === true);
    } else if (value !== null && value !== undefined && value !== false) {
      el.setAttribute(key, value === true ? "" : String(value));
    }
  }
  append(el, children);
  return el;
}

export function append(parent: Node, children: readonly Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    parent.appendChild(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
  }
}

/** Run a re-render and put keyboard focus back on the element with the same id. */
export function keepFocus(render: () => void): void {
  const active = document.activeElement;
  const id = active instanceof HTMLElement ? active.id : "";
  render();
  if (id === "") return;
  const again = document.getElementById(id);
  if (again instanceof HTMLElement && again !== document.activeElement) again.focus();
}

/** Parse trusted, static markup from this codebase (used for inline SVG). */
export function fromMarkup(markup: string): DocumentFragment {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return template.content;
}