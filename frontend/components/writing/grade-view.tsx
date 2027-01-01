"use client";

import { useState } from "react";
import { Bone, CardFrame, SectionLoading } from "@/components/skeletons/parts";
import { Button, FailureNote } from "@/components/ui";
import { LevelNote } from "@/components/writing/level-note";
import { PartCards, type PartAction } from "@/components/writing/part-cards";
import { Result } from "@/components/writing/result";
import { TextBlock } from "@/components/writing/text-block";
import { ApiError, api } from "@/lib/api";
import type { WritingGrade, WritingPiece } from "@/lib/writing-types";
import { fullPassLine, scoreBand, scoreBreakdown } from "@/lib/writing";
import { writingTime } from "@/lib/writing-history";

const PARTS = { free: 3, topic: 4, test: 4 };

export function GradeView({ piece, onChanged, onNew }: {
  piece: WritingPiece;
  onChanged: (t: WritingPiece) => void;
  onNew: () => void;
}) {
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      <TimeSpent piece={piece} />
      {piece.grade ? <Result piece={piece} first={piece.grade} onChanged={onChanged} onNew={onNew} /> : (
        <>
          <Ungraded test={piece} onChanged={onChanged} />
          <Button onClick={onNew}>Write another</Button>
        </>
      )}
    </div>
  );
}

function TimeSpent({ piece }: { piece: WritingPiece }) {
  const time = writingTime(piece.writingSeconds);
  if (!time || piece.wordCount === undefined) return null;
  return (
    <p data-testid="writing-time" className="text-sm text-muted">
      {piece.wordCount.toLocaleString()} {piece.unit} in {time}
    </p>
  );
}

const KIND_TITLE = { free: "Free writing", topic: "Topic", test: "Timed test" } as const;

export function Situation({ piece }: { piece: WritingPiece }) {
  const kind = piece.review ? "Review" : KIND_TITLE[piece.kind];
  const title = piece.kind === "free" ? KIND_TITLE.free : [kind, piece.level, piece.skill].filter(Boolean).join(" · ");
  return (
    <div className="rounded-xl border border-line bg-card p-5">
      <p className="text-xs font-semibold tracking-wide text-rubric uppercase">{title}</p>
      {piece.topic && piece.topic !== piece.prompt && <h2 className="mt-1 font-display text-xl font-semibold">{piece.topic}</h2>}
      {piece.prompt && <p className="mt-2 font-reading text-lg leading-relaxed">{piece.prompt}</p>}
    </div>
  );
}

export function ScoreCard({ grade, test, partAction }: {
  grade: WritingGrade;
  test: WritingPiece;
  partAction?: PartAction;
}) {
  const points = test.points ?? grade.rubric.reduce((sum, r) => sum + r.score, 0);
  const outOf = test.outOf ?? grade.rubric.length * 5;
  return (
    <>
      <div className="flex flex-wrap items-center gap-6 rounded-xl border border-line bg-card p-5">
        <div className="text-center">
          <p data-testid="writing-score" className="font-display text-5xl font-semibold tabular-nums">{points} / {outOf}</p>
        </div>
        <div className="flex-1">
          {test.passed !== false && <p className="font-display text-2xl font-semibold">{scoreBand(points, outOf)}</p>}
          <p className="text-sm text-muted">{scoreBreakdown(grade.rubric)}</p>
          <LevelNote grade={grade} />
          {test.passed !== undefined && (
            <p data-testid="writing-pass" className={`mt-1 text-sm font-medium ${test.passed ? "text-good" : "text-ink"}`}>
              {fullPassLine(test)}
            </p>
          )}
          <p className="mt-2">{grade.summary}</p>
        </div>
      </div>
      <PartCards rubric={grade.rubric} partAction={partAction} />
    </>
  );
}

export function GradingOutline({ piece }: { piece: WritingPiece }) {
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      <p data-testid="grading" className="font-medium">Grading your writing…</p>
      <SectionLoading label="results">
        <div className="space-y-5">
          <CardFrame part="score" className="flex flex-wrap items-center gap-6">
            <Bone className="h-12 w-32" />
            <div className="flex-1 space-y-2"><Bone className="h-4 w-56" /><Bone className="h-4 w-3/4" /><Bone className="h-4 w-2/3" /></div>
          </CardFrame>
          <div data-skeleton="rubric" className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: PARTS[piece.kind] }, (_, i) => (
              <div key={i} className="space-y-3 rounded-xl border border-line bg-card p-4">
                <div className="flex justify-between"><Bone className="h-4 w-24" /><Bone className="h-4 w-10" /></div>
                <Bone className="h-1.5 w-full rounded-full" />
                <Bone className="h-3.5 w-5/6" />
                <Bone className="h-12 w-full rounded-lg" />
                <Bone className="h-12 w-full rounded-lg" />
              </div>
            ))}
          </div>
          <div data-skeleton="texts">
            <CardFrame><Bone className="h-5 w-28" /><div className="mt-3 space-y-2"><Bone className="h-4 w-full" /><Bone className="h-4 w-5/6" /><Bone className="h-4 w-2/3" /></div></CardFrame>
          </div>
        </div>
      </SectionLoading>
    </div>
  );
}

function Ungraded({ test, onChanged }: { test: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  async function retry() {
    setBusy(true);
    setError(null);
    try {
      onChanged(await api<WritingPiece>(`writing/tests/${test.id}/grade`, { method: "POST" }));
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rounded-xl border border-warn/40 bg-warn-soft p-5">
      <p className="font-medium">Your writing is saved but hasn&apos;t been graded yet.</p>
      {test.gradeError && <p className="mt-1 text-sm text-muted">{test.gradeError}</p>}
      <Button className="mt-3" variant="secondary" onClick={() => void retry()} disabled={busy}>{busy ? "Grading…" : "Grade it now"}</Button>
      <FailureNote error={error} />
      <TextBlock title="What you wrote" text={test.content ?? ""} language={test.language} />
    </div>
  );
}
