// Source links for a line of advice. A line can draw on several guidance sections, and each
// one gets its own link (playtest fix 9).
import { t } from "../../i18n/index.ts";
import { h } from "../dom.ts";
import { sourceText } from "../format.ts";

export function sourceLinks(urls: readonly string[]): HTMLSpanElement {
  const label = urls.length > 1 ? t("night.sources") : `${t("supplies.source")}:`;
  const span = h("span", { class: "sources" }, `${label} `);
  urls.forEach((url, i) => {
    if (i > 0) span.append(", ");
    span.append(h("a", { class: "source", href: url, target: "_blank", rel: "noopener" }, sourceText(url)));
  });
  return span;
}