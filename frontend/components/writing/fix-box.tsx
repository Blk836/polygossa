"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { inputClass } from "@/components/ui";
import { AccentBar } from "@/components/writing/accent-bar";
import { typeInto } from "@/lib/accents";
import type { WritingCorrection, WritingFix } from "@/lib/writing-types";

export function FixBox({ mistake, fix, language, value, top, onHeight, onChange, onNow, onNext, onClose }: {
  mistake: WritingCorrection;
  fix: WritingFix;
  language: string;
  value: string;
  top: number;
  onHeight: (height: number) => void;
  onChange: (v: string) => void;
  onNow: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => onHeight(el.offsetHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, [onHeight]);

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      onNext();
    } else if (e.key === "Escape") {
      onClose();
    } else if (e.key === "Enter") {
      onNow();
    }
  }

  return (
    <div ref={box} role="group" aria-label={`Fix “${mistake.original}”`} style={{ top }}
      className="absolute inset-x-0 z-10 rounded-lg border border-line bg-card p-3 text-sm shadow-lg">
      <p className="text-muted">{mistake.explanation}</p>
      {fix.answer && (
        <p className="mt-2 font-medium">The correction is “<span lang={language}>{fix.answer}</span>”. Type it to finish.</p>
      )}
      {fix.attempts > 0 && <p className="mt-2 text-bad">Not quite.{fix.hint ? ` ${fix.hint}` : ""}</p>}
      <input
        ref={input}
        autoFocus
        className={`${inputClass} mt-2 font-reading`}
        lang={language}
        value={value}
        spellCheck={false}
        autoCorrect="off"
        autoComplete="off"
        aria-label={`Rewrite “${mistake.original}”`}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          e.preventDefault();
          setPasteBlocked(true);
        }}
      />
      {pasteBlocked && <p className="mt-1 text-xs text-muted">Pasting is turned off: type it yourself.</p>}
      <div className="mt-2">
        <AccentBar language={language} onPick={(letter) => input.current && typeInto(input.current, letter, onChange)} />
      </div>
    </div>
  );
}
