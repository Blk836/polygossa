"use client";

import { useState } from "react";
import { Button, FailureNote } from "@/components/ui";
import { SuggestionList, SuggestionsFailed, SuggestionsOutline, useSuggestions } from "@/components/writing/suggestions";
import { TextBlock } from "@/components/writing/text-block";
import { ApiError, api } from "@/lib/api";
import type { WritingPiece, WritingRevision } from "@/lib/writing-types";
import { criterionName } from "@/lib/writing";

type PartProps = { piece: WritingPiece; part: string; onChanged: (t: WritingPiece) => void; onRevise?: () => void };

export function ImprovePart(props: PartProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button type="button" aria-expanded={open} aria-label={`Improve this: ${criterionName(props.part)}`} onClick={() => setOpen((o) => !o)}
        className="text-sm font-medium text-accent hover:underline">
        {open ? "Hide suggestions" : "Improve this"}
      </button>
      {open && <PartSuggestions {...props} />}
    </div>
  );
}

export function PartSuggestions({ piece, part, onChanged, onRevise }: PartProps) {
  const found = piece.improve?.suggestions[part];
  const { error, retry } = useSuggestions(piece, !!found, part, onChanged);
  return (
    <div role="group" aria-label={`Suggestions for ${criterionName(part)}`} className="mt-2 space-y-3">
      {found ? <SuggestionList suggestions={found} language={piece.language} />
        : error ? <SuggestionsFailed error={error} onRetry={retry} /> : <SuggestionsOutline />}
      {found && onRevise && <Button variant="secondary" onClick={onRevise}>Revise my writing</Button>}
    </div>
  );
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
