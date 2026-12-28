import { describe, expect, it } from "vitest";
import { carryMarks, markPieces } from "./fix-marks";

function parse(shown: string) {
  const marks: { start: number; end: number }[] = [];
  let text = "";
  for (const c of shown) {
    if (c === "[") marks.push({ start: text.length, end: text.length });
    else if (c === "]") marks[marks.length - 1].end = text.length;
    else text += c;
  }
  return { text, marks };
}

function carried(before: string, now: string) {
  const { text, marks } = parse(before);
  return markPieces(now, carryMarks(text, marks, now)).map((p) => (p.marked ? `[${p.text}]` : p.text)).join("");
}

describe("carrying highlights to the text as it is edited", () => {
  it("keeps them while nothing has changed", () => {
    expect(carried("[la] p[e]re", "la pere")).toBe("[la] p[e]re");
    expect(carried("et[] parlons", "et parlons")).toBe("et[] parlons");
    expect(carried("[]suis allée", "suis allée")).toBe("[]suis allée");
    expect(carried("je suis[]", "je suis")).toBe("je suis[]");
  });

  it("drops only the edited word's, right or wrong", () => {
    expect(carried("[la] gros p[e]re", "le gros pere")).toBe("le gros p[e]re");
    expect(carried("[la] gros p[e]re", "lx gros pere")).toBe("lx gros p[e]re");
    expect(carried("[la] gros p[e]re", "la gros père")).toBe("[la] gros père");
    expect(carried("[la] p[e]re [bien]", "la père bien")).toBe("[la] père [bien]");
  });

  it("moves them with their words", () => {
    expect(carried("mon p[e]re", "mais mon  pere")).toBe("mais mon  p[e]re");
  });

  it("drops a gap once something is typed in it", () => {
    expect(carried("et[] parlons", "et n parlons")).toBe("et n parlons");
    expect(carried("et[] parlons", "et  parlons")).toBe("et[]  parlons");
    expect(carried("[]suis allée", "j suis allée")).toBe("j suis allée");
    expect(carried("je suis[]", "je suis a")).toBe("je suis a");
    expect(carried("no[]rritures", "nourritures")).toBe("nourritures");
  });

  it("drops a repeated word's when one of the pair is deleted", () => {
    expect(carried("[de] de l'eau", "de l'eau")).toBe("de l'eau");
    expect(carried("de [de] l'eau", "de l'eau")).toBe("de l'eau");
  });

  it("has nothing to show in an empty field", () => {
    expect(carried("[la] pere", "")).toBe("");
  });
});
