"use client";

import { useState } from "react";
import { Polly } from "@/components/polly";
import { Bone, ButtonBone, CardFrame, SectionLoading } from "@/components/skeletons/parts";
import { Button, FailureNote } from "@/components/ui";
import { PartCards, type PartAction } from "@/components/writing/part-cards";
import { Result } from "@/components/writing/result";
import { TextBlock } from "@/components/writing/text-block";
import { ApiError, api } from "@/lib/api";
import type { WritingGrade, WritingPiece } from "@/lib/writing-types";
import { fullPassLine, scoreBand, scoreBreakdown } from "@/lib/writing";

const CRITERIA = ["task", "grammar", "vocabulary", "coherence"];

export function GradeView({ piece, onChanged, onNew }: {
  piece: WritingPiece;
  onChanged: (t: WritingPiece) => void;
  onNew: () => void;
}) {
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      {piece.grade ? <Result piece={piece} first={piece.grade} onChanged={onChanged} onNew={onNew} /> : (
        <>
          <Ungraded test={piece} onChanged={onChanged} />
          <Button onClick={onNew}>Write another</Button>
        </>
      )}
    </div>
  );
}

const KIND_TITLE = { free: "Free writing", topic: "Topic", test: "Timed test" } as const;

export function Situation({ piece }: { piece: WritingPiece }) {
  const kind = piece.review ? "Review" : KIND_TITLE[piece.kind];
  const title = piece.kind === "free" ? KIND_TITLE.free : [kind, piece.level, piece.skill].filter(Boolean).join(" · ");
  return (
    <div className="rounded-xl border border-line bg-card p-5">
      <p className="text-xs font-semibold tracking-wide text-rubric uppercase">{title}</p>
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
          <p className="font-display text-2xl font-semibold">{scoreBand(points, outOf)}</p>
          <p className="text-sm text-muted">{scoreBreakdown(grade.rubric)}</p>
          {grade.level && <p className="text-sm text-muted">Your writing reads at about {grade.level}.</p>}
          {test.passed !== undefined && (
            <p data-testid="writing-pass" className={`mt-1 text-sm font-medium ${test.passed ? "text-good" : "text-ink"}`}>
              {fullPassLine(test)}
            </p>
          )}
          <p className="mt-2">{grade.summary}</p>
        </div>
      </div>
      <PartCards rubric={grade.rubric} partAction={partAction} />
      {(grade.tips?.length ?? 0) > 0 && (
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="font-display text-lg font-semibold">Tips <span className="text-sm font-normal text-muted">(optional)</span></h2>
          <ul className="mt-3 space-y-3" lang={test.language}>
            {grade.tips!.map((t, i) => (
              <li key={i} className="text-sm">
                {t.original} → <span className="font-medium">{t.better}</span>
                <p className="text-muted" lang="en">{t.explanation}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function GradingOutline({ piece }: { piece: WritingPiece }) {
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      <div data-testid="grading-polly" className="flex items-center gap-3">
        <Polly mood="thinking" prop="pencil" className="size-16 shrink-0" />
        <p className="font-medium">Grading your writing…</p>
      </div>
      <SectionLoading label="results">
        <div className="space-y-5">
          <CardFrame part="score" className="flex flex-wrap items-center gap-6">
            <Bone className="h-12 w-32" />
            <div className="flex-1 space-y-2"><Bone className="h-4 w-56" /><Bone className="h-4 w-3/4" /><ButtonBone className="w-40" /></div>
          </CardFrame>
          <div data-skeleton="rubric" className="divide-y divide-line rounded-xl border border-line bg-card px-5">
            {CRITERIA.map((c) => (
              <div key={c} className="flex items-center gap-4 py-3.5"><Bone className="h-4 w-24" /><Bone className="h-1.5 w-24 rounded-full" /><Bone className="h-3.5 flex-1" /></div>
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
