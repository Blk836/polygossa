"use client";

import { ScoreCard, Situation } from "@/components/writing/grade-view";
import { ReviseBox } from "@/components/writing/revise-box";
import { SuggestionList, SuggestionsFailed, SuggestionsOutline, useSuggestions } from "@/components/writing/suggestions";
import type { WritingPiece } from "@/lib/writing-types";
import { criterionName } from "@/lib/writing";

export function StrengthenStep({ piece, onChanged }: { piece: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  const parts = piece.improve?.required ?? [];
  const suggestions = piece.improve?.suggestions ?? {};
  const { error, retry } = useSuggestions(piece, parts.every((p) => suggestions[p]?.length), {}, onChanged);
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      <ScoreCard grade={piece.grade!} test={piece} />
      <section aria-label="Strengthen your writing" className="space-y-4 rounded-xl border border-line bg-card p-5">
        <div>
          <h2 className="font-display text-lg font-semibold">Strengthen your writing</h2>
          <p className="mt-1 text-sm text-muted">This piece didn&apos;t pass, so revise it once before your next one. If the revision gets at least 4 in every part and reads at the topic&apos;s level, the piece passes.</p>
        </div>
        {error && <SuggestionsFailed error={error} onRetry={retry} />}
        {parts.map((part) => (
          <div key={part} role="group" aria-label={`Suggestions for ${criterionName(part)}`}>
            <h3 className="mb-2 font-medium">{criterionName(part)}</h3>
            {suggestions[part]?.length ? <SuggestionList suggestions={suggestions[part]} language={piece.language} />
              : error ? <p className="text-sm">{piece.grade!.rubric.find((r) => r.criterion === part)?.comment}</p>
                : <SuggestionsOutline />}
          </div>
        ))}
      </section>
      <ReviseBox piece={piece} autoFocus={false} onDone={onChanged} />
    </div>
  );
}
