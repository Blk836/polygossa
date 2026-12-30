"use client";

import { Fragment, type ReactNode } from "react";
import type { WritingCorrection, WritingFix } from "@/lib/writing-types";
import { fixedWords, highlightParts, mistakeSummary } from "@/lib/writing";

const RED = "rounded bg-bad-soft text-ink";
const GREEN = "rounded bg-good-soft text-ink";
const LINE = "px-0.5 underline decoration-2 underline-offset-4";

export function MarkedEssay({ content, language, corrections, fixes, openIndex, onOpen, box, boxHeight = 0, fixesOpen = false }: {
  content: string;
  language: string;
  corrections: WritingCorrection[];
  fixes: WritingFix[];
  openIndex: number | null;
  onOpen: (index: number) => void;
  box?: ReactNode;
  boxHeight?: number;
  fixesOpen?: boolean;
}) {
  const originals = corrections.map((c) => c.original);
  const parts = highlightParts(content, originals);
  const placed = new Set(parts.flatMap((p) => (p.mistake === undefined ? [] : [p.mistake])));
  const unplaced = originals.flatMap((_, i) => (placed.has(i) || (fixes[i]?.fixed && !fixesOpen) ? [] : [i]));

  function marked(m: number, text: string) {
    const fixed = !!fixes[m]?.fixed;
    const shown = fixed ? fixedWords(corrections[m], fixes[m]) ?? text : text;
    if (fixed && !fixesOpen) return <mark className={`${GREEN} px-0.5`}>{shown}</mark>;
    return (
      <mark className={fixed ? GREEN : RED}>
        <button type="button" title={fixed ? undefined : mistakeSummary(corrections[m])} aria-expanded={openIndex === m}
          className={`${LINE} ${fixed ? "decoration-good" : "decoration-bad"}`} onClick={() => onOpen(m)}>
          {shown}
        </button>
      </mark>
    );
  }

  return (
    <>
      <div className="font-reading leading-loose whitespace-pre-wrap" lang={language}>
        {parts.map((p, i) => p.mistake === undefined ? <span key={i}>{p.text}</span> : (
          <Fragment key={i}>
            {marked(p.mistake, p.text)}
            {box && openIndex === p.mistake && (
              <span className="inline-block w-0 pt-[1lh] align-top" style={{ height: `calc(1lh + ${boxHeight + 8}px)` }}>{box}</span>
            )}
          </Fragment>
        ))}
      </div>
      {unplaced.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {unplaced.map((i) => (
            <li key={i}>
              <button type="button" className={`${fixes[i]?.fixed ? GREEN : RED} px-2 py-0.5`} aria-expanded={openIndex === i} onClick={() => onOpen(i)}>
                {fixes[i]?.fixed ? "Also fixed" : "Also fix"}: “{fixes[i]?.fixed ? fixedWords(corrections[i], fixes[i]) : originals[i]}”
              </button>
            </li>
          ))}
        </ul>
      )}
      {box && openIndex !== null && !placed.has(openIndex) && <div className="mt-2" style={{ height: boxHeight }}>{box}</div>}
    </>
  );
}
