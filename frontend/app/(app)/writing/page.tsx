"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useMe } from "@/components/me-context";
import { WritingSkeleton } from "@/components/skeletons/pages";
import { Bone, RowsBone, SectionLoading } from "@/components/skeletons/parts";
import { Empty, ErrorNote, PageHeader, UpgradeNote } from "@/components/ui";
import { CorrectionStep } from "@/components/writing/corrections";
import { GradeView } from "@/components/writing/grade-view";
import { StrengthenStep } from "@/components/writing/strengthen";
import { StartPanel, WritingHistory } from "@/components/writing/start-panel";
import { WritingEditor } from "@/components/writing/writing-editor";
import { api, errorMessage } from "@/lib/api";
import { languageName } from "@/lib/languages";
import { unfinished } from "@/lib/writing";
import type { WritingLadder, WritingPiece } from "@/lib/writing-types";

export default function WritingPage() {
  const { me, isPro } = useMe();
  if (!isPro) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Writing" />
        <UpgradeNote message="Writing practice with AI corrections is part of Pro." />
      </div>
    );
  }
  if (!me.targetLanguage) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Writing" />
        <Empty title="Choose a language first" prop="pencil">Pick the language you&apos;re learning in the top bar.</Empty>
      </div>
    );
  }
  return (
    <Suspense fallback={<WritingSkeleton />}>
      <Writing key={me.targetLanguage} language={me.targetLanguage} />
    </Suspense>
  );
}

type View =
  | { kind: "start" }
  | { kind: "write"; piece: WritingPiece }
  | { kind: "correct"; piece: WritingPiece }
  | { kind: "strengthen"; piece: WritingPiece }
  | { kind: "result"; piece: WritingPiece };

function OpenPiece({ view, onChanged, onBack }: {
  view: Exclude<View, { kind: "start" }>;
  onChanged: (t: WritingPiece) => void;
  onBack: () => void;
}) {
  const { kind, piece } = view;
  return (
    <>
      <button type="button" onClick={onBack} className="mb-4 inline-block text-sm text-muted hover:text-ink">← Writing</button>
      {kind === "write" && <WritingEditor key={piece.id} piece={piece} onDone={onChanged} />}
      {kind === "correct" && <CorrectionStep key={piece.id} piece={piece} onChanged={onChanged} />}
      {kind === "strengthen" && <StrengthenStep key={piece.id} piece={piece} onChanged={onChanged} />}
      {kind === "result" && <GradeView key={piece.id} piece={piece} onChanged={onChanged} onNew={onBack} />}
    </>
  );
}

function viewFor(piece: WritingPiece): View {
  if (piece.status === "draft") return { kind: "write", piece };
  if (piece.status === "correcting") return { kind: "correct", piece };
  if (piece.status === "strengthening") return { kind: "strengthen", piece };
  return { kind: "result", piece };
}

function withNewer(pieces: WritingPiece[], newer: WritingPiece[]): WritingPiece[] {
  return [...newer, ...pieces.filter((p) => !newer.some((n) => n.id === p.id))];
}

function Writing({ language }: { language: string }) {
  const [history, setHistory] = useState<WritingPiece[] | null>(null);
  const [ladder, setLadder] = useState<WritingLadder | null>(null);
  const [view, setView] = useState<View>({ kind: "start" });
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const sinceAsked = useRef<WritingPiece[]>([]);
  const requested = useSearchParams().get("piece");

  useEffect(() => {
    let cancelled = false;
    sinceAsked.current = [];
    api<WritingPiece[]>(`writing/tests?language=${language}`)
      .then((answer) => {
        if (cancelled) return;
        const list = withNewer(answer, sinceAsked.current);
        setHistory(list);
        const pending = list.find(unfinished);
        if (round > 0) return;
        if (pending) setView(viewFor(pending));
        else if (requested) {
          void api<WritingPiece>(`writing/tests/${requested}`).then((t) => !cancelled && setView(viewFor(t))).catch(() => {});
        }
      })
      .catch((e) => !cancelled && setError(errorMessage(e)));
    api<WritingLadder>(`writing/ladder?language=${language}`)
      .then((l) => !cancelled && setLadder(l))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [language, round, requested]);

  const record = (t: WritingPiece) => {
    sinceAsked.current = withNewer(sinceAsked.current, [t]);
    setHistory((h) => withNewer(h ?? [], [t]));
  };
  const show = (t: WritingPiece) => {
    record(t);
    setView(viewFor(t));
  };
  const update = (t: WritingPiece) => {
    record(t);
    setView((v) => (v.kind !== "start" && v.piece.id === t.id ? viewFor(t) : v));
  };
  const backToStart = () => {
    setView({ kind: "start" });
    setRound((r) => r + 1);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Writing" subtitle={`Write in ${languageName(language)}. AI marks it, and you fix every mistake.`} />
      <ErrorNote message={error} />
      {view.kind !== "start" && <OpenPiece view={view} onChanged={update} onBack={backToStart} />}
      {view.kind === "start" && (
        <>
          <StartPanel language={language} history={history ?? []} ladder={ladder} onStarted={show} />
          {history ? <WritingHistory pieces={history} onOpen={show} /> : !error && <SectionLoading label="past writing" className="mt-8"><Bone className="mb-3 h-6 w-28" /><RowsBone count={3} lead /></SectionLoading>}
        </>
      )}
    </div>
  );
}
