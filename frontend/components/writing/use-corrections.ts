"use client";

import { useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import type { WritingCorrection, WritingFix, WritingPiece } from "@/lib/writing-types";

const QUIET_AFTER_MS = 1200;

export function useCorrections(first: WritingPiece) {
  const [piece, setPiece] = useState(first);
  const [seen, setSeen] = useState<WritingCorrection[]>(first.grade?.corrections ?? []);
  const [rewrites, setRewrites] = useState<Record<number, string>>(() => startingText(first));
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  const sentQuietly = useRef<Record<number, string>>(lastTried(first.fixes ?? []));
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; index: number; text: string } | null>(null);
  const [solved, setSolved] = useState<number | null>(null);
  const fixes = piece.fixes ?? [];

  function receive(next: WritingPiece) {
    const newly = (next.fixes ?? []).findIndex((f, i) => f.fixed && !fixes[i]?.fixed);
    if (newly >= 0) setSolved(newly);
    setSeen((before) => (next.grade?.corrections ?? []).map((c, i) => (c.corrected ? c : { ...before[i], ...withoutBlanks(c) })));
    setPiece(next);
    setError(next.checkError ?? null);
  }

  function stopWaiting() {
    const last = waiting.current;
    if (last) clearTimeout(last.timer);
    waiting.current = null;
    return last;
  }

  function openAt(index: number | null) {
    const left = stopWaiting();
    if (left) void quiet(left.index, left.text);
    setOpen(index);
    setError(null);
  }

  function moveOn(next: WritingPiece, index: number) {
    if (next.fixes?.[index]?.fixed) setOpen((now) => (now === index ? nextRed(next.fixes ?? [], index) : now));
  }

  async function quiet(index: number, text: string) {
    const typed = norm(text);
    if (!typed || typed === sentQuietly.current[index]) return;
    sentQuietly.current[index] = typed;
    try {
      const next = await api<WritingPiece>(`writing/tests/${piece.id}/fixes`, { body: { rewrites: [{ index, text }], quiet: true } });
      receive({ ...next, checkError: undefined });
      moveOn(next, index);
    } catch {
      delete sentQuietly.current[index];
    }
  }

  function change(index: number, text: string) {
    setRewrites((r) => ({ ...r, [index]: text }));
    stopWaiting();
    const timer = setTimeout(() => {
      waiting.current = null;
      void quiet(index, text);
    }, QUIET_AFTER_MS);
    waiting.current = { timer, index, text };
  }

  async function ask(index: number, path: string, body: Record<string, unknown>) {
    if (busy) return;
    stopWaiting();
    setBusy(true);
    setError(null);
    try {
      const next = await api<WritingPiece>(`writing/tests/${piece.id}/${path}`, { body });
      receive(next);
      moveOn(next, index);
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
    } finally {
      setBusy(false);
    }
  }

  const suggested = (t: WritingPiece) => setPiece((p) => ({ ...p, improve: t.improve }));

  return {
    suggested, solved, piece, fixes, corrections: seen, rewrites, busy, error, openAt, change,
    check: (index: number) => ask(index, "fixes", { rewrites: [{ index, text: rewrites[index] ?? "" }] }),
    giveUp: (index: number) => ask(index, `fixes/${index}/answer`, {}),
    shown: open !== null && !fixes[open]?.fixed ? open : null,
    done: fixes.length > 0 && fixes.every((f) => f.fixed),
    close: () => openAt(null),
    next: (from: number) => openAt(nextRed(fixes, from)),
  };
}

function withoutBlanks(c: WritingCorrection): Partial<WritingCorrection> {
  return Object.fromEntries(Object.entries(c).filter(([, v]) => v !== null && v !== undefined));
}

function nextRed(fixes: WritingFix[], from: number): number | null {
  const after = fixes.findIndex((f, i) => i > from && !f.fixed);
  if (after >= 0) return after;
  const any = fixes.findIndex((f) => !f.fixed);
  return any >= 0 ? any : null;
}

function startingText(piece: WritingPiece): Record<number, string> {
  const fixes = piece.fixes ?? [];
  return Object.fromEntries((piece.grade?.corrections ?? []).flatMap((c, i) =>
    fixes[i]?.fixed ? [] : [[i, fixes[i]?.rewrite ?? c.original]]));
}

function lastTried(fixes: WritingFix[]): Record<number, string> {
  return Object.fromEntries(fixes.flatMap((f, i) => (!f.fixed && f.rewrite ? [[i, norm(f.rewrite)]] : [])));
}

function norm(s: string): string {
  return s.trim().replace(/\s+/g, " ");
}
