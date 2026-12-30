"use client";

import { ScoreCard, Situation } from "@/components/writing/grade-view";
import { ReviseBox } from "@/components/writing/revise-box";
import { PartSuggestions, useAllSuggestions } from "@/components/writing/improve";
import type { WritingPiece } from "@/lib/writing-types";
import { advisedParts, criterionName } from "@/lib/writing";

export function StrengthenStep({ piece, onChanged }: { piece: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  const grade = piece.grade!;
  const required = piece.improve?.required ?? [];
  const { failed, note } = useAllSuggestions(piece, grade.rubric, onChanged);
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      <ScoreCard grade={grade} test={piece} />
      <section aria-label="Strengthen your writing" className="space-y-4 rounded-xl border border-line bg-card p-5">
        <div>
          <h2 className="font-display text-lg font-semibold">Strengthen your writing</h2>
          <p className="mt-1 text-sm text-muted">This piece didn&apos;t pass, so revise it once before your next one. If the revision gets at least 4 in every part, the piece passes.</p>
        </div>
        {note}
        {advisedParts(grade, required).map((part) => (
          <PartSuggestions key={part.criterion} piece={piece} part={part} failed={failed} onChanged={onChanged} heading={(
            <>
              <h3 className="flex flex-wrap items-baseline gap-x-2 font-medium">
                {criterionName(part.criterion)}
                {required.includes(part.criterion) && <span className="text-sm font-normal text-warn">Needed to pass</span>}
              </h3>
              {failed && <p className="text-sm">{part.comment}</p>}
            </>
          )} />
        ))}
      </section>
      <ReviseBox piece={piece} autoFocus={false} onDone={onChanged} />
    </div>
  );
}
