import type { RubricScore } from "./types";
import type { WritingCorrection, WritingFix, WritingGrade, WritingLadder, WritingPiece, WritingTip } from "./writing-types";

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

const AGAIN = "try the answers you were shown again";

function thenRevise(again: boolean): string {
  return again ? `Fix these first, then ${AGAIN}. After that, you can revise to improve any part below 5.`
    : "Fix these first, then you can revise to improve any part below 5.";
}

export function afterCorrections(piece: Pick<WritingPiece, "grade" | "improve" | "fixes">): string | null {
  if (!piece.improve) return null;
  const { required } = piece.improve;
  const again = !!piece.fixes?.some((f) => f.attempts > 0);
  if (required?.length) return `Next: ${again ? `${AGAIN}, then ` : ""}strengthen ${new Intl.ListFormat("en").format(required)}.`;
  if (piece.grade?.rubric.some((r) => r.score < 5)) return thenRevise(again);
  return again ? `Next: ${AGAIN}.` : null;
}

export function tipsFor(grade: WritingGrade, criterion: string): WritingTip[] {
  const marked = (part?: string) => grade.rubric.some((r) => r.criterion === part);
  return (grade.tips ?? []).filter((t) => (marked(t.part) ? t.part : "vocabulary") === criterion);
}

export function advisedParts(grade: WritingGrade, required: string[] = []): RubricScore[] {
  const advised = grade.rubric.filter((r) => r.score < 5 || tipsFor(grade, r.criterion).length > 0);
  const needed = (r: RubricScore) => required.includes(r.criterion);
  return [...advised.filter(needed), ...advised.filter((r) => !needed(r))];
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

export const STATUS: Record<WritingPiece["status"], string> = {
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

export function historyLabel(piece: Pick<WritingPiece, "kind" | "level" | "startedAt" | "status" | "review" | "revisedPoints">): string {
  const parts = [piece.review ? "Review" : KIND[piece.kind]];
  if (piece.kind !== "free" && piece.level) parts.push(piece.level);
  parts.push(new Date(piece.startedAt).toLocaleDateString());
  if (STATUS[piece.status]) parts.push(STATUS[piece.status]);
  if (piece.revisedPoints !== undefined) parts.push("Passed after revision");
  return parts.join(" · ");
}

export const RULE = "Score 16/20, with at least 4 in every part, twice in every skill to move up. A piece that misses can still pass with a revision.";

export function suggestionCount({ grade, improve }: Pick<WritingPiece, "grade" | "improve">): number {
  const latest = improve?.revision?.grade ?? grade;
  const parts = latest?.rubric.filter((r) => r.score < 5) ?? [];
  if (!improve || parts.some((r) => !improve.suggestions[r.criterion])) return 0;
  return parts.reduce((sum, r) => sum + improve.suggestions[r.criterion].length, 0);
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

type Fixing = { content: string; corrections: WritingCorrection[]; fixes: WritingFix[] };

export function quoteNow(quote: string, { content, corrections, fixes }: Fixing): { before: string; after: string } | null {
  if (!quote) return null;
  let end = 0;
  const parts = highlightParts(content, corrections.map((c) => c.original)).map((p) => {
    const start = end;
    end += p.text.length;
    return { ...p, start, end };
  });
  const fixed = parts.filter((p) => p.mistake !== undefined && fixes[p.mistake]?.fixed);
  for (let at = content.indexOf(quote); at >= 0; at = content.indexOf(quote, at + 1)) {
    const touched = fixed.filter((p) => p.start < at + quote.length && p.end > at);
    if (touched.length === 0) continue;
    const from = Math.min(at, touched[0].start);
    const to = Math.max(at + quote.length, touched.at(-1)!.end);
    const after = parts.filter((p) => p.start < to && p.end > from).map((p) =>
      touched.includes(p) ? fixedWords(corrections[p.mistake!], fixes[p.mistake!]) ?? p.text
        : content.slice(Math.max(from, p.start), Math.min(to, p.end)));
    return { before: content.slice(from, to), after: after.join("") };
  }
  return null;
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
