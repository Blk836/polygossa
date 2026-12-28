"use client";

import { useEffect, useState } from "react";
import { Bone, SectionLoading } from "@/components/skeletons/parts";
import { Button, FailureNote } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import type { WritingPiece, WritingSuggestion } from "@/lib/writing-types";

export function useSuggestions(piece: WritingPiece, ready: boolean, ask: { part?: string; all?: true }, onChanged: (t: WritingPiece) => void) {
  const [error, setError] = useState<ApiError | string | null>(null);
  const [round, setRound] = useState(0);
  const id = piece.id;
  const { part, all } = ask;

  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    api<WritingPiece>(`writing/tests/${id}/suggestions`, { body: { part, all } })
      .then((t) => !cancelled && onChanged(t))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e : String(e)));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, part, all, ready, round]);

  const retry = () => {
    setError(null);
    setRound((r) => r + 1);
  };
  return { error, retry };
}

export function SuggestionList({ suggestions, language }: { suggestions: WritingSuggestion[]; language: string }) {
  return (
    <ul className="space-y-2 text-sm">
      {suggestions.map((s, i) => (
        <li key={i} className="rounded-lg bg-paper px-3 py-2">
          {s.quote && <p className="font-reading text-muted" lang={language}>“{s.quote}”</p>}
          <p>{s.advice}</p>
        </li>
      ))}
    </ul>
  );
}

export function SuggestionsOutline() {
  return (
    <SectionLoading label="suggestions">
      <div className="space-y-2">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-1.5 rounded-lg bg-paper px-3 py-2"><Bone className="h-3.5 w-2/5" /><Bone className="h-3.5 w-4/5" /></div>
        ))}
      </div>
    </SectionLoading>
  );
}

export function SuggestionsFailed({ error, onRetry }: { error: ApiError | string; onRetry: () => void }) {
  return (
    <div className="space-y-2">
      <FailureNote error={error} />
      <Button variant="secondary" onClick={onRetry}>Try again</Button>
    </div>
  );
}
