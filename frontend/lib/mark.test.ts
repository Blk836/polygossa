import { describe, expect, it } from "vitest";
import { markSvg } from "./mark";

const letters = (svg: string) => [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);

describe("markSvg", () => {
  it("draws four tiles with the brand's first four letters", () => {
    const svg = markSvg("Lexo");
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg.match(/<rect /g)).toHaveLength(4);
    expect(letters(svg)).toEqual(["L", "E", "X", "O"]);
  });

  it("leaves the fourth tile blank for a three-letter name", () => {
    const svg = markSvg("Abc");
    expect(svg.match(/<rect /g)).toHaveLength(4);
    expect(letters(svg)).toEqual(["A", "B", "C"]);
  });

  it("fills only the first tile with honey", () => {
    const fills = [...markSvg("Polygossa").matchAll(/<rect [^>]*fill="([^"]+)"/g)].map((m) => m[1]);
    expect(fills[0]).not.toBe(fills[1]);
    expect(new Set(fills.slice(1)).size).toBe(1);
  });

});
