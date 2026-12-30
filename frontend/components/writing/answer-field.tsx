"use client";

import { useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { inputClass } from "@/components/ui";
import { AccentBar } from "@/components/writing/accent-bar";
import { typeInto } from "@/lib/accents";
import { markPieces } from "@/lib/fix-marks";
import type { FixMark } from "@/lib/writing-types";

const FIELD_TEXT = "font-reading [font-kerning:none] [font-variant-ligatures:none]";
const WRONG = "rounded-xs bg-bad-soft text-transparent shadow-[inset_0_-2px_var(--bad)]";
const GAP = "absolute inset-y-0 w-0.5 bg-bad";

export type FieldHandle = { focus: () => void };

export function AnswerField({ ref, label, language, value, marks = [], restIsRight = false, onChange, onEnter, onTab }: {
  ref?: Ref<FieldHandle>;
  label: string;
  language: string;
  value: string;
  marks?: FixMark[];
  restIsRight?: boolean;
  onChange: (v: string) => void;
  onEnter: () => void;
  onTab?: () => void;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  const behind = useRef<HTMLSpanElement | null>(null);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }));

  function followScroll() {
    if (behind.current && input.current) behind.current.style.transform = `translateX(${-input.current.scrollLeft}px)`;
  }

  useLayoutEffect(followScroll);

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Tab" && !e.shiftKey && onTab) {
      e.preventDefault();
      onTab();
    } else if (e.key === "Enter") {
      onEnter();
    }
  }

  return (
    <>
      <div data-field className="relative mt-2 rounded-lg bg-card">
        <div aria-hidden className={`${FIELD_TEXT} pointer-events-none absolute inset-0 border border-transparent px-3 py-2 text-sm text-transparent`}>
          <div className="overflow-hidden whitespace-pre">
            <span ref={behind} className="inline-block">
              {markPieces(value, marks).map((p, i) => p.marked
                ? <mark key={i} className={p.text ? WRONG : GAP}>{p.text}</mark>
                : <span key={i} data-right={restIsRight || undefined} className={restIsRight ? "bg-good-soft" : ""}>{p.text}</span>)}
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
          aria-label={label}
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
    </>
  );
}

export function Answer({ original, corrected, explanation, language }: {
  original: string;
  corrected?: string | null;
  explanation?: string | null;
  language: string;
}) {
  return (
    <div data-testid="answer">
      <p className="text-base" lang={language}><span className="text-bad">{original}</span> → <span className="font-semibold text-good">{corrected}</span></p>
      {explanation && <p className="mt-1">{explanation}</p>}
    </div>
  );
}
