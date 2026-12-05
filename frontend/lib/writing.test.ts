import { describe, expect, it } from "vitest";
import { countWriting, highlightParts, historyLabel, ladderText, scoreBand } from "./writing";

describe("countWriting (mirrors the server's WritingRules.count)", () => {
  it("counts runs of letters and digits as words", () => {
    expect(countWriting("Je suis allé au marché, puis j'ai mangé.", "fr")).toBe(9);
    expect(countWriting("  Hola   mundo  \n 2026 ", "es")).toBe(3);
    expect(countWriting("안녕하세요. 저는 학생이에요!", "ko")).toBe(3);
    expect(countWriting("— ... !!", "fr")).toBe(0);
    expect(countWriting("", "fr")).toBe(0);
  });

  it("counts characters for Japanese and Chinese, ignoring spaces and punctuation", () => {
    expect(countWriting("今日は、いい天気です。", "ja")).toBe(9);
    expect(countWriting("我 喜欢 咖啡！", "zh")).toBe(5);
  });
});




describe("scoreBand", () => {
  it("labels scores in bands", () => {
    expect(scoreBand(95)).toBe("Excellent");
    expect(scoreBand(85)).toBe("Excellent");
    expect(scoreBand(84)).toBe("Strong");
    expect(scoreBand(70)).toBe("Strong");
    expect(scoreBand(69)).toBe("Good");
    expect(scoreBand(55)).toBe("Good");
    expect(scoreBand(54)).toBe("Developing");
    expect(scoreBand(40)).toBe("Developing");
    expect(scoreBand(39)).toBe("Keep practising");
    expect(scoreBand(0)).toBe("Keep practising");
  });
});


describe("highlightParts", () => {
  it("marks each mistake where it appears, in order", () => {
    expect(highlightParts("Tengo la perro y la perro.", ["la perro", "y"])).toEqual([
      { text: "Tengo " },
      { text: "la perro", mistake: 0 },
      { text: " " },
      { text: "y", mistake: 1 },
      { text: " la perro." },
    ]);
  });

  it("skips a mistake it can't find and keeps the rest", () => {
    expect(highlightParts("Hola amigo", ["adios", "amigo"])).toEqual([{ text: "Hola " }, { text: "amigo", mistake: 1 }]);
  });

  it("returns the whole text when there are no mistakes", () => {
    expect(highlightParts("Hola", [])).toEqual([{ text: "Hola" }]);
  });
});

describe("historyLabel", () => {
  const base = { startedAt: "2026-12-01T10:00:00Z", status: "finished" as const };
  it("names the kind, the level for topics and tests, and the status", () => {
    const date = new Date(base.startedAt).toLocaleDateString();
    expect(historyLabel({ ...base, kind: "free" })).toBe(`Free · ${date}`);
    expect(historyLabel({ ...base, kind: "topic", level: "A1", status: "correcting" })).toBe(`Topic · A1 · ${date} · Corrections to do`);
    expect(historyLabel({ ...base, kind: "test", level: "B1", status: "expired" })).toBe(`Test · B1 · ${date} · Not handed in`);
    expect(historyLabel({ ...base, kind: "free", status: "ungraded" })).toBe(`Free · ${date} · Not graded yet`);
    expect(historyLabel({ ...base, kind: "free", status: "draft" })).toBe(`Free · ${date} · Draft`);
  });
});

describe("ladderText", () => {
  it("says the level and how far to the next", () => {
    expect(ladderText({ level: "A1", passed: 0, needed: 3 })).toBe("A1 · 0 of 3 passed");
    expect(ladderText({ level: "C2", passed: 3, needed: 3 })).toBe("C2 · top level");
  });
});
