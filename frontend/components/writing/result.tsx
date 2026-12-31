"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { hasAdvice, NotMarked, PartSuggestions, useAllSuggestions } from "@/components/writing/improve";
import { LevelNote } from "@/components/writing/level-note";
import { Listen } from "@/components/writing/listen";
import { MarkedEssay } from "@/components/writing/marked-essay";
import { ReviseBox } from "@/components/writing/revise-box";
import type { RubricScore } from "@/lib/types";
import type { WritingFix, WritingGrade, WritingPiece } from "@/lib/writing-types";
import { criterionName, fixedCount, fixedWords, latestVersion, mistakeCount, passLine, reviseLabel, suggestionCount, tipsFor, type LatestVersion } from "@/lib/writing";

type Changed = (t: WritingPiece) => void;

const total = (rubric: RubricScore[]) => rubric.reduce((sum, r) => sum + r.score, 0);

export function Result({ piece, first, onChanged, onNew }: { piece: WritingPiece; first: WritingGrade; onChanged: Changed; onNew: () => void }) {
  const [revising, setRevising] = useState(false);
  const latest = latestVersion(piece, first);
  const revise = piece.improve && !revising ? () => setRevising(true) : undefined;
  return (
    <>
      <WaitingRevision piece={piece} onChanged={onChanged} />
      <Summary piece={piece} latest={latest} />
      {!latest.revised && piece.fixes?.length ? <CorrectedText piece={piece} grade={first} fixes={piece.fixes} />
        : <YourText key={latest.text} latest={latest} language={piece.language} />}
      <Parts key={`scores ${latest.text}`} piece={piece} latest={latest} onChanged={onChanged} />
      {revising && <ReviseBox piece={piece} onDone={(t) => { setRevising(false); onChanged(t); }} />}
      <NextSteps label={revise ? reviseLabel(piece, latest.grade) : null} onRevise={revise} quiet={revising} onNew={onNew} />
      {latest.revised ? <FirstTry piece={piece} grade={first} />
        : <Fold title="Corrected text and audio"><Listen piece={piece} text={first.correctedText ?? ""} /></Fold>}
    </>
  );
}

function WaitingRevision({ piece, onChanged }: { piece: WritingPiece; onChanged: Changed }) {
  const revision = piece.improve?.revision;
  return revision && !revision.grade ? <NotMarked piece={piece} revision={revision} onChanged={onChanged} /> : null;
}

const toSuggestions = () => document.querySelector("[data-improve]")?.scrollIntoView({ block: "start", behavior: "smooth" });

function Summary({ piece, latest }: { piece: WritingPiece; latest: LatestVersion }) {
  const { grade, revised } = latest;
  const count = suggestionCount(piece);
  return (
    <section aria-label="Result" className={`flex flex-wrap items-start gap-x-6 gap-y-3 rounded-xl border p-5 ${piece.passed ? "border-good/40 bg-good-soft" : "border-line bg-card"}`}>
      <p data-testid="writing-score" className="font-display text-5xl font-semibold tabular-nums">{total(grade.rubric)} / {grade.rubric.length * 5}</p>
      <div className="min-w-60 flex-1 space-y-2">
        {piece.passed !== undefined && (
          <p data-testid="writing-pass" className={`font-medium ${piece.passed ? "text-good" : "text-ink"}`}>{passLine(piece)}</p>
        )}
        <p>{grade.summary}</p>
        {revised && <p className="text-sm text-muted">First try: {piece.points}</p>}
        <LevelNote grade={grade} />
        {count > 0 && (
          <button type="button" onClick={toSuggestions} className="text-sm font-medium text-accent hover:underline">
            {count} {count === 1 ? "suggestion" : "suggestions"} <span aria-hidden>↓</span>
          </button>
        )}
      </div>
    </section>
  );
}

function NextSteps({ label, onRevise, quiet, onNew }: { label: string | null; onRevise?: () => void; quiet: boolean; onNew: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {label && <Button onClick={onRevise}>{label}</Button>}
      <Button variant={label || quiet ? "secondary" : "primary"} onClick={onNew}>Write another</Button>
    </div>
  );
}

function Parts({ piece, latest, onChanged }: { piece: WritingPiece; latest: LatestVersion; onChanged: Changed }) {
  const { failed, note } = useAllSuggestions(piece, latest.grade.rubric, onChanged);
  return (
    <>
      {note}
      <ul aria-label="Scores" className="divide-y divide-line rounded-xl border border-line bg-card px-5">
        {latest.grade.rubric.map((r) => (
          <PartRow key={r.criterion} part={r} before={latest.changes.find((c) => c.name === criterionName(r.criterion))?.before}
            tips={r.score < 5 ? 0 : tipsFor(latest.grade, r.criterion).length} suggestions={hasAdvice({ piece, part: r, failed }) && <PartSuggestions piece={piece} part={r} failed={failed} onChanged={onChanged} />} />
        ))}
      </ul>
    </>
  );
}

