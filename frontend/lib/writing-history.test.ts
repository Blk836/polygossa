import { describe, expect, it } from "vitest";
import { cardOf, historyTabs, latestTab, mergeCards, pieceMeta, skillGroups, writingTime, writingTotal } from "./writing-history";
import type { WritingCard, WritingGrade, WritingPiece } from "./writing-types";

let id = 0;
const card = (over: Partial<WritingCard>): WritingCard => ({
  id: ++id, kind: "topic", language: "fr", level: "A1", skill: "Describe a person", topic: "Your best friend",
  startedAt: new Date(Date.UTC(2026, 0, id)).toISOString(), status: "finished", points: 16, latestPoints: 16, outOf: 20, ...over,
});
const free = (over: Partial<WritingCard> = {}) => card({ kind: "free", level: undefined, skill: undefined, topic: undefined, ...over });
const names = (tabs: { key: string; label: string }[]) => tabs.map((t) => t.label);

describe("historyTabs", () => {
  it("has a tab for each level written at, the current level, and free writing", () => {
    const pieces = [...Array.from({ length: 16 }, () => card({})), free(), free(), free()];
    expect(names(historyTabs(pieces, "A2"))).toEqual(["A1 · 16 pieces", "A2 · none yet", "Free writing · 3 pieces"]);
  });

  it("leaves out free writing when there is none, and the current level when it isn't known", () => {
    expect(names(historyTabs([card({ level: "B1" }), card({})], null))).toEqual(["A1 · 1 piece", "B1 · 1 piece"]);
  });

  it("puts old timed tests under their level", () => {
    expect(names(historyTabs([card({ kind: "test", level: "B1" })], "A1"))).toEqual(["A1 · none yet", "B1 · 1 piece"]);
  });
});

describe("latestTab", () => {
  it("is the level of the latest topic, even a level below the current one", () => {
    expect(latestTab([free(), card({ level: "A1" })])).toBe("A1");
    expect(latestTab([card({ level: "A2" }), card({ level: "A1" })])).toBe("A2");
  });

  it("follows a review to its earlier level, where the piece just written is", () => {
    expect(latestTab([card({ level: "A1", review: true }), card({ level: "A2" })])).toBe("A1");
  });

  it("is free writing, then an old test's level, when there are no topics", () => {
    expect(latestTab([card({ kind: "test", level: "B1" }), free()])).toBe("free");
    expect(latestTab([card({ kind: "test", level: "B1" })])).toBe("B1");
  });
});

describe("skillGroups", () => {
  const skills = [{ level: "A1", name: "Introduce yourself" }, { level: "A1", name: "Describe a person" }, { level: "A2", name: "Make plans" }] as const;

  it("lists the skills written in, in teaching order, with old tests last", () => {
    const pieces = [card({ kind: "test", skill: undefined }), card({ topic: "newer" }), card({ topic: "older" }), card({ skill: "Introduce yourself" }), card({ level: "A2", skill: "Make plans" })];
    const groups = skillGroups(pieces, "A1", [...skills]);
    expect(groups.map((g) => g.name)).toEqual(["Introduce yourself", "Describe a person", "Timed test"]);
    expect(groups[1].pieces.map((p) => p.topic)).toEqual(["newer", "older"]);
  });

  it("still lists a skill whose place isn't known", () => {
    expect(skillGroups([card({})], "A1", []).map((g) => g.name)).toEqual(["Describe a person"]);
  });
});

const rubric = (...scores: number[]) => scores.map((score, i) => ({ criterion: (["task", "grammar", "vocabulary", "coherence"] as const)[i], score, comment: "" }));
const grade = (level: WritingGrade["level"], ...scores: number[]) => ({ score: 1, level, summary: "", corrections: [], rubric: rubric(...scores) }) satisfies WritingGrade;
const piece = (over: Partial<WritingPiece>): WritingPiece => ({
  id: 1, kind: "topic", language: "fr", minWords: 50, unit: "words", startedAt: "2026-12-30T00:00:00Z", status: "finished", ...over,
});

