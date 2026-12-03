import { describe, expect, it } from "vitest";
import { t } from "../../../src/i18n/index.ts";
import { EMPTY_HOUSEHOLD, PET_TYPES, SURVIVOR_TYPES, addPet, addSurvivor } from "../../../src/model/household.ts";
import type { Household } from "../../../src/model/household.ts";
import {
  MAX_AVATARS,
  avatarMotion,
  planAvatars,
  reactionForDecision,
  reactionForEnd,
  reactionForEvent,
} from "../../../src/ui/components/avatars.ts";
import { AVATAR_KINDS, AVATAR_REACTIONS, avatarSvg } from "../../../src/ui/svg/art.ts";

function household(survivors: number, pets: number, named = false): Household {
  let h = EMPTY_HOUSEHOLD;
  for (let i = 0; i < survivors; i++) h = addSurvivor(h, { type: "adult", name: named ? `Sam ${i + 1}` : null });
  for (let i = 0; i < pets; i++) h = addPet(h, "dog");
  return h;
}

describe("Family_Avatars plan", () => {
  it("shows one avatar for each survivor and each pet", () => {
    const plan = planAvatars(household(3, 2));
    expect(plan.shown).toHaveLength(5);
    expect(plan.more).toBe(0);
    expect(plan.shown.map((m) => m.kind)).toEqual(["adult", "adult", "adult", "dog", "dog"]);
  });

  it("draws each member from its own type", () => {
    let h = EMPTY_HOUSEHOLD;
    for (const type of SURVIVOR_TYPES) h = addSurvivor(h, { type, name: null });
    for (const type of PET_TYPES) h = addPet(h, type);
    expect(planAvatars(h).shown.map((m) => m.kind)).toEqual([...SURVIVOR_TYPES, ...PET_TYPES]);
  });

  it("shows at most 8 and counts the rest as '+N more'", () => {
    expect(MAX_AVATARS).toBe(8);
    const plan = planAvatars(household(7, 3));
    expect(plan.shown).toHaveLength(8);
    expect(plan.more).toBe(2);
    expect(t("avatars.more", { n: plan.more })).toBe("+2 more");
    expect(planAvatars(household(8, 0)).more).toBe(0);
    expect(planAvatars(household(9, 0)).more).toBe(1);
  });

  it("labels each avatar with the name or the generated label", () => {
    const named = planAvatars(household(2, 0, true));
    expect(named.shown.map((m) => m.label)).toEqual(["Sam 1", "Sam 2"]);
    const generated = planAvatars(household(2, 1));
    expect(generated.shown.map((m) => m.label)).toEqual(["adult 1", "adult 2", "dog 1"]);
    for (const m of generated.shown) expect(m.label.trim()).not.toBe("");
  });
});

describe("Family_Avatars art", () => {
  it("every avatar is aria-hidden inline SVG with no text", () => {
    for (const kind of AVATAR_KINDS) {
      for (const reaction of AVATAR_REACTIONS) {
        const markup = avatarSvg(kind, reaction);
        expect(markup.startsWith("<svg")).toBe(true);
        expect(markup).toContain('aria-hidden="true"');
        expect(markup).not.toMatch(/<text\b|<title\b/);
      }
    }
  });

  it("each type has its own drawing, in every reaction", () => {
    for (const reaction of AVATAR_REACTIONS) {
      const drawings = new Set(AVATAR_KINDS.map((kind) => avatarSvg(kind, reaction)));
      expect(drawings.size).toBe(AVATAR_KINDS.length);
    }
  });

  it("each reaction changes the drawing of every type", () => {
    for (const kind of AVATAR_KINDS) {
      const drawings = new Set(AVATAR_REACTIONS.map((reaction) => avatarSvg(kind, reaction)));
      expect(drawings.size).toBe(AVATAR_REACTIONS.length);
    }
  });

  it("only the celebration has a sun, and the zombie variant is marked", () => {
    for (const kind of AVATAR_KINDS) {
      expect(avatarSvg(kind, "celebrate")).toContain("av-sun");
      expect(avatarSvg(kind, "cheer")).not.toContain("av-sun");
      expect(avatarSvg(kind, "zombified")).toContain("avatar-svg--zombified");
    }
  });
});

describe("Family_Avatars reactions and motion", () => {
  it("maps events, decisions and endings to reactions", () => {
    expect(reactionForEvent({ passed: true, meterAfter: 90 })).toBe("cheer");
    expect(reactionForEvent({ passed: false, meterAfter: 70 })).toBe("wince");
    expect(reactionForEvent({ passed: false, meterAfter: 0 })).toBe("zombified");
    expect(reactionForDecision("correct")).toBe("cheer");
    expect(reactionForDecision("wrong")).toBe("shrug");
    expect(reactionForDecision("unanswered")).toBe("shrug");
    expect(reactionForEnd({ outcome: "dawn" })).toBe("celebrate");
    expect(reactionForEnd({ outcome: "zombified" })).toBe("zombified");
  });

  it("adds a one-shot reaction class and an idle bob when motion is allowed", () => {
    expect(avatarMotion("cheer", false)).toEqual({ bob: "avatar--bob", react: "avatar--react-cheer" });
    expect(avatarMotion("idle", false)).toEqual({ bob: "avatar--bob", react: null });
    expect(avatarMotion("zombified", false).bob).toBeNull();
  });

  it("adds no motion class under reduced motion", () => {
    for (const reaction of AVATAR_REACTIONS) expect(avatarMotion(reaction, true)).toEqual({ bob: null, react: null });
  });
});
