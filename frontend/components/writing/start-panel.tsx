"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, FailureNote } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { languageName } from "@/lib/languages";
import type { WritingLadder, WritingPiece } from "@/lib/writing-types";
import { historyLabel, ladderText } from "@/lib/writing";

export function StartPanel({ language, history, ladder, onStarted }: {
  language: string;
  history: WritingPiece[];
  ladder: WritingLadder | null;
  onStarted: (t: WritingPiece) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | string | null>(null);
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

  return (
    <div data-tour="writing-start">
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="flex flex-col rounded-xl border border-line bg-card p-5">
          <h2 className="font-display text-xl font-semibold">Free writing</h2>
          <p className="mt-2 flex-1 text-sm text-muted">
            Write about anything you like in {languageName(language)}, as long or short as you want.
          </p>
          <Button className="mt-4 self-start" onClick={() => void start("free")} disabled={busy !== null}>
            {busy === "free" ? "Opening…" : draft("free") ? "Continue free writing" : "Start free writing"}
          </Button>
        </section>
        <section className="flex flex-col rounded-xl border border-line bg-card p-5">
          <h2 className="font-display text-xl font-semibold">Today&apos;s topic</h2>
          <p className="mt-2 flex-1 text-sm text-muted">
            Each level has its writing skills. Score 15/20 twice in every one to move up.
          </p>
          {ladder && <LadderProgress ladder={ladder} />}
          <Link href="/writing/topics" className="mt-3 text-sm font-medium text-accent-ink hover:underline">See all topics</Link>
          <Button className="mt-4 self-start" onClick={() => void start("topic")} disabled={busy !== null}>
            {busy === "topic" ? "Opening…" : draft("topic") ? "Continue today's topic" : "Get today's topic"}
          </Button>
        </section>
      </div>
      <p className="mt-3 text-sm text-muted">
        After you submit, AI marks your writing and you rewrite every mistake until it&apos;s right.
      </p>
      <FailureNote error={error} />
    </div>
  );
}

function LadderProgress({ ladder }: { ladder: WritingLadder }) {
  return (
    <div className="mt-3 text-sm">
      <p className="font-medium">{ladderText(ladder)}</p>
      <ul aria-label="Skills at this level" className="mt-2 space-y-0.5 text-muted">
        {ladder.skills.map((s) => (
          <li key={s.key} className={s.passed >= s.needed ? "text-good" : ""}>{s.name} · {s.passed} of {s.needed}</li>
        ))}
      </ul>
      {ladder.revisit.length > 0 && (
        <>
          <p className="mt-3 font-medium">To revisit</p>
          <ul aria-label="To revisit" className="mt-1 space-y-0.5 text-muted">
            {ladder.revisit.map((r) => <li key={`${r.level}-${r.key}`}>{r.name} · {r.level}</li>)}
          </ul>
        </>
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
