"use client";

import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { Button, FailureNote } from "@/components/ui";
import { Answer, AnswerField, type FieldHandle } from "@/components/writing/answer-field";
import type { ApiError } from "@/lib/api";
import { carryMarks } from "@/lib/fix-marks";
import { mistakeSummary, unchanged } from "@/lib/writing";
import type { WritingCorrection, WritingFix } from "@/lib/writing-types";

export const keepCursor = (e: MouseEvent) => e.preventDefault();

const BARS_HEIGHT = 240;

function useInView(box: RefObject<HTMLDivElement | null>, below: RefObject<HTMLElement | null>, room: number) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const both = below.current ? below.current.getBoundingClientRect().bottom - el.getBoundingClientRect().top : Infinity;
    if (both <= window.innerHeight - BARS_HEIGHT) below.current?.scrollIntoView({ block: "nearest" });
    el.scrollIntoView({ block: "nearest" });
  }, [box, below, room]);
}

function useHeight(box: RefObject<HTMLDivElement | null>, onHeight: (height: number) => void) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => onHeight(el.offsetHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, [box, onHeight]);
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const closeOnEscape = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);
}

function shownMarks(mistake: WritingCorrection, fix: WritingFix, value: string) {
  return fix.attempts > 0 ? carryMarks(fix.checked ?? mistake.original, fix.marks ?? [], value) : [];
}

export function FixBox({ mistake, fix, language, value, busy, error, room, below, onHeight, onChange, onCheck, onGiveUp, onNext, onClose }: {
  mistake: WritingCorrection;
  fix: WritingFix;
  language: string;
  value: string;
  busy: boolean;
  error: ApiError | string | null;
  room: number;
  below: RefObject<HTMLElement | null>;
  onHeight: (height: number) => void;
  onChange: (v: string) => void;
  onCheck: () => void;
  onGiveUp: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const field = useRef<FieldHandle>(null);
  const [asked, setAsked] = useState(false);
  const shown = fix.attempts > 0;
  const marks = shownMarks(mistake, fix, value);

  useHeight(box, onHeight);
  useInView(box, below, room);
  useEscape(onClose);

  function check() {
    const same = !shown && unchanged(value, mistake.original);
    setAsked(same);
    if (!same && !busy) onCheck();
    field.current?.focus();
  }

  function giveUp() {
    setAsked(false);
    onGiveUp();
    field.current?.focus();
  }

  return (
    <div ref={box} role="group" aria-label={`Fix “${mistake.original}”`}
      className="absolute inset-x-0 z-10 scroll-mt-36 scroll-mb-24 rounded-lg border border-line bg-card p-3 font-sans text-sm leading-normal whitespace-normal shadow-lg" lang="en">
      <div aria-live="polite">
        {shown ? <Answer {...mistake} language={language} /> : <p className="text-muted">{mistakeSummary(mistake)}</p>}
      </div>
      {shown && <p className="mt-1 text-muted">Type it to move on.</p>}
      <AnswerField ref={field} label={`Rewrite “${mistake.original}”`} language={language} value={value} marks={marks}
        restIsRight={shown && marks.length > 0 && value === fix.checked} onChange={onChange} onEnter={check} onTab={onNext} />
      {asked && <p role="status" className="mt-2">Change the words first, or press “I don&apos;t know” to see the answer.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onMouseDown={keepCursor} onClick={check} disabled={busy}>{busy ? "Checking…" : "Check"}</Button>
        {!shown && <Button variant="secondary" onMouseDown={keepCursor} onClick={giveUp} disabled={busy}>I don&apos;t know</Button>}
      </div>
      <FailureNote error={error} />
    </div>
  );
}
