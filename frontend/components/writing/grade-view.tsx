"use client";

import { useState, type ReactNode } from "react";
import { Polly } from "@/components/polly";
import { Bone, ButtonBone, CardFrame, SectionLoading } from "@/components/skeletons/parts";
import { Button, FailureNote } from "@/components/ui";
import { ImprovePart, RevisionResult } from "@/components/writing/improve";
import { Listen } from "@/components/writing/listen";
import { ReviseBox } from "@/components/writing/revise-box";
import { TextBlock } from "@/components/writing/text-block";
import { ApiError, api } from "@/lib/api";
import type { RubricScore } from "@/lib/types";
import type { WritingGrade, WritingPiece } from "@/lib/writing-types";
import { criterionName, scoreBand, scoreBreakdown } from "@/lib/writing";

const CRITERIA = ["task", "grammar", "vocabulary", "coherence"];

export function GradeView({ piece, onChanged, onNew }: {
  piece: WritingPiece;
  onChanged: (t: WritingPiece) => void;
  onNew: () => void;
}) {
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      {piece.grade ? <Grade grade={piece.grade} test={piece} onChanged={onChanged} /> : <Ungraded test={piece} onChanged={onChanged} />}
      <Button onClick={onNew}>Write another</Button>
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

function passLine(test: WritingPiece) {
  if (test.revisedPoints !== undefined) {
    const change = `${test.points} → ${test.revisedPoints}`;
    return test.review ? `Review passed after revision: ${change}` : `Passed after revision: ${change}, counts towards “${test.skill}”`;
  }
  if (test.passed) return test.review ? "Review passed" : `Pass: counts towards “${test.skill}”`;
  return `${test.review ? "Review not passed" : "Not a pass yet"}: ${(test.passReasons ?? []).join("; ")}`;
}

export function ScoreCard({ grade, test, partAction }: {
  grade: WritingGrade;
  test: WritingPiece;
  partAction?: (r: RubricScore) => ReactNode;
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
              {passLine(test)}
            </p>
          )}
          <p className="mt-2">{grade.summary}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {grade.rubric.map((r) => (
          <div key={r.criterion} className="rounded-xl border border-line bg-card p-4">
            <div className="flex items-baseline justify-between">
              <p className="font-medium">{criterionName(r.criterion)}</p>
              <p className="text-sm tabular-nums text-muted">{r.score} / 5</p>
            </div>
            <div className="mt-2 flex gap-1" aria-hidden>
              {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= r.score ? "bg-accent" : "bg-line"}`} />)}
            </div>
            {r.comment && <p className="mt-2 text-sm text-muted">{r.comment}</p>}
            {partAction?.(r)}
          </div>
        ))}
      </div>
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
            <div className="flex flex-col items-center gap-2"><Bone className="h-14 w-20" /><Bone className="h-3.5 w-16" /></div>
            <div className="flex-1 space-y-2"><Bone className="h-7 w-32" /><Bone className="h-3.5 w-56" /><Bone className="h-4 w-3/4" /></div>
          </CardFrame>
          <div data-skeleton="rubric" className="grid gap-3 sm:grid-cols-2">
            {CRITERIA.map((c) => (
              <div key={c} className="rounded-xl border border-line bg-card p-4">
                <div className="flex justify-between"><Bone className="h-4 w-24" /><Bone className="h-3.5 w-10" /></div>
                <Bone className="mt-2 h-1.5 w-full rounded-full" />
                <Bone className="mt-2 h-3.5 w-3/4" />
              </div>
            ))}
          </div>
          <div data-skeleton="texts" className="grid gap-3 md:grid-cols-2">
            {[0, 1].map((i) => <CardFrame key={i}><Bone className="h-3.5 w-28" /><div className="mt-3 space-y-2"><Bone className="h-4 w-full" /><Bone className="h-4 w-5/6" /><Bone className="h-4 w-2/3" /></div></CardFrame>)}
          </div>
          <ButtonBone className="w-40" />
        </div>
      </SectionLoading>
    </div>
  );
}

function ImprovableScore({ grade, test, onChanged }: { grade: WritingGrade; test: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  const [revising, setRevising] = useState(false);
  const { improve } = test;
  if (!improve) return <ScoreCard grade={grade} test={test} />;
  const revise = () => setRevising(true);
  const revised = (t: WritingPiece) => {
    setRevising(false);
    onChanged(t);
  };
  return (
    <>
      {improve.revision && <RevisionResult piece={test} revision={improve.revision} onChanged={onChanged} />}
      <ScoreCard grade={grade} test={test} partAction={(r) => r.score < 5
        && <ImprovePart piece={test} part={r.criterion} onChanged={onChanged} onRevise={revising ? undefined : revise} />} />
      {revising && <ReviseBox piece={test} onDone={revised} />}
      {!revising && (improve.draft !== undefined || improve.revision) && (
        <Button variant="secondary" onClick={revise}>{improve.draft !== undefined ? "Continue your revision" : "Revise again"}</Button>
      )}
    </>
  );
}

function Grade({ grade, test, onChanged }: { grade: WritingGrade; test: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  return (
    <>
      <ImprovableScore grade={grade} test={test} onChanged={onChanged} />
      {grade.corrections.length > 0 && (
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="font-display text-lg font-semibold">Corrections</h2>
          <ul className="mt-3 space-y-3" lang={test.language}>
            {grade.corrections.map((c, i) => (
              <li key={i} className="text-sm">
                <span className="text-bad line-through">{c.original}</span> → <span className="font-medium text-good">{c.corrected}</span>
                <p className="text-muted" lang="en">{c.explanation}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className={`grid gap-3 ${test.improve?.revision ? "" : "md:grid-cols-2"}`}>
        {!test.improve?.revision && <TextBlock title="What you wrote" text={test.content ?? ""} language={test.language} />}
        {test.status === "finished"
          ? <Listen piece={test} text={grade.correctedText ?? ""} />
          : <TextBlock title="Corrected" text={grade.correctedText ?? ""} language={test.language} />}
      </div>
    </>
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
