"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { WritingHistory, WritingLadder, WritingPiece } from "@/lib/writing-types";

type Loaded<T> = { answer: T | null; settled: boolean };

const WAITING = { answer: null, settled: false };

function withNewer(pieces: WritingPiece[], newer: WritingPiece[]): WritingPiece[] {
  return [...newer, ...pieces.filter((p) => !newer.some((n) => n.id === p.id))];
}

export function useWriting(language: string) {
  const [round, setRound] = useState(0);
  const [pieces, setPieces] = useState<WritingPiece[] | null>(null);
  const [past, setPast] = useState<Loaded<WritingHistory>>(WAITING);
  const [ladder, setLadder] = useState<Loaded<WritingLadder>>(WAITING);
  const [error, setError] = useState<string | null>(null);
  const sinceAsked = useRef<WritingPiece[]>([]);

  useEffect(() => {
    let cancelled = false;
    sinceAsked.current = [];
    const load = <T,>(path: string, then: (answer: T) => void, failed: (e: unknown) => void) =>
      void api<T>(`writing/${path}?language=${language}`).then((answer) => !cancelled && then(answer), (e) => !cancelled && failed(e));
    const gaveUp = <T,>(before: Loaded<T>) => ({ ...before, settled: true });
    load<WritingPiece[]>("tests", (answer) => setPieces(withNewer(answer, sinceAsked.current)), (e) => setError(errorMessage(e)));
    load<WritingHistory>("history", (answer) => setPast({ answer, settled: true }), () => setPast(gaveUp));
    load<WritingLadder>("ladder", (answer) => setLadder({ answer, settled: true }), () => setLadder(gaveUp));
    return () => {
      cancelled = true;
    };
  }, [language, round]);

  const record = (t: WritingPiece) => {
    sinceAsked.current = withNewer(sinceAsked.current, [t]);
    setPieces((h) => withNewer(h ?? [], [t]));
  };
  const settled = !!error || (!!pieces && past.settled && ladder.settled);
  return { pieces, past: past.answer, ladder: ladder.answer, error, settled, record, reload: () => setRound((r) => r + 1) };
}
