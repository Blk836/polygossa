"use client";

import { useState } from "react";
import { useHoldPage } from "@/components/page-restart";
import { Button, FailureNote } from "@/components/ui";
import { GradingOutline, Situation } from "@/components/writing/grade-view";
import { useSavedText } from "@/components/writing/use-saved-text";
import { WritingArea } from "@/components/writing/writing-area";
import { ApiError, api } from "@/lib/api";
import { languageInfo } from "@/lib/languages";
import type { WritingPiece } from "@/lib/writing-types";
import { countWriting } from "@/lib/writing";

export function WritingEditor({ piece, onDone, onBack }: {
  piece: WritingPiece;
  onDone: (t: WritingPiece) => void;
  onBack: () => void;
}) {
  const draft = useSavedText(`writing/tests/${piece.id}/draft`, piece.content ?? "");
  const { text } = draft;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  useHoldPage();
  const count = countWriting(text, piece.language);

  async function submit() {
    if (busy) return;
    draft.discard();
    setBusy(true);
    setError(null);
    try {
      onDone(await api<WritingPiece>(`writing/tests/${piece.id}/submit`, { body: { content: text } }));
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
      setBusy(false);
    }
  }

  if (busy) return <GradingOutline piece={piece} />;

  const enough = count >= piece.minWords;
  const language = languageInfo(piece.language)?.name;
  return (
    <div className="space-y-4">
      <Situation piece={piece} />
      <p className="text-sm text-muted">
        {piece.kind === "topic" ? `Write in ${language}, at least ${piece.minWords} ${piece.unit}.` : `Write about anything you like in ${language}.`}
        {" "}There&apos;s no time limit, and your draft is saved as you type.
      </p>
      <WritingArea language={piece.language} label="Your writing" text={text} onChange={draft.change} />
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void submit()} disabled={!enough}>Submit</Button>
        <Button variant="secondary" onClick={() => { draft.save(); onBack(); }}>Back</Button>
        <span className={`text-sm tabular-nums ${enough ? "text-good" : "text-muted"}`}>
          {piece.kind === "topic" ? `${count} / ${piece.minWords} ${piece.unit}` : `${count} ${piece.unit}`}
        </span>
      </div>
      <FailureNote error={error} />
    </div>
  );
}
