// Family_Avatars: one cartoon per survivor and pet, with a visible label and a reaction
// (Requirement 3). Built once; update() patches only what changed. DOM only; no game rules.
import { t } from "../../i18n/index.ts";
import type { Household } from "../../model/household.ts";
import { fromMarkup, h } from "../dom.ts";
import { labelOf, petLabel } from "../format.ts";
import { avatarSvg } from "../svg/art.ts";
import type { AvatarKind, AvatarReaction } from "../svg/art.ts";

/** Requirement 3.3: show at most this many, then "+N more". */
export const MAX_AVATARS = 8;

export interface AvatarMember {
  readonly id: string;
  readonly kind: AvatarKind;
  /** Visible text under the avatar: the name or the generated label. */
  readonly label: string;
}

export interface AvatarPlan {
  readonly shown: readonly AvatarMember[];
  /** Members that did not fit. */
  readonly more: number;
}

/** Survivors first, then pets, in household order; at most MAX_AVATARS are shown. */
export function planAvatars(household: Household): AvatarPlan {
  const all: AvatarMember[] = [
    ...household.survivors.map((s) => ({ id: s.id, kind: s.type, label: labelOf(household, s) })),
    ...household.pets.map((p) => ({ id: p.id, kind: p.type, label: petLabel(household, p) })),
  ];
  return { shown: all.slice(0, MAX_AVATARS), more: Math.max(0, all.length - MAX_AVATARS) };
}

/** Requirement 3.4: an Event that passes is cheered, one that fails is winced at, a zero meter zombifies. */
export function reactionForEvent(outcome: { readonly passed: boolean; readonly meterAfter: number }): AvatarReaction {
  if (outcome.meterAfter === 0) return "zombified";
  return outcome.passed ? "cheer" : "wince";
}

/** Requirement 3.5: a correct Decision_Answer cheers; a wrong or missing one shrugs. */
export function reactionForDecision(answer: "correct" | "wrong" | "unanswered"): AvatarReaction {
  return answer === "correct" ? "cheer" : "shrug";
}

/** Requirements 3.6 and 3.7: how the night ended. */
export function reactionForEnd(result: { readonly outcome: "zombified" | "dawn" }): AvatarReaction {
  return result.outcome === "dawn" ? "celebrate" : "zombified";
}

export interface AvatarMotion {
  /** Class for the gentle idle bob on the figure, or null. */
  readonly bob: string | null;
  /** Class for the one-shot squash-and-stretch of the reaction, or null. */
  readonly react: string | null;
}

/** Requirements 3.11 and 3.12: no motion class at all under reduced motion. */
export function avatarMotion(reaction: AvatarReaction, reduced: boolean): AvatarMotion {
  if (reduced) return { bob: null, react: null };
  return {
    bob: reaction === "zombified" ? null : "avatar--bob",
    react: reaction === "idle" ? null : `avatar--react-${reaction}`,
  };
}

const reducedMotion = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface AvatarsUpdate {
  /** Replay the reaction motion even if the reaction is the same as before (a new card). */
  readonly replay?: boolean;
}

export interface Avatars {
  readonly element: HTMLElement;
  update(household: Household, reaction: AvatarReaction, options?: AvatarsUpdate): void;
}

interface Slot {
  readonly member: AvatarMember;
  readonly item: HTMLLIElement;
  readonly art: HTMLElement;
  readonly state: HTMLElement;
  reaction: AvatarReaction | null;
  react: string | null;
}

export function createAvatars(): Avatars {
  const list = h("ul", { class: "avatars", "data-testid": "avatars", "aria-label": t("avatars.label") });
  let key = "";
  let slots: Slot[] = [];

  function build(plan: AvatarPlan): void {
    slots = plan.shown.map((member) => {
      const art = h("span", { class: "avatar__art", "aria-hidden": "true" });
      const state = h("span", { class: "visually-hidden" });
      const item = h(
        "li",
        { class: "avatar", "data-avatar": member.id, "data-kind": member.kind },
        art,
        h("span", { class: "avatar__label", text: member.label }),
        state,
      );
      return { member, item, art, state, reaction: null, react: null };
    });
    const more = plan.more > 0 ? [h("li", { class: "avatars__more", "data-testid": "avatars-more", text: t("avatars.more", { n: plan.more }) })] : [];
    list.replaceChildren(...slots.map((slot) => slot.item), ...more);
  }

  function show(slot: Slot, reaction: AvatarReaction, replay: boolean): void {
    const changed = slot.reaction !== reaction;
    if (!changed && !replay) return;
    const motion = avatarMotion(reaction, reducedMotion());
    if (changed) {
      slot.art.replaceChildren(fromMarkup(avatarSvg(slot.member.kind, reaction)));
      slot.item.dataset.reaction = reaction;
      slot.state.textContent = t(`avatar.state.${reaction}`);
      slot.item.classList.toggle("avatar--bob", motion.bob !== null);
    }
    if (slot.react !== null) slot.art.classList.remove(slot.react);
    slot.react = motion.react;
    if (motion.react !== null) {
      // Reading offsetWidth restarts the one-shot animation when the same class is added again.
      void slot.art.offsetWidth;
      slot.art.classList.add(motion.react);
    }
    slot.reaction = reaction;
  }

  return {
    element: list,
    update(household, reaction, options = {}) {
      const plan = planAvatars(household);
      const next = JSON.stringify(plan);
      if (next !== key) {
        key = next;
        build(plan);
      }
      for (const slot of slots) show(slot, reaction, options.replay === true);
    },
  };
}
