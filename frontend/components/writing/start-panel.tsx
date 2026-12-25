"use client";

import { useState } from "react";
import { Button, FailureNote, LinkButton } from "@/components/ui";
import { PassDots } from "@/components/writing/pass-dots";
import { ApiError, api } from "@/lib/api";
import { languageName } from "@/lib/languages";
import type { WritingLadder, WritingPiece } from "@/lib/writing-types";
import { historyLabel, ladderText, unfinished } from "@/lib/writing";

export function StartPanel({ language, history, ladder, onStarted }: {
  language: string;
  history: WritingPiece[];
  ladder: WritingLadder | null;
  onStarted: (t: WritingPiece) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | string | null>(null);
  const pending = history.find(unfinished);
  const locked = busy !== null || !!pending;
  const draft = (kind: WritingPiece["kind"]) => history.some((t) => t.kind === kind && t.status === "draft");

  async function start(kind: "free" | "topic") {
    setBusy(kind);
    setError(null);
    try {
      onStarted(await api<WritingPiece>("writing/tests", { body: { language, kind } }));
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
      setBusy(null);
    }
  }

  async function resume(id: number) {
    setBusy("resume");
    setError(null);
    try {
      onStarted(await api<WritingPiece>(`writing/tests/${id}`));
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
      setBusy(null);
    }
  }

  const freeLabel = busy === "free" ? "Opening…" : draft("free") ? "Continue free writing" : "Start free writing";
  const topicLabel = busy === "topic" ? "Opening…" : draft("topic") ? "Continue today's topic" : "Get today's topic";
  return (
    <div data-tour="writing-start" className="space-y-3">
      {pending && <Unfinished piece={pending} busy={busy !== null} onContinue={() => void resume(pending.id)} />}
      <section aria-labelledby="todays-topic" className="rounded-xl border border-line bg-card p-5">
        <h2 id="todays-topic" className="text-xs font-semibold tracking-wide text-rubric uppercase">Today&apos;s topic</h2>
        {ladder && <LadderProgress ladder={ladder} />}
        <p className="mt-3 text-sm text-muted">Each level has its writing skills. Score 16/20, with at least 4 in every part and writing at the topic&apos;s level, twice in every skill to move up. A piece that misses can still pass with a revision.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={() => void start("topic")} disabled={locked}>{topicLabel}</Button>
          <LinkButton href="/writing/topics" variant="secondary">See all topics</LinkButton>
        </div>
      </section>
      <section aria-labelledby="free-writing" className="flex flex-col gap-2 rounded-xl border border-line bg-card px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
        <h2 id="free-writing" className="text-xs font-semibold tracking-wide text-rubric uppercase">Free writing</h2>
        <p className="min-w-0 flex-1 text-sm text-muted">Write about anything you like in {languageName(language)}.</p>
        <Button variant="secondary" onClick={() => void start("free")} disabled={locked}>{freeLabel}</Button>
      </section>
      <p className="text-sm text-muted">
        After you submit, AI marks your writing and you rewrite every mistake until it&apos;s right. A topic that doesn&apos;t pass gets a revision.
      </p>
      <FailureNote error={error} />
    </div>
  );
}

function Unfinished({ piece, busy, onContinue }: { piece: WritingPiece; busy: boolean; onContinue: () => void }) {
  return (
    <section aria-label="Unfinished piece" className="flex flex-col gap-3 rounded-xl border border-warn/40 bg-warn-soft p-5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="font-medium">Finish this piece before your next one</p>
        <p className="line-clamp-1 text-sm" lang={piece.prompt ? undefined : piece.language}>{piece.prompt ?? piece.content}</p>
        <p className="text-xs text-muted">{historyLabel(piece)}</p>
      </div>
      <Button onClick={onContinue} disabled={busy}>Continue</Button>
    </section>
  );
}

function LadderProgress({ ladder }: { ladder: WritingLadder }) {
  const done = ladder.skills.filter((s) => s.passed >= s.needed).length;
  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-display text-2xl font-semibold">{ladderText(ladder)}</p>
        <div role="progressbar" aria-label={`Skills done at ${ladder.level}`} aria-valuemin={0}
          aria-valuemax={ladder.skills.length} aria-valuenow={done} className="flex flex-1 gap-1">
          {ladder.skills.map((s) => (
            <span key={s.key} className={`h-2 min-w-4 flex-1 rounded-full ${s.passed >= s.needed ? "bg-good" : "bg-line"}`} />
          ))}
        </div>
      </div>
      <ul aria-label="Skills at this level" className="mt-3 flex flex-wrap gap-2">
        {ladder.skills.map((s) => (
          <li key={s.key} className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${s.passed >= s.needed ? "border-good/40 text-good" : "border-line text-ink"}`}>
            <span>{s.name}</span><span className="sr-only"> · {s.passed} of {s.needed}</span>
            <PassDots passed={s.passed} needed={s.needed} />
          </li>
        ))}
      </ul>
      {ladder.revisit.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">To revisit</span>
          <ul aria-label="To revisit" className="flex flex-wrap gap-2">
            {ladder.revisit.map((r) => (
              <li key={`${r.level}-${r.key}`} className="rounded-full border border-warn/40 bg-warn-soft px-3 py-1">{r.name} · {r.level}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function WritingHistory({ pieces, onOpen }: { pieces: WritingPiece[]; onOpen: (t: WritingPiece) => void }) {
  const done = pieces.filter((t) => t.status !== "draft");
  if (done.length === 0) return null;
  return (
    <section className="mt-8" aria-labelledby="past-writing">
      <h2 id="past-writing" className="mb-3 font-display text-lg font-semibold">Past writing</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
        {done.map((t) => (
          <li key={t.id}>
            <button type="button" disabled={t.status === "expired"} onClick={() => onOpen(t)}
              className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-paper disabled:cursor-default disabled:hover:bg-card">
              <span className="w-16 shrink-0 font-display text-xl font-semibold tabular-nums">{t.points !== undefined ? `${t.points}/${t.outOf}` : "–"}</span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 text-sm" lang={t.prompt ? undefined : t.language}>{t.prompt ?? t.content}</span>
                <span className="text-xs text-muted">{historyLabel(t)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
