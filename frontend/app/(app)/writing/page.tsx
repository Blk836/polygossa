"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { useMe } from "@/components/me-context";
import { WritingSkeleton } from "@/components/skeletons/pages";
import { ErrorNote, PageHeader } from "@/components/ui";
import { CorrectionStep } from "@/components/writing/corrections";
import { GradeView } from "@/components/writing/grade-view";
import { RetryStep } from "@/components/writing/retry-step";
import { StrengthenStep } from "@/components/writing/strengthen";
import { PastWriting, type Place } from "@/components/writing/past-writing";
import { StartPanel } from "@/components/writing/start-panel";
import { WritingEditor } from "@/components/writing/writing-editor";
import { useWriting } from "@/components/writing/use-writing";
import { useWritingTime } from "@/components/writing/use-writing-time";
import { api } from "@/lib/api";
import { LEARNING_LANGUAGE, languageName } from "@/lib/languages";
import { unfinishedTopic } from "@/lib/writing";
import { mergeCards } from "@/lib/writing-history";
import type { WritingCard, WritingPiece } from "@/lib/writing-types";

export default function WritingPage() {
  const { me } = useMe();
  const language = me.targetLanguage ?? LEARNING_LANGUAGE;
  return (
    <Suspense fallback={<WritingSkeleton />}>
      <Writing key={language} language={language} />
    </Suspense>
  );
}

type View =
  | { kind: "start" }
  | { kind: "write"; piece: WritingPiece }
  | { kind: "correct"; piece: WritingPiece }
  | { kind: "retry"; piece: WritingPiece }
  | { kind: "strengthen"; piece: WritingPiece }
  | { kind: "result"; piece: WritingPiece };

function OpenPiece({ view, onChanged, onTimed, onBack, onNew }: {
  view: Exclude<View, { kind: "start" }>;
  onChanged: (t: WritingPiece) => void;
  onTimed: (id: number, writingSeconds: number) => void;
  onBack: () => void;
  onNew: () => void;
}) {
  const { kind, piece } = view;
  useWritingTime(piece.id, kind, (seconds) => onTimed(piece.id, seconds));
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [piece.id]);
  return (
    <>
      <button type="button" onClick={onBack} className="mb-4 inline-block text-sm text-muted hover:text-ink">← Writing</button>
      {kind === "write" && <WritingEditor key={piece.id} piece={piece} onDone={onChanged} />}
      {kind === "correct" && <CorrectionStep key={piece.id} piece={piece} onChanged={onChanged} />}
      {kind === "retry" && <RetryStep key={piece.id} piece={piece} onChanged={onChanged} />}
      {kind === "strengthen" && <StrengthenStep key={piece.id} piece={piece} onChanged={onChanged} />}
      {kind === "result" && <GradeView key={piece.id} piece={piece} onChanged={onChanged} onNew={onNew} />}
    </>
  );
}

function viewFor(piece: WritingPiece): View {
  if (piece.status === "draft") return { kind: "write", piece };
  if (piece.status === "correcting") return { kind: piece.retry?.length ? "retry" : "correct", piece };
  if (piece.status === "strengthening") return { kind: "strengthen", piece };
  return { kind: "result", piece };
}

const openPiece = (view: View | null) => (view && view.kind !== "start" ? view : null);

type Arrival = { pending?: WritingPiece; wanted: string | null };

const NOTHING: Arrival = { wanted: null };

function onArrival(pieces: WritingPiece[], requested: string | null): Arrival {
  const pending = pieces.find(unfinishedTopic);
  return { pending, wanted: pending ? null : requested };
}

function useRequested(wanted: string | null, onLoaded: (view: View) => void) {
  const loaded = useEffectEvent(onLoaded);
  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    api<WritingPiece>(`writing/tests/${wanted}`).then(viewFor, (): View => ({ kind: "start" })).then((v) => !cancelled && loaded(v));
    return () => {
      cancelled = true;
    };
  }, [wanted]);
}

function Writing({ language }: { language: string }) {
  const writing = useWriting(language);
  const { pieces, record } = writing;
  const [view, setView] = useState<View | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const requested = useSearchParams().get("piece");
  const { pending, wanted } = view || !pieces ? NOTHING : onArrival(pieces, requested);
  if (pending) setView(viewFor(pending));
  useRequested(wanted, setView);

  const open = (t: WritingPiece, from: Place | null) => {
    setPlace(from);
    record(t);
    setView(viewFor(t));
  };
  const openCard = async (card: WritingCard, from: Place) =>
    open(pieces?.find((p) => p.id === card.id) ?? await api<WritingPiece>(`writing/tests/${card.id}`), from);
  const update = (t: WritingPiece) => {
    record(t);
    setView((v) => (openPiece(v)?.piece.id === t.id ? viewFor(t) : v));
  };
  const timed = (id: number, writingSeconds: number) => {
    const withTime = (t: WritingPiece) => ({ ...t, writingSeconds: Math.max(writingSeconds, t.writingSeconds ?? 0) });
    const known = pieces?.find((p) => p.id === id);
    if (known) record(withTime(known));
    setView((v) => {
      const shown = openPiece(v);
      return shown && shown.piece.id === id ? { ...shown, piece: withTime(shown.piece) } : v;
    });
  };
  const toStart = (at: Place | null) => {
    if (!at) window.scrollTo(0, 0);
    setPlace(at);
    setView({ kind: "start" });
    writing.reload();
  };

  const shown = openPiece(view);
  if (!view && (wanted || !writing.settled)) return <WritingSkeleton />;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Writing" subtitle={`Write in ${languageName(language)}. AI marks it, and you fix every mistake.`} />
      <ErrorNote message={writing.error} />
      {shown ? <OpenPiece view={shown} onChanged={update} onTimed={timed} onBack={() => toStart(place)} onNew={() => toStart(null)} />
        : <Start language={language} writing={writing} place={place} onStarted={(t) => open(t, null)} onOpen={openCard} />}
    </div>
  );
}

function Start({ language, writing: { pieces, past, ladder }, place, onStarted, onOpen }: {
  language: string;
  writing: ReturnType<typeof useWriting>;
  place: Place | null;
  onStarted: (t: WritingPiece) => void;
  onOpen: (card: WritingCard, from: Place) => Promise<void>;
}) {
  return (
    <>
      <StartPanel language={language} history={pieces ?? []} ladder={ladder} onStarted={onStarted} />
      {pieces && (
        <PastWriting pieces={mergeCards(past?.pieces ?? [], pieces)} skills={past?.skills ?? []} level={ladder?.level ?? null}
          place={place} partial={!past} onOpen={onOpen} />
      )}
    </>
  );
}
