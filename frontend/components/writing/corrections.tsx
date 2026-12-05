"use client";

import { useRef, useState } from "react";
import { useHoldPage } from "@/components/page-restart";
import { Button, FailureNote, inputClass } from "@/components/ui";
import { AccentBar } from "@/components/writing/accent-bar";
import { ScoreCard, Situation } from "@/components/writing/grade-view";
import { ApiError, api } from "@/lib/api";
import type { WritingCorrection, WritingFix, WritingPiece } from "@/lib/writing-types";
import { typeInto } from "@/lib/accents";
import { highlightParts } from "@/lib/writing";

export function CorrectionStep({ piece, onChanged }: { piece: WritingPiece; onChanged: (t: WritingPiece) => void }) {
  const grade = piece.grade!;
  const fixes = piece.fixes ?? [];
  const [rewrites, setRewrites] = useState<Record<number, string>>(() => typed(fixes));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  const boxes = useRef<Record<number, HTMLInputElement | null>>({});
  const lastBox = useRef<number | null>(null);
  useHoldPage();

  function pickAccent(letter: string) {
    const open = fixes.findIndex((f) => !f.fixed);
    const index = lastBox.current !== null && boxes.current[lastBox.current] ? lastBox.current : open;
    const el = boxes.current[index];
    if (el) typeInto(el, letter, (v) => setRewrites((r) => ({ ...r, [index]: v })));
  }

  async function check() {
    const sent = fixes.flatMap((f, index) => (!f.fixed && rewrites[index]?.trim() ? [{ index, text: rewrites[index] }] : []));
    if (sent.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api<WritingPiece>(`writing/tests/${piece.id}/fixes`, { body: { rewrites: sent } });
      setRewrites((r) => ({ ...r, ...typed(next.fixes ?? []) }));
      setError(next.checkError ?? null);
      onChanged(next);
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
    } finally {
      setBusy(false);
    }
  }

  const parts = highlightParts(piece.content ?? "", grade.corrections.map((c) => c.original));
  return (
    <div className="space-y-5">
      <Situation piece={piece} />
      <ScoreCard grade={grade} test={piece} />
      <section aria-label="Your corrections" className="space-y-4 rounded-xl border border-line bg-card p-5">
        <div>
          <h2 className="font-display text-lg font-semibold">Corrections to do: {piece.correctionsLeft ?? 0}</h2>
          <p className="mt-1 text-sm text-muted">Rewrite each marked part correctly. The piece is finished when every one is right.</p>
        </div>
        <p className="font-reading whitespace-pre-wrap leading-relaxed" lang={piece.language}>
          {parts.map((p, i) => p.mistake === undefined ? <span key={i}>{p.text}</span>
            : <mark key={i} className={`rounded px-0.5 ${fixes[p.mistake]?.fixed ? "bg-good-soft" : "bg-bad-soft"}`}>{p.text}</mark>)}
        </p>
        <ol className="space-y-3">
          {grade.corrections.map((c, i) => (
            <Mistake key={i} number={i + 1} mistake={c} fix={fixes[i] ?? { fixed: false, attempts: 0 }} language={piece.language}
              value={rewrites[i] ?? ""} onChange={(v) => setRewrites((r) => ({ ...r, [i]: v }))} onEnter={() => void check()}
              inputRef={(el) => { boxes.current[i] = el; }} onFocus={() => { lastBox.current = i; }} />
          ))}
        </ol>
        <AccentBar language={piece.language} onPick={pickAccent} />
        <Button onClick={() => void check()} disabled={busy}>{busy ? "Checking…" : "Check"}</Button>
        <FailureNote error={error} />
      </section>
    </div>
  );
}

function typed(fixes: WritingFix[]): Record<number, string> {
  return Object.fromEntries(fixes.flatMap((f, i) => (!f.fixed && f.rewrite ? [[i, f.rewrite]] : [])));
}

function Mistake({ number, mistake, fix, language, value, onChange, onEnter, inputRef, onFocus }: {
  number: number;
  mistake: WritingCorrection;
  fix: WritingFix;
  language: string;
  value: string;
  onChange: (v: string) => void;
  onEnter: () => void;
  inputRef: (el: HTMLInputElement | null) => void;
  onFocus: () => void;
}) {
  const [pasteBlocked, setPasteBlocked] = useState(false);
  return (
    <li className="rounded-lg border border-line p-3 text-sm">
      <p>
        <span className="mr-2 text-muted">{number}.</span>
        <span className="text-bad line-through" lang={language}>{mistake.original}</span>
      </p>
      <p className="mt-1 text-muted">{mistake.explanation}</p>
      {fix.fixed ? (
        <p className="mt-2 font-medium text-good" lang={language}>✓ {mistake.corrected ?? fix.rewrite}</p>
      ) : (
        <>
          {fix.answer && (
            <p className="mt-2 font-medium">The correction is “<span lang={language}>{fix.answer}</span>”. Type it to finish.</p>
          )}
          {fix.attempts > 0 && (
            <p className="mt-2 text-bad">Not quite.{fix.hint ? ` ${fix.hint}` : ""}</p>
          )}
          <input
            ref={inputRef}
            onFocus={onFocus}
            className={`${inputClass} mt-2 font-reading`}
            lang={language}
            value={value}
            spellCheck={false}
            autoCorrect="off"
            autoComplete="off"
            aria-label={`Rewrite “${mistake.original}”`}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onEnter()}
            onPaste={(e) => {
              e.preventDefault();
              setPasteBlocked(true);
            }}
          />
          {pasteBlocked && <p className="mt-1 text-xs text-muted">Pasting is turned off: type it yourself.</p>}
        </>
      )}
    </li>
  );
}
