"use client";

import { useState } from "react";
import { useHoldPage } from "@/components/page-restart";
import { Button, FailureNote } from "@/components/ui";
import { Answer, AnswerField } from "@/components/writing/answer-field";
import { keepCursor } from "@/components/writing/fix-box";
import { Situation } from "@/components/writing/grade-view";
import { ApiError, api } from "@/lib/api";
import { gapSentence } from "@/lib/writing";
import type { WritingPiece } from "@/lib/writing-types";

const SEE_GREEN_MS = 1500;

export function RetryStep({ piece: first, onChanged }: { piece: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  const [queue] = useState(() => first.retry ?? []);
  const [at, setAt] = useState(0);
  const [piece, setPiece] = useState(first);
  const [text, setText] = useState("");
  const [tried, setTried] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  useHoldPage();
  const index = queue[at];
  const mistake = piece.grade!.corrections[index];
  const result = piece.fixes?.[index]?.retry;

  function next(now: WritingPiece) {
    if (at + 1 >= queue.length) return onChanged(now);
    setText("");
    setAt(at + 1);
  }

  async function send(path: string, body: Record<string, unknown>, then: (now: WritingPiece) => void) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      then(await api<WritingPiece>(`writing/tests/${piece.id}/${path}`, { body }));
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
    } finally {
      setBusy(false);
    }
  }

  const answered = (now: WritingPiece) => {
    setPiece(now);
    if (now.fixes?.[index]?.retry === "right") setTimeout(() => next(now), SEE_GREEN_MS);
  };
  function check() {
    if (!text.trim()) return;
    setTried(text.trim());
    void send("retries", { index, text }, answered);
  }

  function giveUp() {
    setTried("");
    void send("retries", { index }, answered);
  }

  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      <section aria-label="Try these again" className="space-y-4 rounded-xl border border-line bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Try these again: {queue.length - at}</h2>
            <p className="mt-1 text-sm text-muted">You were shown these answers. Type each one from memory. Your score doesn&apos;t change.</p>
          </div>
          {!result && <Button variant="secondary" disabled={busy} onClick={() => void send("retries/skip", {}, onChanged)}>Skip</Button>}
        </div>
        {result === "missed" && <Attempt text={tried} language={piece.language} />}
        <Gap piece={piece} index={index} answer={result ? mistake.corrected : null} />
        {!result && <p className="text-sm">You first wrote: <span className="font-reading text-bad" lang={piece.language}>{mistake.original}</span></p>}
        {result === "right" && <p role="status" className="text-sm font-medium text-good">Right.</p>}
        {result === "missed" && (
          <div className="space-y-3 text-sm">
            <Answer {...mistake} language={piece.language} />
            <Button autoFocus onClick={() => next(piece)}>Next</Button>
          </div>
        )}
        {!result && (
          <div key={index}>
            <AnswerField label="Your answer" language={piece.language} value={text} onChange={setText} onEnter={check} />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onMouseDown={keepCursor} onClick={check} disabled={busy}>Check</Button>
              <Button variant="secondary" onMouseDown={keepCursor} disabled={busy} onClick={giveUp}>I don&apos;t know</Button>
            </div>
          </div>
        )}
        <FailureNote error={error} />
      </section>
    </div>
  );
}

function Attempt({ text, language }: { text: string; language: string }) {
  return text && <p className="text-sm">You typed: <span className="font-reading text-bad" lang={language}>{text}</span></p>;
}

function Gap({ piece, index, answer }: { piece: WritingPiece; index: number; answer?: string | null }) {
  const sentence = gapSentence(piece.content ?? "", piece.grade!.corrections, index, piece.fixes);
  if (!sentence) return null;
  return (
    <p data-testid="gap" className="font-reading text-lg leading-relaxed whitespace-pre-wrap" lang={piece.language}>
      {sentence.before}
      {answer
        ? <mark className="rounded bg-good-soft px-0.5 text-ink">{answer}</mark>
        : <span role="img" aria-label="missing words" className="inline-block w-24 border-b-2 border-accent">&nbsp;</span>}
      {sentence.after}
    </p>
  );
}
