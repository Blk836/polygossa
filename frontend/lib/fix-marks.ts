import type { FixMark } from "./writing-types";

export type MarkPiece = { text: string; marked: boolean };

type Chunk = { text: string; start: number; end: number };

const ANY_MATCH = 1000;

const chunks = (text: string): Chunk[] =>
  [...text.matchAll(/\S+/g)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));

export function carryMarks(before: string, marks: FixMark[], now: string): FixMark[] {
  const from = chunks(before);
  const to = chunks(now);
  if (marks.length === 0 || to.length === 0) return [];
  const kept = unchanged(from, to, (c) => marks.some((m) => inside(m, c)));
  return marks.flatMap((m) => {
    const at = from.findIndex((c) => inside(m, c));
    if (at >= 0) {
      const chunk = to[kept[at]];
      if (!chunk) return [];
      const shift = chunk.start - from[at].start;
      return [{ ...m, start: m.start + shift, end: m.end + shift }];
    }
    const next = from.findIndex((c) => c.start >= m.start);
    const right = next < 0 ? from.length : next;
    const left = right - 1;
    const leftNow = left < 0 ? -1 : kept[left];
    const rightNow = right === from.length ? to.length : kept[right];
    if (leftNow === undefined || rightNow === undefined || rightNow - leftNow !== 1) return [];
    const spot = leftNow < 0 ? to[0].start : to[leftNow].end;
    return [{ ...m, start: spot, end: spot }];
  });
}

export function markPieces(text: string, marks: FixMark[]): MarkPiece[] {
  const pieces: MarkPiece[] = [];
  let at = 0;
  for (const m of marks) {
    if (m.start > at) pieces.push({ text: text.slice(at, m.start), marked: false });
    pieces.push({ text: text.slice(m.start, m.end), marked: true });
    at = m.end;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), marked: false });
  return pieces;
}

export function accentsToAdd(text: string, marks: FixMark[]): string {
  return marks.flatMap((m) => (m.accent ? [`${text.slice(m.start, m.end)} → ${m.accent}`] : [])).join(", ");
}

function inside(m: FixMark, c: Chunk): boolean {
  return m.start === m.end ? m.start > c.start && m.start < c.end : m.start >= c.start && m.end <= c.end;
}

function unchanged(from: Chunk[], to: Chunk[], marked: (c: Chunk) => boolean): Record<number, number> {
  const worth = from.map((c) => ANY_MATCH + (marked(c) ? 0 : 1));
  const best = Array.from({ length: from.length + 1 }, () => new Array<number>(to.length + 1).fill(0));
  for (let i = from.length - 1; i >= 0; i--) {
    for (let j = to.length - 1; j >= 0; j--) {
      const match = from[i].text === to[j].text ? worth[i] + best[i + 1][j + 1] : 0;
      best[i][j] = Math.max(match, best[i + 1][j], best[i][j + 1]);
    }
  }
  const kept: Record<number, number> = {};
  let i = 0;
  let j = 0;
  while (i < from.length && j < to.length) {
    if (from[i].text === to[j].text && best[i][j] === worth[i] + best[i + 1][j + 1]) kept[i++] = j++;
    else if (best[i][j] === best[i + 1][j]) i++;
    else j++;
  }
  return kept;
}
