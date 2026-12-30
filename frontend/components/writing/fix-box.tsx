"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { inputClass } from "@/components/ui";
import { AccentBar } from "@/components/writing/accent-bar";
import { typeInto } from "@/lib/accents";
import { accentsToAdd, carryMarks, markPieces } from "@/lib/fix-marks";
import { mistakeSummary } from "@/lib/writing";
import type { WritingCorrection, WritingFix } from "@/lib/writing-types";

const FIELD_TEXT = "font-reading [font-kerning:none] [font-variant-ligatures:none]";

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
  const behind = useRef<HTMLSpanElement | null>(null);
  const marks = carryMarks(fix.checked ?? mistake.original, fix.marks ?? [], value);
  const accents = accentsToAdd(value, marks);

  function followScroll() {
    if (behind.current && input.current) behind.current.style.transform = `translateX(${-input.current.scrollLeft}px)`;
  }

  useLayoutEffect(followScroll);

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
      <p className="text-muted">{mistakeSummary(mistake)}</p>
      {fix.answer && (
        <p className="mt-2 font-medium">The correction is “<span lang={language}>{fix.answer}</span>”. Type it to finish.</p>
      )}
      {fix.attempts > 0 && <p className="mt-2 text-bad">Not quite.{fix.hint ? ` ${fix.hint}` : ""}</p>}
      {marks.some((m) => m.missingLetter) && <p className="mt-2 font-medium">A letter is missing</p>}
      {accents && <p className="mt-2 font-medium">Accents: <span lang={language}>{accents}</span></p>}
      <div data-field className="relative mt-2 rounded-lg bg-card">
        <div aria-hidden className={`${FIELD_TEXT} pointer-events-none absolute inset-0 border border-transparent px-3 py-2 text-sm text-transparent`}>
          <div className="overflow-hidden whitespace-pre">
            <span ref={behind} className="inline-block">
              {markPieces(value, marks).map((p, i) => !p.marked ? <span key={i}>{p.text}</span> : (
                <mark key={i} className={p.text
                  ? "rounded-xs bg-bad-soft text-transparent shadow-[inset_0_-2px_var(--bad)]"
                  : "absolute inset-y-0 w-0.5 bg-bad"}>{p.text}</mark>
              ))}
            </span>
          </div>
        </div>
        <input
          ref={input}
          autoFocus
          className={`${inputClass} ${FIELD_TEXT} relative`}
          style={{ backgroundColor: "transparent" }}
          onScroll={followScroll}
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
      </div>
      {pasteBlocked && <p className="mt-1 text-xs text-muted">Pasting is turned off: type it yourself.</p>}
      <div className="mt-2">
        <AccentBar language={language} onPick={(letter) => input.current && typeInto(input.current, letter, onChange)} />
      </div>
    </div>
  );
}
