"use client";

import { useState } from "react";
import { Button, FailureNote } from "@/components/ui";
import { SuggestionList, SuggestionsFailed, SuggestionsOutline, useSuggestions } from "@/components/writing/suggestions";
import { TextBlock } from "@/components/writing/text-block";
import { ApiError, api } from "@/lib/api";
import type { WritingPiece, WritingRevision } from "@/lib/writing-types";
import { criterionName, scoreChanges } from "@/lib/writing";

type PartProps = { piece: WritingPiece; part: string; onChanged: (t: WritingPiece) => void; onRevise?: () => void };

export function ImprovePart(props: PartProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button type="button" aria-expanded={open} aria-label={`Improve this: ${criterionName(props.part)}`} onClick={() => setOpen((o) => !o)}
        className="text-sm font-medium text-accent hover:underline">
        {open ? "Hide suggestions" : "Improve this"}
      </button>
      {open && <OpenPart {...props} />}
    </div>
  );
}

function OpenPart({ piece, part, onChanged, onRevise }: PartProps) {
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

export function RevisionResult({ piece, revision, onChanged }: {
  piece: WritingPiece;
  revision: WritingRevision;
  onChanged: (t: WritingPiece) => void;
}) {
  const { grade } = revision;
  return (
    <section aria-label="Your revision" className="space-y-4 rounded-xl border border-line bg-card p-5">
      <h2 className="font-display text-lg font-semibold">Your revision</h2>
      {grade ? (
        <>
          <ul aria-label="Before and after" className="flex flex-wrap gap-2">
            {scoreChanges(piece.grade!.rubric, grade.rubric).map((c) => (
              <li key={c.name} className={`rounded-full border px-3 py-1 text-sm tabular-nums ${c.after > c.before ? "border-good/40 text-good" : c.after < c.before ? "border-warn/40 bg-warn-soft" : "border-line text-muted"}`}>
                {c.name} {c.before} → {c.after}
              </li>
            ))}
          </ul>
          <p>{grade.summary}</p>
        </>
      ) : <NotMarked piece={piece} revision={revision} onChanged={onChanged} />}
      <RevisionVerdict piece={piece} />
      <div className="grid gap-3 md:grid-cols-2">
        <TextBlock title="What you wrote" text={piece.content ?? ""} language={piece.language} />
        <TextBlock title="Your latest revision" text={revision.content} language={piece.language} />
      </div>
      {grade && grade.corrections.length > 0 && (
        <div>
          <h3 className="font-medium">Mistakes in your revision</h3>
          <ul className="mt-2 space-y-2" lang={piece.language}>
            {grade.corrections.map((c, i) => (
              <li key={i} className="text-sm">
                <span className="text-bad line-through">{c.original}</span> → <span className="font-medium text-good">{c.corrected}</span>
                <p className="text-muted" lang="en">{c.explanation}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function RevisionVerdict({ piece }: { piece: WritingPiece }) {
  const reasons = piece.improve?.passReasons;
  if (piece.kind !== "topic") return null;
  return (
    <div className="text-sm">
      {reasons?.length === 0 && <p className="font-medium text-good">This revision passes.</p>}
      {!!reasons?.length && !piece.passed && <p className="font-medium">This revision doesn&apos;t pass yet: {reasons.join("; ")}. You can revise it again.</p>}
      <p className="text-muted">Your Writing level still uses your first score, {piece.points} / {piece.outOf}.</p>
    </div>
  );
}

function NotMarked({ piece, revision, onChanged }: { piece: WritingPiece; revision: WritingRevision; onChanged: (t: WritingPiece) => void }) {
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
    <div className="rounded-lg border border-warn/40 bg-warn-soft p-4">
      <p className="font-medium">Not marked yet. Your revision is saved.</p>
      {revision.error && <p className="mt-1 text-sm text-muted">{revision.error}</p>}
      <Button className="mt-3" variant="secondary" onClick={() => void mark()} disabled={busy}>{busy ? "Marking…" : "Mark it now"}</Button>
      <FailureNote error={error} />
    </div>
  );
}
