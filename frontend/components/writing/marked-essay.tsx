"use client";

import type { WritingCorrection, WritingFix } from "@/lib/writing-types";
import { highlightParts, mistakeSummary } from "@/lib/writing";

export function MarkedEssay({ content, language, corrections, fixes, openIndex, onOpen, markRef }: {
  content: string;
  language: string;
  corrections: WritingCorrection[];
  fixes: WritingFix[];
  openIndex: number | null;
  onOpen: (index: number) => void;
  markRef: (index: number, el: HTMLElement | null) => void;
}) {
  const originals = corrections.map((c) => c.original);
  const parts = highlightParts(content, originals);
  const placed = new Set(parts.flatMap((p) => (p.mistake === undefined ? [] : [p.mistake])));
  const unplaced = originals.flatMap((_, i) => (placed.has(i) || fixes[i]?.fixed ? [] : [i]));
  return (
    <>
      <p className="font-reading whitespace-pre-wrap leading-loose" lang={language}>
        {parts.map((p, i) => {
          const m = p.mistake;
          if (m === undefined) return <span key={i}>{p.text}</span>;
          if (fixes[m]?.fixed) {
            return <mark key={i} className="rounded px-0.5 bg-good-soft">{corrections[m].corrected ?? fixes[m].rewrite}</mark>;
          }
          return (
            <mark key={i} className="rounded bg-bad-soft" ref={(el) => markRef(m, el)}>
              <button type="button" title={mistakeSummary(corrections[m])} aria-expanded={openIndex === m}
                className="px-0.5 underline decoration-bad decoration-2 underline-offset-4" onClick={() => onOpen(m)}>
                {p.text}
              </button>
            </mark>
          );
        })}
      </p>
      {unplaced.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {unplaced.map((i) => (
            <li key={i} ref={(el) => markRef(i, el)}>
              <button type="button" className="rounded bg-bad-soft px-2 py-0.5" onClick={() => onOpen(i)}>
                Also fix: “{originals[i]}”
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