function PartRow({ part, before, tips, suggestions }: { part: RubricScore; before?: number; tips: number; suggestions?: ReactNode }) {
  const [open, setOpen] = useState(tips === 0);
  const name = criterionName(part.criterion);
  return (
    <li data-improve={suggestions && tips === 0 ? "" : undefined} className="scroll-mt-28 py-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:gap-x-4">
        <span className="w-22 font-medium sm:w-24">{name}</span>
        <span className="mt-2.25 flex w-14 gap-1 self-start sm:w-24" aria-hidden>
          {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= part.score ? "bg-accent" : "bg-line"}`} />)}
        </span>
        <span className="w-16 text-sm tabular-nums">{part.score} / 5<Change by={part.score - (before ?? part.score)} /></span>
        <span className="order-last w-full text-sm text-muted sm:order-none sm:w-auto sm:flex-1 sm:basis-0">{part.comment}</span>
        {suggestions && <Toggle name={name} tips={tips} open={open} onToggle={() => setOpen((o) => !o)} />}
      </div>
      {open && suggestions}
    </li>
  );
}

function Toggle({ name, tips, open, onToggle }: { name: string; tips: number; open: boolean; onToggle: () => void }) {
  const place = tips === 0 ? "ml-auto" : "order-last sm:order-none sm:ml-auto";
  const closed = tips === 0 ? "Improve" : `See ${tips} optional ${tips === 1 ? "tip" : "tips"}`;
  return (
    <button type="button" aria-expanded={open} aria-label={tips === 0 ? `Improve this: ${name}` : undefined} onClick={onToggle}
      className={`text-sm font-medium text-accent hover:underline ${place}`}>
      {open ? "Hide" : closed}
    </button>
  );
}

function Change({ by }: { by: number }) {
  if (by === 0) return null;
  const up = by > 0;
  return <span className={`ml-1.5 font-medium ${up ? "text-good" : "text-warn"}`} title={`${up ? "Up" : "Down"} ${Math.abs(by)} from your first try`}>{up ? "↑" : "↓"}{Math.abs(by)}</span>;
}

function YourText({ latest: { text, grade }, language }: { latest: LatestVersion; language: string }) {
  return (
    <section aria-label="Your text" className="rounded-xl border border-line bg-card p-5">
      <h2 className="font-display text-lg font-semibold">Your text</h2>
      <p className="mb-2 text-sm text-muted">{mistakeCount(grade.corrections)}</p>
      <TextWithFixes text={text} grade={grade} language={language} />
    </section>
  );
}

function CorrectedText({ piece, grade, fixes }: { piece: WritingPiece; grade: WritingGrade; fixes: WritingFix[] }) {
  const [original, setOriginal] = useState(false);
  return (
    <section aria-label="Your text" className="rounded-xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">Your text</h2>
        <button type="button" aria-pressed={original} onClick={() => setOriginal((o) => !o)} className="text-sm font-medium text-accent hover:underline">What I wrote</button>
      </div>
      <p className="mb-2 text-sm text-muted">{original ? mistakeCount(grade.corrections) : fixedCount(fixes.length)}</p>
      <TextWithFixes key={String(original)} text={piece.content ?? ""} grade={grade} language={piece.language} fixes={original ? [] : fixes} />
    </section>
  );
}

function TextWithFixes({ text, grade, language, fixes = [] }: { text: string; grade: WritingGrade; language: string; fixes?: WritingFix[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const fix = open === null ? undefined : grade.corrections[open];
  const mine = open === null ? undefined : fixes[open];
  return (
    <>
      <MarkedEssay content={text} language={language} corrections={grade.corrections} fixes={fixes} openIndex={open} fixesOpen
        onOpen={(i) => setOpen((o) => (o === i ? null : i))} />
      <div aria-live="polite">
        {fix && (
          <div data-testid="fix" className="mt-3 rounded-lg bg-paper px-3 py-2 text-sm">
            <p lang={language}><span className="text-bad line-through">{fix.original}</span> → <span className="font-medium text-good">{fixedWords(fix, mine)}</span></p>
            {mine?.own && <p>Also: <span lang={language}>{fix.corrected}</span></p>}
            <p className="text-muted">{fix.explanation}</p>
            {fix.missed && <p className="mt-1"><span className="font-medium">Missed last time.</span> <span className="text-muted">You haven&apos;t changed this part; it should have been marked before.</span></p>}
          </div>
        )}
      </div>
    </>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)} className="rounded-xl border border-line bg-card px-5 py-3">
      <summary className="cursor-pointer font-medium">{title}</summary>
      {open && <div className="space-y-4 pt-3 pb-2">{children}</div>}
    </details>
  );
}

function FirstTry({ piece, grade }: { piece: WritingPiece; grade: WritingGrade }) {
  return (
    <Fold title={`Your first try: ${piece.points} / ${piece.outOf}`}>
      <section aria-label="Your first try" className="space-y-4">
        <p className="text-sm text-muted">Your Writing level uses this score.</p>
        <ul className="space-y-1 text-sm">
          {grade.rubric.map((r) => <li key={r.criterion}><span className="font-medium">{criterionName(r.criterion)} {r.score}</span> <span className="text-muted">{r.comment}</span></li>)}
        </ul>
        <TextWithFixes text={piece.content ?? ""} grade={grade} language={piece.language} />
        <Listen piece={piece} text={grade.correctedText ?? ""} />
      </section>
    </Fold>
  );
}
