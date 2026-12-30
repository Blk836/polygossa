"use client";

import { useRef, useState, type Ref } from "react";
import { useHoldPage } from "@/components/page-restart";
import { Button } from "@/components/ui";
import { FixBox } from "@/components/writing/fix-box";
import { ScoreCard, Situation } from "@/components/writing/grade-view";
import { ImprovePart, useAllSuggestions } from "@/components/writing/improve";
import { MarkedEssay } from "@/components/writing/marked-essay";
import { useCorrections } from "@/components/writing/use-corrections";
import { afterCorrections, fixedWords } from "@/lib/writing";
import type { RubricScore } from "@/lib/types";
import type { WritingCorrection, WritingFix, WritingPiece } from "@/lib/writing-types";

export function CorrectionStep({ piece: first, onChanged }: { piece: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  const c = useCorrections(first);
  useHoldPage();
  const { piece, fixes, shown, done } = c;
  const grade = piece.grade!;
  const all = useAllSuggestions(piece, grade.rubric, c.suggested);
  const [boxHeight, setBoxHeight] = useState(0);
  const explanation = useRef<HTMLParagraphElement>(null);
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
        <div className="relative">
          <MarkedEssay content={piece.content ?? ""} language={piece.language} corrections={c.corrections} fixes={fixes}
            openIndex={shown} onOpen={c.openAt} boxHeight={boxHeight} box={shown !== null && (
              <FixBox key={shown} mistake={c.corrections[shown]} fix={fixes[shown]} language={piece.language}
                value={c.rewrites[shown] ?? ""} busy={c.busy} error={c.error} room={boxHeight} below={explanation} onHeight={setBoxHeight}
                onChange={(v) => c.change(shown, v)} onCheck={() => void c.check(shown)} onGiveUp={() => void c.giveUp(shown)}
                onNext={() => c.next(shown)} onClose={c.close} />
            )} />
        </div>
        <Solved ref={explanation} corrections={c.corrections} fixes={fixes} index={c.solved} language={piece.language} />
        {done && (
          <div className="flex flex-wrap items-center gap-3">
            <Button autoFocus onClick={() => onChanged(piece)}>Continue</Button>
            <p role="status" className="text-sm font-medium text-good">All corrected.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function Solved({ ref, corrections, fixes, index, language }: { ref: Ref<HTMLParagraphElement>; corrections: WritingCorrection[]; fixes: WritingFix[]; index: number | null; language: string }) {
  if (index === null) return null;
  const mistake = corrections[index];
  return (
    <p ref={ref} role="status" className="scroll-mb-24 text-sm">
      {fixes[index].accents && "Right. Watch the accents: "}
      <span className="font-medium text-good" lang={language}>{fixedWords(mistake, fixes[index])}</span>
      {fixes[index].own && <>. Also: <span className="font-medium" lang={language}>{mistake.corrected}</span>.</>}{" "}
      {mistake.explanation}
    </p>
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
