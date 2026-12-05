import type { WritingLadder, WritingPiece } from "./writing-types";

const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const CHARACTER = /[\p{L}\p{N}]/gu;

export function countWriting(text: string, language: string): number {
  const pattern = language === "ja" || language === "zh" ? CHARACTER : WORD;
  return text.match(pattern)?.length ?? 0;
}

export function scoreBand(score: number): string {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Strong";
  if (score >= 55) return "Good";
  if (score >= 40) return "Developing";
  return "Keep practising";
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
  finished: "",
};

const KIND: Record<WritingPiece["kind"], string> = { free: "Free", topic: "Topic", test: "Test" };

export function historyLabel(piece: Pick<WritingPiece, "kind" | "level" | "startedAt" | "status">): string {
  const parts = [KIND[piece.kind]];
  if (piece.kind !== "free" && piece.level) parts.push(piece.level);
  parts.push(new Date(piece.startedAt).toLocaleDateString());
  if (STATUS[piece.status]) parts.push(STATUS[piece.status]);
  return parts.join(" · ");
}

export function ladderText(ladder: WritingLadder): string {
  if (ladder.level === "C2" && ladder.passed >= ladder.needed) return "C2 · top level";
  return `${ladder.level} · ${ladder.passed} of ${ladder.needed} passed`;
}