describe("cardOf", () => {
  it("shows the latest revision's score, higher or lower, beside the first", () => {
    for (const [scores, latest] of [[[5, 4, 4, 4], 17], [[3, 3, 3, 3], 12]] as const) {
      const c = cardOf(piece({ points: 14, outOf: 20, grade: grade("A1", 5, 3, 3, 3), improve: { suggestions: {}, revision: { content: "x", wordCount: 1, at: "", grade: grade("A2", ...scores) } } }));
      expect(c).toMatchObject({ points: 14, latestPoints: latest, outOf: 20, revised: true, readsLike: "A2" });
    }
  });

  it("shows the first score until a revision is marked, and none when nothing was marked", () => {
    const waiting = cardOf(piece({ points: 14, outOf: 20, grade: grade("A1", 5, 3, 3, 3), improve: { suggestions: {}, revision: { content: "x", wordCount: 1, at: "" } } }));
    expect(waiting).toMatchObject({ latestPoints: 14, readsLike: "A1" });
    expect(waiting.revised).toBeUndefined();
    expect(cardOf(piece({ status: "ungraded" })).latestPoints).toBeUndefined();
  });

  it("falls back to the full situation when there is no short name", () => {
    expect(cardOf(piece({ topic: "Your room", prompt: "Describe your room." })).topic).toBe("Your room");
    expect(cardOf(piece({ prompt: "Describe your room." })).topic).toBe("Describe your room.");
  });
});

describe("mergeCards", () => {
  it("keeps what the page knows over the list, newest first, without drafts", () => {
    const old = card({ id: 501, startedAt: "2026-01-01T00:00:00Z" });
    const stale = card({ id: 502, startedAt: "2026-02-01T00:00:00Z", status: "ungraded" });
    const known = [piece({ id: 502, startedAt: "2026-02-01T00:00:00Z" }), piece({ id: 503, status: "draft" }), piece({ id: 504, startedAt: "2026-03-01T00:00:00Z" })];
    const merged = mergeCards([stale, old], known);
    expect(merged.map((c) => c.id)).toEqual([504, 502, 501]);
    expect(merged[1].status).toBe("finished");
  });
});

describe("pieceMeta", () => {
  const meta = (over: Partial<WritingCard>) => pieceMeta(card(over)).slice(1);

  it("adds the first score to a revised piece", () => {
    expect(meta({ revised: true, points: 14, latestPoints: 17 })).toEqual(["first try 14"]);
    expect(meta({})).toEqual([]);
  });

  it("says why a high score has no tick", () => {
    const high = { points: 16, latestPoints: 16, outOf: 20, passed: false };
    expect(meta(high)).toEqual(["not a pass yet"]);
    expect(meta({ ...high, points: 14, latestPoints: 18, revised: true })).toEqual(["first try 14", "not a pass yet"]);
    expect(meta({ ...high, passed: true })).toEqual([]);
    expect(meta({ ...high, latestPoints: 15 })).toEqual([]);
    expect(meta({ ...high, status: "correcting" })).toEqual(["Corrections to do"]);
  });

  it("says what is left to do", () => {
    expect(meta({ status: "correcting" })).toEqual(["Corrections to do"]);
    expect(meta({ status: "strengthening" })).toEqual(["Revision to do"]);
    expect(meta({ status: "ungraded" })).toEqual(["Not graded yet"]);
    expect(meta({ status: "expired" })).toEqual(["Not handed in"]);
  });

  it("gives the level a free piece reads like", () => {
    expect(pieceMeta(free({ readsLike: "A2" })).slice(1)).toEqual(["reads like A2"]);
    expect(meta({ readsLike: "A2" })).toEqual([]);
  });
});

describe("writingTime", () => {
  it("is missing for pieces written before time was tracked", () => {
    expect(writingTime(undefined)).toBeNull();
  });

  it("says under a minute, then whole minutes, then hours", () => {
    expect(writingTime(40)).toBe("under 1 min");
    expect(writingTime(14 * 60 + 20)).toBe("14 min");
    expect(writingTime(65 * 60)).toBe("1 h 5 min");
  });

  it("is in past writing's details after the date, and left out when missing", () => {
    expect(pieceMeta(card({ writingSeconds: 14 * 60 })).slice(1)).toEqual(["14 min"]);
    expect(pieceMeta(card({})).slice(1)).toEqual([]);
  });

  it("reads the same on Progress as on the piece, with 0 min for none", () => {
    expect(writingTotal(0)).toBe("0 min");
    expect(writingTotal(95)).toBe(writingTime(95));
    expect(writingTotal(95)).toBe("2 min");
    expect(writingTotal(65 * 60)).toBe("1 h 5 min");
  });

  it("carries over from the piece to its card", () => {
    expect(cardOf({ ...card({}), minWords: 50, unit: "words", writingSeconds: 300 } as WritingPiece).writingSeconds).toBe(300);
  });
});
