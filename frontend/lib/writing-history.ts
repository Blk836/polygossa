import { STATUS } from "./writing";
import type { CefrLevel } from "./types";
import type { WritingCard, WritingHistory, WritingPiece } from "./writing-types";

export type HistoryTab = CefrLevel | "free";

const LEVELS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

const tabOf = (card: WritingCard): HistoryTab | undefined => (card.kind === "free" ? "free" : card.level);

export const inTab = (pieces: WritingCard[], tab: HistoryTab) => pieces.filter((p) => tabOf(p) === tab);

function pieceCount(count: number): string {
  return count === 0 ? "none yet" : `${count} ${count === 1 ? "piece" : "pieces"}`;
}

export function historyTabs(pieces: WritingCard[], current: CefrLevel | null): { key: HistoryTab; name: string; count: string; label: string }[] {
  const shown: HistoryTab[] = LEVELS.filter((l) => l === current || inTab(pieces, l).length > 0);
  if (inTab(pieces, "free").length > 0) shown.push("free");
  return shown.map((key) => {
    const name = key === "free" ? "Free writing" : key;
    const count = pieceCount(inTab(pieces, key).length);
    return { key, name, count, label: `${name} · ${count}` };
  });
}

export function latestTab(pieces: WritingCard[]): HistoryTab | undefined {
  const latest = (["topic", "free", "test"] as const).map((kind) => pieces.find((p) => p.kind === kind)).find(Boolean);
  return latest && tabOf(latest);
}

export function skillGroups(pieces: WritingCard[], level: CefrLevel, skills: WritingHistory["skills"]): { name: string; pieces: WritingCard[] }[] {
  const groups = new Map<string, WritingCard[]>(skills.filter((s) => s.level === level).map((s) => [s.name, []]));
  const add = (name: string, piece: WritingCard) => groups.set(name, [...(groups.get(name) ?? []), piece]);
  const here = inTab(pieces, level);
  here.filter((p) => p.kind === "topic").forEach((p) => add(p.skill ?? "Topic", p));
  here.filter((p) => p.kind === "test").forEach((p) => add("Timed test", p));
  return [...groups].filter(([, written]) => written.length > 0).map(([name, written]) => ({ name, pieces: written }));
}

export function cardOf(piece: WritingPiece): WritingCard {
  const { id, kind, language, level, topic, prompt, skill, review, startedAt, status, content, points, outOf, passed, writingSeconds } = piece;
  const revision = piece.improve?.revision?.grade;
  return {
    id, kind, language, level, topic: topic ?? prompt, skill, review, startedAt, status, begins: content, points, outOf, passed,
    latestPoints: revision ? revision.rubric.reduce((sum, r) => sum + r.score, 0) : points,
    revised: revision ? true : undefined,
    readsLike: (revision ?? piece.grade)?.level,
    writingSeconds,
  };
}

export function mergeCards(cards: WritingCard[], known: WritingPiece[]): WritingCard[] {
  const newer = known.map(cardOf);
  return [...newer, ...cards.filter((c) => !newer.some((n) => n.id === c.id))]
    .filter((c) => c.status !== "draft")
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt) || b.id - a.id);
}

const highButMissed = ({ status, passed, latestPoints = 0, outOf = 0 }: WritingCard) =>
  status === "finished" && passed === false && latestPoints >= outOf * 0.8;

export function writingTime(seconds: number | undefined): string | null {
  if (seconds === undefined) return null;
  if (seconds < 60) return "under 1 min";
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const writingTotal = (seconds: number) => (seconds > 0 ? writingTime(seconds)! : "0 min");

export function pieceMeta(card: WritingCard): string[] {
  const date = new Date(card.startedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  return [
    date,
    writingTime(card.writingSeconds),
    card.revised && `first try ${card.points}`,
    card.kind === "free" && card.readsLike && `reads like ${card.readsLike}`,
    highButMissed(card) && "not a pass yet",
    STATUS[card.status],
  ].filter((part): part is string => !!part);
}
