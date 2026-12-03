import { describe, expect, it } from "vitest";
import { capitalizeFirst, fillStory } from "../../../src/ui/format.ts";

// Playtest fix 5: a generated label that starts a sentence is capitalized.
describe("story names", () => {
  it("capitalizes a label that starts the story or a sentence", () => {
    expect(fillStory("{name} looks around.", "adult 1")).toBe("Adult 1 looks around.");
    expect(fillStory("The lights go out. {name} grabs a flashlight.", "child 2")).toBe("The lights go out. Child 2 grabs a flashlight.");
    expect(fillStory("\"Evacuate now!\" {name} runs.", "teen 1")).toBe("\"Evacuate now!\" Teen 1 runs.");
  });

  it("leaves a label in the middle of a sentence alone", () => {
    expect(fillStory("Where is {name}?", "adult 1")).toBe("Where is adult 1?");
    expect(fillStory("Out comes {name}'s phone.", "Maria")).toBe("Out comes Maria's phone.");
  });

  it("capitalizes only the first letter", () => {
    expect([capitalizeFirst("older adult 1"), capitalizeFirst("Ana"), capitalizeFirst("")]).toEqual(["Older adult 1", "Ana", ""]);
  });
});