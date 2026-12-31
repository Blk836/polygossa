import { describe, expect, it } from "vitest";
import { brandName, DEFAULT_BRAND, markLetters } from "./brand";

describe("brandName", () => {
  it("defaults to Polygossa", () => {
    expect(DEFAULT_BRAND).toBe("Polygossa");
    expect(brandName(undefined)).toBe("Polygossa");
  });

  it("treats a blank setting as unset", () => {
    expect(brandName("")).toBe("Polygossa");
    expect(brandName("   ")).toBe("Polygossa");
  });

  it("uses the configured name, trimmed", () => {
    expect(brandName("Acme Read")).toBe("Acme Read");
    expect(brandName("  Acme  ")).toBe("Acme");
  });
});

describe("markLetters", () => {
  it("takes the first four letters of the brand, in capitals", () => {
    expect(markLetters("Polygossa")).toEqual(["P", "O", "L", "Y"]);
    expect(markLetters("Lexo")).toEqual(["L", "E", "X", "O"]);
  });

  it("skips spaces and other non-letters", () => {
    expect(markLetters("Acme Read")).toEqual(["A", "C", "M", "E"]);
    expect(markLetters("A-b c.d")).toEqual(["A", "B", "C", "D"]);
  });

  it("leaves the missing tiles blank for a short name", () => {
    expect(markLetters("Abc")).toEqual(["A", "B", "C", ""]);
  });

  it("keeps accented letters", () => {
    expect(markLetters("élan")).toEqual(["É", "L", "A", "N"]);
  });
});
