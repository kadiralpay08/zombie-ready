// Still_Kit_Choice (showtime Requirement 21): in the still Flashlight_Moment under reduced motion,
// a plain button picks up the lit kit, so the Beam_Finder Badge does not depend on moving a beam.
// No timer, no movement, no animation. DOM only; the moment decides what the pick means.
import { t } from "../../i18n/index.ts";
import { h } from "../dom.ts";

export interface StillKitChoiceInput {
  /** The kit's place in words, for example "behind the sofa". */
  readonly spotText: string;
  /** Called once, when the user picks up the kit. */
  readonly onPick: () => void;
}

/** The button "Pick up the kit: {spot}", operable by keyboard (Enter and Space, as any button). */
export function createStillKitChoice(input: StillKitChoiceInput): HTMLButtonElement {
  let picked = false;
  const button = h("button", {
    type: "button",
    class: "flashlight__pick",
    "data-testid": "still-kit-choice",
    text: t("flashlight.static.pick", { spot: input.spotText }),
    onclick: () => {
      if (picked) return;
      picked = true;
      button.disabled = true;
      input.onPick();
    },
  }) as HTMLButtonElement;
  return button;
}
