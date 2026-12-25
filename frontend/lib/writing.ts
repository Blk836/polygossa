import type { RubricScore } from "./types";
import type { WritingLadder, WritingPiece } from "./writing-types";

const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const CHARACTER = /[\p{L}\p{N}]/gu;

export function countWriting(text: string, language: string): number {
  const pattern = language === "ja" || language === "zh" ? CHARACTER : WORD;
  return text.match(pattern)?.length ?? 0;
}

export function scoreBand(points: number, outOf: number): string {
  const share = points / outOf;
  if (share >= 0.85) return "Excellent";
  if (share >= 0.7) return "Strong";
  if (share >= 0.55) return "Good";
  if (share >= 0.4) return "Developing";
  return "Keep practising";
}

const CRITERION_NAMES: Record<string, string> = { task: "Task", grammar: "Grammar", vocabulary: "Vocabulary", coherence: "Coherence" };

export const criterionName = (criterion: string) => CRITERION_NAMES[criterion] ?? criterion;

export type ScoreChange = { name: string; before: number; after: number };

export function scoreChanges(first: RubricScore[], revised: RubricScore[]): ScoreChange[] {
  return first.flatMap((r) => {
    const after = revised.find((x) => x.criterion === r.criterion);
    return after ? [{ name: criterionName(r.criterion), before: r.score, after: after.score }] : [];
  });
}

export function afterCorrections(piece: Pick<WritingPiece, "grade" | "improve">): string | null {
  if (!piece.improve) return null;
  const { required } = piece.improve;
  if (required?.length) return `Next: strengthen ${new Intl.ListFormat("en").format(required)}.`;
  const improvable = piece.grade?.rubric.some((r) => r.score < 5);
  return improvable ? "Fix these first, then you can revise to improve any part below 5." : null;
}

export function revisionStart(piece: Pick<WritingPiece, "content" | "grade" | "improve">): string {
  const { draft, revision } = piece.improve ?? {};
  return draft ?? revision?.content ?? piece.grade?.correctedText ?? piece.content ?? "";
}

export function scoreBreakdown(rubric: RubricScore[]): string {
  return rubric.map((r) => `${criterionName(r.criterion)} ${r.score}`).join(" + ");
}

export type TextPart = { text: string; mistake?: number };

export function highlightParts(content: string, originals: string[]): TextPart[] {
  const parts: TextPart[] = [];
  let at = 0;
  originals.forEach((original, mistake) => {
    const found = original ? content.indexOf(original, at) : -1;
    if (found < 0) return;
    if (found > at) parts.push({ text: content.slice(at, found) });
    parts.push({ text: original, mistake });
    at = found + original.length;
  });
  if (at < content.length || parts.length === 0) parts.push({ text: content.slice(at) });
  return parts;
}

const STATUS: Record<WritingPiece["status"], string> = {
  draft: "Draft",
  expired: "Not handed in",
  ungraded: "Not graded yet",
  correcting: "Corrections to do",
  strengthening: "Revision to do",
  finished: "",
};

const KIND: Record<WritingPiece["kind"], string> = { free: "Free", topic: "Topic", test: "Test" };

export const unfinished = (piece: WritingPiece) => piece.status === "correcting" || piece.status === "strengthening";

export function historyLabel(piece: Pick<WritingPiece, "kind" | "level" | "startedAt" | "status" | "review" | "revisedPoints">): string {
  const parts = [piece.review ? "Review" : KIND[piece.kind]];
  if (piece.kind !== "free" && piece.level) parts.push(piece.level);
  parts.push(new Date(piece.startedAt).toLocaleDateString());
  if (STATUS[piece.status]) parts.push(STATUS[piece.status]);
  if (piece.revisedPoints !== undefined) parts.push("Passed after revision");
  return parts.join(" · ");
}

export function ladderText(ladder: WritingLadder): string {
  if (ladder.top) return `${ladder.level} · top level for now`;
  const done = ladder.skills.filter((s) => s.passed >= s.needed).length;
  return `${ladder.level} · ${done} of ${ladder.skills.length} skills`;
}
