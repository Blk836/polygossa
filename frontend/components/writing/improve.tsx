"use client";

import { useState, type ReactNode } from "react";
import { Button, FailureNote } from "@/components/ui";
import { SuggestionList, SuggestionsFailed, SuggestionsOutline, TipList, useSuggestions } from "@/components/writing/suggestions";
import { TextBlock } from "@/components/writing/text-block";
import { ApiError, api } from "@/lib/api";
import type { RubricScore } from "@/lib/types";
import type { WritingPiece, WritingRevision } from "@/lib/writing-types";
import { criterionName, tipsFor } from "@/lib/writing";

type Changed = (t: WritingPiece) => void;
type PartProps = { piece: WritingPiece; part: RubricScore; failed: boolean; onChanged: Changed };

const gradeOf = (piece: WritingPiece) => piece.improve?.revision?.grade ?? piece.grade!;

export function hasAdvice({ piece, part, failed }: Omit<PartProps, "onChanged">): boolean {
  return (!!piece.improve && !failed && part.score < 5) || tipsFor(gradeOf(piece), part.criterion).length > 0;
}

export function useAllSuggestions(piece: WritingPiece, rubric: RubricScore[], onChanged: Changed) {
  const { improve } = piece;
  const ready = !improve || rubric.every((r) => r.score >= 5 || improve.suggestions[r.criterion]);
  const { error, retry } = useSuggestions(piece, ready, { all: true }, onChanged);
  return { failed: !ready && !!error, note: !ready && error ? <SuggestionsFailed error={error} onRetry={retry} /> : null };
}

export function ImprovePart(props: PartProps) {
  const [open, setOpen] = useState(true);
  if (!hasAdvice(props)) return null;
  return (
    <div className="mt-3">
      <button type="button" aria-expanded={open} aria-label={`Improve this: ${criterionName(props.part.criterion)}`} onClick={() => setOpen((o) => !o)}
        className="text-sm font-medium text-accent hover:underline">
        {open ? "Hide suggestions" : "Improve this"}
      </button>
      {open && <PartSuggestions {...props} />}
    </div>
  );
}

export function PartSuggestions({ heading, ...props }: PartProps & { heading?: ReactNode }) {
  const { piece, part } = props;
  return (
    <div role="group" aria-label={`Suggestions for ${criterionName(part.criterion)}`} className="mt-2 space-y-3">
      {heading}
      {piece.improve && part.score < 5 && <Suggested {...props} />}
      <TipList tips={tipsFor(gradeOf(piece), part.criterion)} language={piece.language} />
    </div>
  );
}

function Suggested({ piece, part, failed, onChanged }: PartProps) {
  const found = piece.improve?.suggestions[part.criterion];
  if (found?.length) return <SuggestionList piece={piece} part={part.criterion} suggestions={found} />;
  if (found) return <NothingFound piece={piece} part={part.criterion} onChanged={onChanged} />;
  return failed ? null : <SuggestionsOutline />;
}

function NothingFound({ piece, part, onChanged }: { piece: WritingPiece; part: string; onChanged: Changed }) {
  const [asked, setAsked] = useState(false);
  return asked ? <AskAgain piece={piece} part={part} onChanged={onChanged} /> : (
    <div className="space-y-2 text-sm">
      <p className="text-muted">No suggestions for this part.</p>
      <Button variant="secondary" onClick={() => setAsked(true)}>Try again</Button>
    </div>
  );
}

function AskAgain({ piece, part, onChanged }: { piece: WritingPiece; part: string; onChanged: Changed }) {
  const { error, retry } = useSuggestions(piece, false, { part }, onChanged);
  return error ? <SuggestionsFailed error={error} onRetry={retry} /> : <SuggestionsOutline />;
}

export function NotMarked({ piece, revision, onChanged }: { piece: WritingPiece; revision: WritingRevision; onChanged: (t: WritingPiece) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  async function mark() {
    setBusy(true);
    setError(null);
    try {
      onChanged(await api<WritingPiece>(`writing/tests/${piece.id}/revision/grade`, { method: "POST" }));
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Your revision" className="space-y-3 rounded-xl border border-warn/40 bg-warn-soft p-5">
      <p className="font-medium">Not marked yet. Your revision is saved.</p>
      {revision.error && <p className="text-sm text-muted">{revision.error}</p>}
      <Button variant="secondary" onClick={() => void mark()} disabled={busy}>{busy ? "Marking…" : "Mark it now"}</Button>
      <FailureNote error={error} />
      <TextBlock title="Your latest revision" text={revision.content} language={piece.language} />
    </section>
  );
}
