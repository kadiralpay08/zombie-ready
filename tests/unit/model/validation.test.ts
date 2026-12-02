import { describe, expect, it } from "vitest";
import { checkCount, checkName, checkPetType, checkSurvivorType } from "../../../src/model/validation.ts";

describe("validation", () => {
  it("accepts whole numbers from 0 to 9999", () => {
    expect(checkCount("0", 5)).toEqual({ value: 0, error: null });
    expect(checkCount(" 9999 ", 5)).toEqual({ value: 9999, error: null });
  });

  it.each(["-1", "1.5", "abc", "", "10000", "1e3", "0x10"])("rejects %j and keeps the last valid value", (input) => {
    expect(checkCount(input, 7)).toEqual({ value: 7, error: "count.invalid" });
  });

  it("trims names and treats blank names as no name", () => {
    expect(checkName("  Ana  ")).toEqual({ value: "Ana", error: null });
    expect(checkName("   ")).toEqual({ value: null, error: null });
    expect(checkName("x".repeat(50))).toEqual({ value: "x".repeat(50), error: null });
  });

  it("rejects names longer than 50 characters", () => {
    expect(checkName("x".repeat(51)).error).toBe("name.tooLong");
  });

  it("requires a survivor or pet type", () => {
    expect(checkSurvivorType("teen")).toEqual({ value: "teen", error: null });
    expect(checkSurvivorType("")).toEqual({ value: null, error: "type.required" });
    expect(checkPetType("cat")).toEqual({ value: "cat", error: null });
    expect(checkPetType(undefined)).toEqual({ value: null, error: "type.required" });
  });
});