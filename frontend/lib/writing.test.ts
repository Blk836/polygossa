import { describe, expect, it } from "vitest";
import { advisedParts, afterCorrections, countWriting, gapSentence, highlightParts, historyLabel, historyScore, ladderText, quoteNow, revisionStart, scoreBand, scoreBreakdown, scoreChanges, tipsFor, unchanged } from "./writing";
import type { RubricScore } from "./types";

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
  it("labels the share of the criteria's total in bands", () => {
    expect(scoreBand(17, 20)).toBe("Excellent");
    expect(scoreBand(14, 20)).toBe("Strong");
    expect(scoreBand(11, 20)).toBe("Good");
    expect(scoreBand(8, 20)).toBe("Developing");
    expect(scoreBand(7, 20)).toBe("Keep practising");
    expect(scoreBand(13, 15)).toBe("Excellent");
  });
});

describe("scoreBreakdown", () => {
  it("names each criterion's score in the sum", () => {
    const rubric: RubricScore[] = [
      { criterion: "task", score: 4, comment: "" },
      { criterion: "grammar", score: 3, comment: "" },
      { criterion: "vocabulary", score: 4, comment: "" },
      { criterion: "coherence", score: 3, comment: "" },
    ];
    expect(scoreBreakdown(rubric)).toBe("Task 4 + Grammar 3 + Vocabulary 4 + Coherence 3");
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
    expect(historyLabel({ ...base, kind: "topic", level: "A2", review: true })).toBe(`Review · A2 · ${date}`);
  });
});

describe("ladderText", () => {
  it("says the level and how many of its skills are done", () => {
    const skill = (passed: number) => ({ key: "k", name: "n", passed, needed: 2 });
    expect(ladderText({ level: "A1", top: false, skills: [skill(0), skill(2), skill(1)], revisit: [] })).toBe("A1 · 1 of 3 skills");
    expect(ladderText({ level: "C1", top: true, skills: [skill(2)], revisit: [] })).toBe("C1 · top level for now");
  });
});

describe("scoreChanges", () => {
  it("pairs each part's first score with the revision's", () => {
    const first: RubricScore[] = [{ criterion: "grammar", score: 3, comment: "" }, { criterion: "vocabulary", score: 4, comment: "" }];
    const revised: RubricScore[] = [{ criterion: "vocabulary", score: 5, comment: "" }];
    expect(scoreChanges(first, revised)).toEqual([{ name: "Vocabulary", before: 4, after: 5 }]);
  });
});

describe("revisionStart", () => {
  const grade = { score: 60, level: null, rubric: [], corrections: [], summary: "", correctedText: "fixed" };
  const revision = { content: "revised", wordCount: 1, at: "" };
  it("continues the draft, then the last revision, then the corrected text", () => {
    expect(revisionStart({ content: "mine", grade, improve: { suggestions: {}, draft: "", revision } })).toBe("");
    expect(revisionStart({ content: "mine", grade, improve: { suggestions: {}, revision } })).toBe("revised");
    expect(revisionStart({ content: "mine", grade, improve: { suggestions: {} } })).toBe("fixed");
    expect(revisionStart({ content: "mine", grade, improve: { suggestions: {}, start: "my own" } })).toBe("my own");
    expect(revisionStart({ content: "mine", grade, improve: { suggestions: {}, start: "my own", revision } })).toBe("revised");
    expect(revisionStart({ content: "mine" })).toBe("mine");
  });
});

describe("afterCorrections", () => {
  const grade = (score: number) => ({ score: 60, level: null, rubric: [{ criterion: "grammar", score, comment: "" }] as RubricScore[], corrections: [], summary: "" });
  it("names every part to strengthen, or offers improving, or says nothing", () => {
    expect(afterCorrections({ grade: grade(2), improve: { required: ["task", "grammar", "vocabulary"], suggestions: {} } })).toBe("Next: strengthen task, grammar, and vocabulary.");
    expect(afterCorrections({ grade: grade(4), improve: { suggestions: {} } })).toBe("Fix these first, then you can revise to improve any part below 5.");
    expect(afterCorrections({ grade: grade(5), improve: { suggestions: {} } })).toBeNull();
    expect(afterCorrections({ grade: grade(2) })).toBeNull();
  });
  it("says answers I was shown come back first", () => {
    const fixes = [{ fixed: true, attempts: 0 }, { fixed: false, attempts: 1 }];
    expect(afterCorrections({ fixes, grade: grade(2), improve: { required: ["grammar"], suggestions: {} } })).toBe("Next: try the answers you were shown again, then strengthen grammar.");
    expect(afterCorrections({ fixes, grade: grade(4), improve: { suggestions: {} } })).toBe("Fix these first, then try the answers you were shown again. After that, you can revise to improve any part below 5.");
    expect(afterCorrections({ fixes, grade: grade(5), improve: { suggestions: {} } })).toBe("Next: try the answers you were shown again.");
  });
});

