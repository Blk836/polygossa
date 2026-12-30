import type { RubricScore } from "./types";
import type { WritingCorrection, WritingFix, WritingGrade, WritingLadder, WritingPiece } from "./writing-types";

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

export type LatestVersion = { text: string; grade: WritingGrade; changes: ScoreChange[]; revised: boolean };

export function latestVersion(piece: Pick<WritingPiece, "content" | "improve">, first: WritingGrade): LatestVersion {
  const revision = piece.improve?.revision;
  if (!revision?.grade) return { text: piece.content ?? "", grade: first, changes: [], revised: false };
  return { text: revision.content, grade: revision.grade, changes: scoreChanges(first.rubric, revision.grade.rubric), revised: true };
}

export function mistakeCount(corrections: WritingCorrection[]): string {
  const count = corrections.length;
  if (count === 0) return "No mistakes found.";
  const missed = corrections.filter((c) => c.missed).length;
  return `${count} ${count === 1 ? "mistake" : "mistakes"}${missed > 0 ? `, ${missed} of them missed last time` : ""}. Click one to see the fix.`;
}

export function reviseLabel({ improve }: Pick<WritingPiece, "improve">, grade: WritingGrade): string | null {
  if (!improve) return null;
  if (improve.draft !== undefined) return "Continue your revision";
  if (improve.revision) return "Revise again";
  return grade.rubric.some((r) => r.score < 5) ? "Revise my writing" : null;
}

type Verdict = Pick<WritingPiece, "points" | "revisedPoints" | "review" | "skill" | "passed" | "passReasons" | "improve">;

const PART_REASON = / needs at least \d+ \/ \d+$/;

function shorter(reasons: string[]): string[] {
  const parts = reasons.filter((r) => PART_REASON.test(r));
  if (parts.length < 2) return reasons;
  return [`every part${parts[0].match(PART_REASON)![0]}`, ...reasons.filter((r) => !PART_REASON.test(r))];
}

function passed(piece: Verdict): string {
  const towards = `counts towards “${piece.skill}”`;
  if (piece.revisedPoints === undefined) return piece.review ? "Review passed" : `Pass: ${towards}`;
  const change = `passed after revision: ${piece.points} → ${piece.revisedPoints}`;
  return piece.review ? `Review ${change}` : `P${change.slice(1)}, ${towards}`;
}

const missed = (piece: Verdict, reasons: string[]) => `${piece.review ? "Review not passed" : "Not a pass yet"}: ${reasons.join("; ")}`;

export const fullPassLine = (piece: Verdict) => (piece.passed ? passed(piece) : missed(piece, piece.passReasons ?? []));

export const passLine = (piece: Verdict) =>
  piece.passed ? passed(piece) : missed(piece, shorter(piece.improve?.passReasons ?? piece.passReasons ?? []));

export function afterCorrections(piece: Pick<WritingPiece, "grade" | "improve">): string | null {
  if (!piece.improve) return null;
  const { required } = piece.improve;
  if (required?.length) return `Next: strengthen ${new Intl.ListFormat("en").format(required)}.`;
  const improvable = piece.grade?.rubric.some((r) => r.score < 5);
  return improvable ? "Fix these first, then you can revise to improve any part below 5." : null;
}

export function revisionStart(piece: Pick<WritingPiece, "content" | "grade" | "improve">): string {
  const { draft, revision, start } = piece.improve ?? {};
  return draft ?? revision?.content ?? start ?? piece.grade?.correctedText ?? piece.content ?? "";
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

export const unfinishedTopic = ({ kind, status }: Pick<WritingPiece, "kind" | "status">) =>
  kind === "topic" && (status === "correcting" || status === "strengthening");

export function historyScore({ points, outOf, improve }: Pick<WritingPiece, "points" | "outOf" | "improve">): string {
  const latest = improve?.revision?.grade?.rubric;
  if (latest) return `${latest.reduce((sum, r) => sum + r.score, 0)}/${latest.length * 5}`;
  return points === undefined ? "–" : `${points}/${outOf}`;
}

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

export function mistakeSummary(mistake: { explanation?: string | null; kind?: string | null }): string {
  return mistake.explanation || mistake.kind || "Something's wrong here";
}

export function unchanged(typed: string, original: string): boolean {
  const squeezed = (s: string) => s.trim().replace(/\s+/g, " ");
  return !typed.trim() || squeezed(typed) === squeezed(original);
}

export function fixedWords(mistake: WritingCorrection, fix?: WritingFix): string | null | undefined {
  return fix?.own ? fix.rewrite : mistake.corrected ?? fix?.rewrite;
}

const SENTENCE_END = /[.!?…]+["»”)]*\s+|\n+/g;

export function gapSentence(content: string, corrections: WritingCorrection[], index: number, fixes: WritingFix[] = []): { before: string; after: string } | null {
  const parts = highlightParts(content, corrections.map((c) => c.original));
  const gap = parts.findIndex((p) => p.mistake === index);
  if (gap < 0) return null;
  const text = (some: TextPart[]) => some.map((p) => (p.mistake === undefined ? p.text : fixedWords(corrections[p.mistake], fixes[p.mistake]) ?? p.text)).join("");
  const before = text(parts.slice(0, gap));
  const after = text(parts.slice(gap + 1));
  const start = [...before.matchAll(SENTENCE_END)].at(-1);
  const end = after.matchAll(SENTENCE_END).next().value;
  return {
    before: start ? before.slice(start.index + start[0].length) : before,
    after: end ? after.slice(0, end.index + end[0].trimEnd().length) : after,
  };
}

export function fixedCount(count: number): string {
  return `${count} ${count === 1 ? "mistake" : "mistakes"} fixed. Click one to see what you first wrote.`;
}
