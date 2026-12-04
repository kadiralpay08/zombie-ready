// The Result invitation (showtime task 5.15): shown while the Hunt_Answers are empty. DOM only.
import { t } from "../../i18n/index.ts";
import type { ScreenContext } from "../context.ts";
import { h } from "../dom.ts";
import { setHuntStep } from "../screens/hunt.ts";

/** A short card with a button to the hunt, or null once the player has answered anything. */
export function huntInvite(ctx: ScreenContext): HTMLElement | null {
  if (Object.keys(ctx.store.getState().hunt).length > 0) return null;
  return h(
    "section",
    { class: "hunt-invite no-print", id: "hunt-invite", "aria-labelledby": "hunt-invite-title" },
    h("h3", { id: "hunt-invite-title", text: t("hunt.invite.heading") }),
    h("p", { text: t("hunt.invite.text") }),
    h("button", { type: "button", id: "hunt-invite-start", text: t("hunt.invite.button"), onclick: () => { setHuntStep("mode"); ctx.go("hunt"); } }),
  );
}
