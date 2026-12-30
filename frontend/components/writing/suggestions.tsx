"use client";

import { useEffect, useState } from "react";
import { Bone, SectionLoading } from "@/components/skeletons/parts";
import { Button, FailureNote } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import type { WritingPiece, WritingSuggestion, WritingTip } from "@/lib/writing-types";
import { quoteNow } from "@/lib/writing";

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

function fixesIn({ content, grade, fixes, improve }: WritingPiece, quote?: string) {
  if (!quote || improve?.revision?.grade) return null;
  return quoteNow(quote, { content: content ?? "", corrections: grade?.corrections ?? [], fixes: fixes ?? [] });
}

export function SuggestionList({ piece, part, suggestions }: { piece: WritingPiece; part: string; suggestions: WritingSuggestion[] }) {
  const { language } = piece;
  const aboutMistakes = part === "grammar";
  const showsFixes = !aboutMistakes || piece.status !== "correcting";
  const all = suggestions.map(({ quote, advice }) => ({ quote, advice, now: showsFixes ? fixesIn(piece, quote) : null }));
  const fixed = aboutMistakes ? all.filter((s) => s.now) : [];
  const open = all.filter((s) => !fixed.includes(s));
  return (
    <>
      {open.length > 0 && (
        <ul className="space-y-2 text-sm">
          {open.map(({ quote, advice, now }, i) => (
            <li key={i} className="rounded-lg bg-paper px-3 py-2">
              {quote && <p className="font-reading text-muted" lang={language}>“{now?.after ?? quote}”</p>}
              <p>{advice}</p>
            </li>
          ))}
        </ul>
      )}
      {fixed.length > 0 && (
        <>
          <p className="text-sm">You&apos;ve fixed these. Watch for them in anything new you write.</p>
          <ul className="space-y-2 text-sm">
            {fixed.map(({ advice, now }, i) => (
              <li key={i} className="rounded-lg bg-paper px-3 py-2">
                <p className="font-reading" lang={language}><span className="text-muted line-through">{now?.before}</span> → <span className="text-good">{now?.after}</span></p>
                <p>{advice}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export function TipList({ tips, language }: { tips: WritingTip[]; language: string }) {
  if (tips.length === 0) return null;
  return (
    <ul className="space-y-2 text-sm">
      {tips.map((t, i) => (
        <li key={i} className="rounded-lg bg-paper px-3 py-2">
          <p className="text-xs text-muted">Optional</p>
          <p className="font-reading" lang={language}>{t.original} → <span className="font-medium">{t.better}</span></p>
          <p>{t.explanation}</p>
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
