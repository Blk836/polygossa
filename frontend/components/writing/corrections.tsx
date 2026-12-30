"use client";

import { useEffect, useState } from "react";
import { useHoldPage } from "@/components/page-restart";
import { Button, FailureNote } from "@/components/ui";
import { FixBox } from "@/components/writing/fix-box";
import { ScoreCard, Situation } from "@/components/writing/grade-view";
import { ImprovePart, useAllSuggestions } from "@/components/writing/improve";
import { MarkedEssay } from "@/components/writing/marked-essay";
import { useCorrections } from "@/components/writing/use-corrections";
import { afterCorrections } from "@/lib/writing";
import type { RubricScore } from "@/lib/types";
import type { WritingCorrection, WritingPiece } from "@/lib/writing-types";

const SEE_GREEN_MS = 1000;

export function CorrectionStep({ piece: first, onChanged }: { piece: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  const c = useCorrections(first);
  useHoldPage();
  const { piece, fixes, shown, done } = c;
  useEffect(() => {
    if (!done) return;
    const moveOn = setTimeout(() => onChanged(piece), SEE_GREEN_MS);
    return () => clearTimeout(moveOn);
  }, [done, piece, onChanged]);
  const grade = piece.grade!;
  const all = useAllSuggestions(piece, grade.rubric, c.suggested);
  const [boxHeight, setBoxHeight] = useState(0);
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      <ScoreCard grade={grade} test={piece} partAction={(r) => <PartAhead piece={piece} part={r} failed={all.failed} onChanged={c.suggested} />} />
      {all.note}
      <section aria-label="Your corrections" className="space-y-4 rounded-xl border border-line bg-card p-5">
        <div>
          <h2 className="font-display text-lg font-semibold">Corrections to do: {piece.correctionsLeft ?? 0}</h2>
          <p className="mt-1 text-sm text-muted">Click a red part to fix it. A right fix turns green by itself.</p>
          <WhatsNext piece={piece} />
        </div>
        <div className="relative" style={shown ? { minHeight: shown.top + boxHeight } : undefined}>
          <MarkedEssay content={piece.content ?? ""} language={piece.language} corrections={grade.corrections} fixes={fixes}
            openIndex={shown?.index ?? null} onOpen={c.openAt} markRef={c.markRef} />
          {shown && (
            <FixBox key={shown.index} mistake={grade.corrections[shown.index]} fix={fixes[shown.index]}
              language={piece.language} value={c.rewrites[shown.index] ?? ""} top={shown.top} onHeight={setBoxHeight}
              onChange={(v) => c.change(shown.index, v)} onNow={() => void c.quiet(shown.index, c.rewrites[shown.index] ?? "")}
              onNext={() => c.next(shown.index)} onClose={c.close} />
          )}
        </div>
        <Solved corrections={grade.corrections} index={c.solved} language={piece.language} />
        {done
          ? <p role="status" className="text-sm font-medium text-good">All corrected.</p>
          : <Button onClick={() => void c.check()} disabled={c.busy}>{c.busy ? "Checking…" : "Check"}</Button>}
        <FailureNote error={c.error} />
      </section>
    </div>
  );
}

function Solved({ corrections, index, language }: { corrections: WritingCorrection[]; index: number | null; language: string }) {
  if (index === null) return null;
  const mistake = corrections[index];
  return (
    <p role="status" className="text-sm"><span className="font-medium text-good" lang={language}>{mistake.corrected}</span> {mistake.explanation}</p>
  );
}

function PartAhead({ piece, part, failed, onChanged }: { piece: WritingPiece; part: RubricScore; failed: boolean; onChanged: (t: WritingPiece) => void }) {
  if (!piece.improve || part.score >= 5) return null;
  return (
    <>
      {piece.improve.required?.includes(part.criterion) && <p className="mt-2 text-sm font-medium">You&apos;ll revise this next</p>}
      <ImprovePart piece={piece} part={part.criterion} failed={failed} onChanged={onChanged} />
    </>
  );
}

function WhatsNext({ piece }: { piece: WritingPiece }) {
  const next = afterCorrections(piece);
  return next && <p className="mt-1 text-sm">{next}</p>;
}
