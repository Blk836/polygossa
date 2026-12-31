"use client";

import { useState } from "react";
import { PassDots } from "@/components/writing/pass-dots";
import type { WritingLadder } from "@/lib/writing-types";
import { ladderText, RULE } from "@/lib/writing";

export function LadderProgress({ ladder }: { ladder: WritingLadder }) {
  const [open, setOpen] = useState(false);
  const done = ladder.skills.filter((s) => s.passed >= s.needed).length;
  return (
    <div className="border-t border-line px-5 py-3 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="font-medium">{ladderText(ladder)}</p>
        <div role="progressbar" aria-label={`Skills done at ${ladder.level}`} aria-valuemin={0}
          aria-valuemax={ladder.skills.length} aria-valuenow={done} className="order-last flex w-full gap-1 sm:order-none sm:w-auto sm:flex-1">
          {ladder.skills.map((s) => (
            <span key={s.key} className="h-2 flex-1 overflow-hidden rounded-full bg-line">
              <span className="block h-full bg-good" style={{ width: `${(100 * Math.min(s.passed, s.needed)) / s.needed}%` }} />
            </span>
          ))}
        </div>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="ml-auto py-1 text-sm font-medium text-accent hover:underline">
          {open ? "Hide skills" : "Show skills"}
        </button>
      </div>
      {open && <Skills ladder={ladder} />}
    </div>
  );
}

function Skills({ ladder }: { ladder: WritingLadder }) {
  return (
    <div className="mt-3 space-y-4 pb-2">
      <ul aria-label="Skills at this level" className="grid gap-x-8 sm:grid-cols-2">
        {ladder.skills.map((s) => (
          <li key={s.key} className={`flex items-center gap-3 border-b border-line py-2 text-sm ${s.passed >= s.needed ? "text-good" : ""}`}>
            <span className="min-w-0 flex-1">{s.name}</span><span className="sr-only"> · </span>
            <span className="text-muted tabular-nums">{s.passed} of {s.needed}</span>
            <PassDots passed={s.passed} needed={s.needed} />
          </li>
        ))}
      </ul>
      {ladder.revisit.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">To revisit</span>
          <ul aria-label="To revisit" className="flex flex-wrap gap-2">
            {ladder.revisit.map((r) => (
              <li key={`${r.level}-${r.key}`} className="rounded-full border border-warn/40 bg-warn-soft px-3 py-1">{r.name} · {r.level}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm text-muted">{RULE}</p>
    </div>
  );
}
