"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { FailureNote } from "@/components/ui";
import { ApiError } from "@/lib/api";
import type { CefrLevel } from "@/lib/types";
import type { WritingCard, WritingHistory } from "@/lib/writing-types";
import { historyTabs, inTab, latestTab, pieceMeta, skillGroups, type HistoryTab } from "@/lib/writing-history";

export type Place = { tab: HistoryTab; piece?: number };

const openTab = (tabs: { key: HistoryTab }[], chosen: HistoryTab | null, pieces: WritingCard[]) =>
  tabs.find((t) => t.key === chosen)?.key ?? latestTab(pieces) ?? tabs[0].key;

type Open = (card: WritingCard, place: Place) => Promise<void>;

export function PastWriting({ pieces, skills, level, place, partial, onOpen }: {
  pieces: WritingCard[];
  skills: WritingHistory["skills"];
  level: CefrLevel | null;
  place: Place | null;
  partial: boolean;
  onOpen: Open;
}) {
  const [chosen, setChosen] = useState<HistoryTab | null>(place?.tab ?? null);
  const [opening, setOpening] = useState<number | null>(null);
  const [failed, setFailed] = useState<{ id: number; error: ApiError | string } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const returnTo = place?.piece;

  useLayoutEffect(() => {
    if (returnTo === undefined) return;
    const row = list.current?.querySelector<HTMLElement>(`[data-piece="${returnTo}"]`);
    row?.scrollIntoView({ block: "center" });
    row?.focus({ preventScroll: true });
  }, [returnTo]);

  if (pieces.length === 0) return null;
  const tabs = historyTabs(pieces, level);
  const open = openTab(tabs, chosen, pieces);
  const shown = inTab(pieces, open);

  async function openPiece(card: WritingCard) {
    setOpening(card.id);
    setFailed(null);
    try {
      await onOpen(card, { tab: open, piece: card.id });
    } catch (e) {
      setFailed({ id: card.id, error: e instanceof ApiError ? e : String(e) });
      setOpening(null);
    }
  }

  const row = (card: WritingCard) => (
    <Row key={card.id} card={card} busy={opening !== null} error={failed?.id === card.id ? failed.error : null} onOpen={() => void openPiece(card)} />
  );
  return (
    <section className="mt-10" aria-labelledby="past-writing">
      <h2 id="past-writing" className="mb-3 font-display text-xl font-semibold">Past writing</h2>
      <Tabs tabs={tabs} open={open} onOpen={setChosen} />
      <div ref={list} id="past-writing-panel" role="tabpanel" aria-label={tabs.find((t) => t.key === open)?.name}
        className="overflow-hidden rounded-xl border border-line bg-card">
        {shown.length === 0 && <p className="px-5 py-8 text-center text-muted">Your {open} pieces will go here.</p>}
        {open === "free" ? <ul className="divide-y divide-line">{shown.map(row)}</ul>
          : <Groups groups={skillGroups(pieces, open, skills)} row={row} />}
      </div>
      {partial && <p className="mt-2 text-sm text-muted">Older pieces couldn&apos;t be loaded.</p>}
    </section>
  );
}

function Tabs({ tabs, open, onOpen }: { tabs: ReturnType<typeof historyTabs>; open: HistoryTab; onOpen: (tab: HistoryTab) => void }) {
  return (
    <div role="tablist" aria-label="Past writing by level" className="mb-3 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={t.key === open} aria-controls="past-writing-panel" onClick={() => onOpen(t.key)}
          className={`min-h-12 rounded-xl border px-4 py-2 text-left ${t.key === open ? "border-accent bg-accent-soft" : "border-line bg-card hover:bg-paper"}`}>
          <span className="font-display text-lg font-semibold">{t.name}</span><span className="text-sm text-muted"> · {t.count}</span>
        </button>
      ))}
    </div>
  );
}

function Groups({ groups, row }: { groups: ReturnType<typeof skillGroups>; row: (card: WritingCard) => ReactNode }) {
  return (
    <div className="divide-y divide-line">
      {groups.map((g, i) => (
        <section key={g.name} aria-labelledby={`past-skill-${i}`} className="sm:grid sm:grid-cols-[13rem_minmax(0,1fr)]">
          <h3 id={`past-skill-${i}`} className="px-5 pt-4 font-display text-lg leading-snug sm:pb-4 font-semibold">{g.name}</h3>
          <ul className="divide-y divide-line">{g.pieces.map(row)}</ul>
        </section>
      ))}
    </div>
  );
}

function Row({ card, busy, error, onOpen }: { card: WritingCard; busy: boolean; error: ApiError | string | null; onOpen: () => void }) {
  const title = card.kind === "free" ? card.begins : card.topic;
  return (
    <li>
      <button type="button" data-piece={card.id} disabled={busy || card.status === "expired"} onClick={onOpen}
        className="flex min-h-15 w-full items-center gap-4 px-5 py-2.5 text-left hover:bg-paper disabled:cursor-default disabled:hover:bg-card">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-1" lang={card.kind === "free" ? card.language : undefined}>{title}</span>
          <span className="text-sm text-muted">{pieceMeta(card).join(" · ")}</span>
        </span>
        {card.review && <span className="rounded bg-paper px-2 py-0.5 text-xs text-muted">Review</span>}
        {card.latestPoints !== undefined && <Score card={card} />}
      </button>
      {error && <div className="px-5 pb-3"><FailureNote error={error} /></div>}
    </li>
  );
}

function Score({ card }: { card: WritingCard }) {
  return (
    <span className={`flex shrink-0 items-center gap-1.5 font-display text-lg font-semibold tabular-nums ${card.passed ? "text-good" : "text-ink"}`}>
      {card.passed && (
        <>
          <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5 6.5 12 13 4.5" /></svg>
          <span className="sr-only">Passed</span>
        </>
      )}
      <span>{card.latestPoints}/{card.outOf}</span>
    </span>
  );
}
