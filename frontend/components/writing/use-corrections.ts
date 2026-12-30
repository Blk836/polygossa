"use client";

import { useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import type { WritingFix, WritingPiece } from "@/lib/writing-types";

const QUIET_AFTER_MS = 1200;

export type Open = { index: number; top: number };

export function useCorrections(first: WritingPiece) {
  const [piece, setPiece] = useState(first);
  const [rewrites, setRewrites] = useState<Record<number, string>>(() => startingText(first));
  const [open, setOpen] = useState<Open | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  const sentQuietly = useRef<Record<number, string>>(lastTried(first.fixes ?? []));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const marks = useRef<Record<number, HTMLElement | null>>({});
  const [solved, setSolved] = useState<number | null>(null);
  const fixes = piece.fixes ?? [];

  function receive(next: WritingPiece) {
    const newly = (next.fixes ?? []).findIndex((f, i) => f.fixed && !fixes[i]?.fixed);
    if (newly >= 0) setSolved(newly);
    setPiece(next);
  }

  function openAt(index: number | null) {
    const el = index === null ? null : marks.current[index];
    setOpen(el && index !== null ? { index, top: el.offsetTop + el.offsetHeight + 4 } : null);
  }

  async function quiet(index: number, text: string) {
    const typed = norm(text);
    if (!typed || typed === sentQuietly.current[index]) return;
    sentQuietly.current[index] = typed;
    try {
      const next = await api<WritingPiece>(`writing/tests/${piece.id}/fixes`, { body: { rewrites: [{ index, text }], quiet: true } });
      receive(next);
      if (next.fixes?.[index]?.fixed) openAt(nextRed(next.fixes, index));
    } catch {
      delete sentQuietly.current[index];
    }
  }

  function change(index: number, text: string) {
    setRewrites((r) => ({ ...r, [index]: text }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void quiet(index, text), QUIET_AFTER_MS);
  }

  async function check() {
    const sent = toCheck(fixes, rewrites, (piece.grade?.corrections ?? []).map((c) => c.original));
    if (sent.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api<WritingPiece>(`writing/tests/${piece.id}/fixes`, { body: { rewrites: sent } });
      receive(next);
      setError(next.checkError ?? null);
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
    } finally {
      setBusy(false);
    }
  }

  const suggested = (t: WritingPiece) => setPiece((p) => ({ ...p, improve: t.improve }));

  return {
    suggested, solved, piece, fixes, rewrites, busy, error, openAt, change, quiet, check,
    markRef: (i: number, el: HTMLElement | null) => { marks.current[i] = el; },
    shown: open && !fixes[open.index]?.fixed ? open : null,
    done: fixes.length > 0 && fixes.every((f) => f.fixed),
    close: () => setOpen(null),
    next: (from: number) => openAt(nextRed(fixes, from)),
  };
}

function toCheck(fixes: WritingFix[], rewrites: Record<number, string>, originals: string[]) {
  return fixes.flatMap((f, index) => {
    const text = rewrites[index]?.trim();
    return !f.fixed && text && text !== originals[index] ? [{ index, text: rewrites[index] }] : [];
  });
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
