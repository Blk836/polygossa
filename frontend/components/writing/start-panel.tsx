"use client";

import Link from "next/link";
import { useState } from "react";
import { Polly } from "@/components/polly";
import { Button, FailureNote } from "@/components/ui";
import { LadderProgress } from "@/components/writing/ladder-progress";
import { ApiError, api } from "@/lib/api";
import { languageName } from "@/lib/languages";
import type { WritingLadder, WritingPiece } from "@/lib/writing-types";
import { historyLabel, unfinishedTopic } from "@/lib/writing";

export function StartPanel({ language, history, ladder, onStarted }: {
  language: string;
  history: WritingPiece[];
  ladder: WritingLadder | null;
  onStarted: (t: WritingPiece) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | string | null>(null);
  const pending = history.find(unfinishedTopic);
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
      <section aria-label="Today's topic" className="rounded-xl border border-line bg-card">
        <div className="flex items-center gap-6 p-5 sm:p-6">
          <div className="min-w-0 flex-1">
            <NextSkill next={ladder?.next} level={ladder?.level} />
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button onClick={() => void start("topic")} disabled={busy !== null || !!pending}>{topicLabel}</Button>
              <Link href="/writing/topics" className="text-sm font-medium text-accent hover:underline">See all topics</Link>
            </div>
          </div>
          <Polly mood="happy" prop="pencil" className="hidden size-28 shrink-0 sm:block" />
        </div>
        {ladder && <LadderProgress ladder={ladder} />}
      </section>
      <section aria-labelledby="free-writing" className="flex flex-col gap-3 rounded-xl border border-line bg-card px-5 py-4 sm:flex-row sm:items-center sm:px-6 sm:gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="free-writing" className="font-medium">Free writing</h2>
          <p className="text-sm text-muted">Something else on your mind? Write about it in {languageName(language)}.</p>
        </div>
        <Button variant="secondary" className="self-start sm:self-auto" onClick={() => void start("free")} disabled={busy !== null}>{freeLabel}</Button>
      </section>
      <FailureNote error={error} />
    </div>
  );
}

function nextLabel(next: WritingLadder["next"], level: WritingLadder["level"] | undefined): string {
  if (!next) return "Today's topic";
  if (next.review) return `Review · ${next.level}`;
  return level && next.level !== level ? `Practice · ${next.level}` : "Your next skill";
}

function NextSkill({ next, level }: { next: WritingLadder["next"]; level?: WritingLadder["level"] }) {
  const label = nextLabel(next, level);
  return (
    <>
      <p className="text-xs font-semibold tracking-wide text-rubric uppercase">{label}</p>
      <h2 className="mt-1 font-display text-3xl leading-tight font-semibold text-balance sm:text-4xl">{next?.name ?? "Your next topic"}</h2>
      <p className="mt-2 text-muted">{next?.about ?? "A topic for the skill you need next."}</p>
    </>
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