describe("quoteNow", () => {
  const content = "Une grand ville. Nous allons a la plage. Ma maison est petit et vieux.";
  const corrections = [{ original: "grand", corrected: "grande" }, { original: "a la plage", corrected: "à la plage" }, { original: "petit et vieux", corrected: "petite et vieille" }];
  const none = corrections.map(() => ({ fixed: false, attempts: 0 }));
  const all = corrections.map(() => ({ fixed: true, attempts: 0 }));
  it("leaves the quote alone until its mistake is fixed", () => {
    expect(quoteNow("Nous allons a la plage", { content, corrections, fixes: none })).toBeNull();
    expect(quoteNow("Nous allons", { content, corrections, fixes: all })).toBeNull();
    expect(quoteNow("not there", { content, corrections, fixes: all })).toBeNull();
    expect(quoteNow("", { content, corrections, fixes: all })).toBeNull();
  });
  it("shows the fix around, inside or across the quote", () => {
    expect(quoteNow("Nous allons a la plage", { content, corrections, fixes: all })).toEqual({ before: "Nous allons a la plage", after: "Nous allons à la plage" });
    expect(quoteNow("petit", { content, corrections, fixes: all })).toEqual({ before: "petit et vieux", after: "petite et vieille" });
    expect(quoteNow("grand ville. Nous allons a", { content, corrections, fixes: all })).toEqual({ before: "grand ville. Nous allons a la plage", after: "grande ville. Nous allons à la plage" });
  });
  it("uses my own accepted wording, and keeps a mistake still to fix as I wrote it", () => {
    const fixes = [{ fixed: true, attempts: 0, own: true, rewrite: "immense" }, ...none.slice(1)];
    expect(quoteNow("grand ville. Nous allons a la plage", { content, corrections, fixes })).toEqual({ before: "grand ville. Nous allons a la plage", after: "immense ville. Nous allons a la plage" });
  });
  it("finds the place that was wrong when the same words also stand elsewhere", () => {
    const twice = { content: "un grand parc et une grand ville", corrections: [{ original: "une grand", corrected: "une grande" }], fixes: [{ fixed: true, attempts: 0 }] };
    expect(quoteNow("grand", twice)).toEqual({ before: "une grand", after: "une grande" });
  });
});

describe("tipsFor", () => {
  const tip = (part?: string) => ({ original: "a", better: "b", explanation: "", part });
  const grade = (...tips: ReturnType<typeof tip>[]) => ({ score: 60, level: null, corrections: [], summary: "", tips, rubric: ["grammar", "vocabulary", "coherence"].map((criterion) => ({ criterion, score: 5, comment: "" })) as RubricScore[] });
  it("puts a tip under its part, or vocabulary when the part isn't known or marked", () => {
    const g = grade(tip("grammar"), tip(), tip("task"));
    expect(tipsFor(g, "grammar")).toHaveLength(1);
    expect(tipsFor(g, "vocabulary")).toHaveLength(2);
    expect(tipsFor(g, "coherence")).toHaveLength(0);
    expect(tipsFor({ ...g, tips: null }, "vocabulary")).toEqual([]);
  });
});

describe("advisedParts", () => {
  it("lists the needed parts first, then the others below 5 or with a tip", () => {
    const rubric = [["task", 5], ["grammar", 4], ["vocabulary", 3], ["coherence", 5]].map(([criterion, score]) => ({ criterion, score, comment: "" })) as RubricScore[];
    const grade = { score: 60, level: null, corrections: [], summary: "", rubric, tips: [{ original: "a", better: "b", explanation: "", part: "coherence" }] };
    expect(advisedParts(grade, ["vocabulary"]).map((r) => r.criterion)).toEqual(["vocabulary", "grammar", "coherence"]);
  });
});

describe("historyScore", () => {
  const rubric = (...scores: number[]) => scores.map((score) => ({ criterion: "task" as const, score, comment: "" }));
  const revised = (scores: number[] | null) => ({
    suggestions: {},
    revision: { content: "x", wordCount: 1, at: "", grade: scores ? { score: 0, level: null, rubric: rubric(...scores), corrections: [], summary: "" } : undefined },
  });

  it("is the latest revision's score, higher or lower", () => {
    expect(historyScore({ points: 15, outOf: 20, improve: revised([5, 5, 5, 5]) })).toBe("20/20");
    expect(historyScore({ points: 15, outOf: 20, improve: revised([4, 3, 4, 3]) })).toBe("14/20");
  });

  it("is the first score until a revision is marked", () => {
    expect(historyScore({ points: 15, outOf: 20, improve: revised(null) })).toBe("15/20");
    expect(historyScore({ points: 12, outOf: 15, improve: { suggestions: {} } })).toBe("12/15");
    expect(historyScore({ points: 12, outOf: 15 })).toBe("12/15");
  });

  it("is a dash when nothing was marked", () => {
    expect(historyScore({})).toBe("–");
  });
});

describe("unchanged", () => {
  it("is true for the same words, whatever the spacing, and for nothing at all", () => {
    expect(unchanged("  la  perro ", "la perro")).toBe(true);
    expect(unchanged(" ", "la perro")).toBe(true);
    expect(unchanged("el perro", "la perro")).toBe(false);
  });
});

describe("gapSentence", () => {
  const corrections = [
    { original: "Le premier temps", corrected: "La première fois" },
    { original: "je visite", corrected: null },
    { original: "les gens était", corrected: "les gens étaient" },
  ];
  const content = "J'aime Montréal. Le premier temps que je visite, les gens était gentils! Et puis je suis parti.";

  it("keeps only the mistake's sentence, with the other mistakes corrected where their answer is known", () => {
    expect(gapSentence(content, corrections, 0)).toEqual({ before: "", after: " que je visite, les gens étaient gentils!" });
    expect(gapSentence(content, corrections, 2)).toEqual({ before: "La première fois que je visite, ", after: " gentils!" });
  });

  it("shows my own accepted wording of another mistake", () => {
    const own = { fixed: true, attempts: 0, rewrite: "les gens semblaient", own: true };
    const shown = { fixed: true, attempts: 1 };
    expect(gapSentence(content, corrections, 0, [shown, shown, own])!.after).toBe(" que je visite, les gens semblaient gentils!");
  });

  it("has nothing to show when the mistake isn't in the text", () => {
    expect(gapSentence("Autre chose.", corrections, 0)).toBeNull();
  });
});
