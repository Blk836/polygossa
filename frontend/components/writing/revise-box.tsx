"use client";

import { useState } from "react";
import { useHoldPage } from "@/components/page-restart";
import { Polly } from "@/components/polly";
import { Bone, SectionLoading } from "@/components/skeletons/parts";
import { Button, FailureNote } from "@/components/ui";
import { useSavedText } from "@/components/writing/use-saved-text";
import { WritingArea } from "@/components/writing/writing-area";
import { ApiError, api } from "@/lib/api";
import type { WritingPiece } from "@/lib/writing-types";
import { countWriting, revisionStart } from "@/lib/writing";

export function ReviseBox({ piece, autoFocus, onDone }: { piece: WritingPiece; autoFocus?: boolean; onDone: (t: WritingPiece) => void }) {
  const draft = useSavedText(`writing/tests/${piece.id}/revision/draft`, revisionStart(piece));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  useHoldPage();
  const count = countWriting(draft.text, piece.language);
  const enough = count >= piece.minWords;

  async function handIn() {
    if (busy) return;
    draft.discard();
    setBusy(true);
    setError(null);
    try {
      const revised = await api<WritingPiece>(`writing/tests/${piece.id}/revision`, { body: { content: draft.text } });
      window.scrollTo({ top: 0 });
      onDone(revised);
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
      setBusy(false);
      draft.change(draft.text);
    }
  }

  if (busy) return <MarkingOutline />;
  return (
    <section aria-label="Revise your writing" className="space-y-3 rounded-xl border border-line bg-card p-5">
      <h2 className="font-display text-lg font-semibold">Revise your writing</h2>
      <p className="text-sm text-muted">This starts from your {piece.improve?.revision ? "latest revision" : "corrected text"}. Your changes are saved as you type.</p>
      <WritingArea language={piece.language} label="Your revision" text={draft.text} autoFocus={autoFocus} onChange={draft.change} />
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void handIn()} disabled={!enough}>Hand in revision</Button>
        <span className={`text-sm tabular-nums ${enough ? "text-good" : "text-muted"}`}>
          {piece.kind === "topic" ? `${count} / ${piece.minWords} ${piece.unit}` : `${count} ${piece.unit}`}
        </span>
      </div>
      <FailureNote error={error} />
    </section>
  );
}

function MarkingOutline() {
  return (
    <div className="space-y-4 rounded-xl border border-line bg-card p-5">
      <div className="flex items-center gap-3">
        <Polly mood="thinking" prop="pencil" className="size-16 shrink-0" />
        <p className="font-medium">Marking your revision…</p>
      </div>
      <SectionLoading label="revision results">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">{[0, 1, 2, 3].map((i) => <Bone key={i} className="h-7 w-32 rounded-full" />)}</div>
          <Bone className="h-4 w-3/4" />
        </div>
      </SectionLoading>
    </div>
  );
}
