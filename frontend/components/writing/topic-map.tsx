"use client";

import Link from "next/link";
import { useState } from "react";
import { Bone, PageLoading, SkeletonHeader } from "@/components/skeletons/parts";
import { PassDots } from "@/components/writing/pass-dots";
import type { WritingTopicMap, WritingTopicView } from "@/lib/writing-types";

type LevelMap = WritingTopicMap["levels"][number];

function levelStatus(l: LevelMap): string {
  if (l.status === "done") return "Done";
  if (l.status === "locked") return "Not reached yet";
  const done = l.skills.filter((s) => s.passed >= s.needed).length;
  return `Current · ${done} of ${l.skills.length} skills`;
}

export function TopicMap({ map }: { map: WritingTopicMap }) {
  const [open, setOpen] = useState(map.level);
  const shown = map.levels.find((l) => l.level === open) ?? map.levels[0];
  return (
    <div>
      <div role="tablist" aria-label="Levels" className="flex flex-wrap gap-2">
        {map.levels.map((l) => (
          <button key={l.level} type="button" role="tab" aria-selected={l.level === open} aria-controls="level-panel"
            onClick={() => setOpen(l.level)}
            className={`rounded-xl border px-4 py-2 text-left ${l.level === open ? "border-accent bg-accent-soft" : "border-line bg-card hover:bg-paper"}`}>
            <span className="block font-display text-lg font-semibold">{l.level}</span>
            <span className="block text-xs text-muted">{levelStatus(l)}</span>
          </button>
        ))}
      </div>
      <div id="level-panel" role="tabpanel" aria-label={shown.level} className="mt-6 space-y-6">
        {shown.skills.map((s) => {
          const passed = Math.min(s.passed, s.needed);
          const id = `skill-${shown.level}-${s.key}`;
          return (
            <section key={s.key} aria-labelledby={id} className="rounded-xl border border-line bg-card p-5">
              <h3 id={id} className={`flex items-center gap-3 font-display text-lg font-semibold ${s.passed >= s.needed ? "text-good" : ""}`}>
                <span>{s.name}<span className="sr-only"> · {passed} of {s.needed}</span></span>
                <PassDots passed={passed} needed={s.needed} />
              </h3>
              <ul className="mt-3 divide-y divide-line">
                {s.topics.map((t) => <Topic key={t.id} topic={t} />)}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Topic({ topic }: { topic: WritingTopicView }) {
  const result = topic.status === "not_tried" ? "Not tried"
    : topic.points === undefined ? "Not graded yet"
      : `${topic.status === "passed" ? "✓ " : ""}${topic.points}/${topic.outOf}`;
  const body = (
    <>
      <span className="min-w-0 flex-1 text-sm">{topic.situation}</span>
      <span className="flex shrink-0 items-center gap-2 text-xs">
        {topic.review && <span className="rounded bg-paper px-1.5 py-0.5 text-muted">Review</span>}
        <span className={`tabular-nums ${topic.status === "passed" ? "font-medium text-good" : "text-muted"}`}>{result}</span>
      </span>
    </>
  );
  return (
    <li>
      {topic.pieceId ? (
        <Link href={`/writing?piece=${topic.pieceId}`} className="flex items-center gap-4 py-2 hover:bg-paper">{body}</Link>
      ) : (
        <div className="flex items-center gap-4 py-2">{body}</div>
      )}
    </li>
  );
}

export function TopicMapSkeleton() {
  return (
    <PageLoading label="All topics" className="mx-auto max-w-3xl">
      <SkeletonHeader title="All topics" />
      <div data-skeleton="tabs" className="flex flex-wrap gap-2">
        {[0, 1, 2, 3, 4].map((i) => <Bone key={i} className="h-14 w-36 rounded-xl" />)}
      </div>
      <div data-skeleton="skills" className="mt-6 space-y-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-xl border border-line bg-card p-5">
            <Bone className="h-6 w-64" />
            <div className="mt-3 space-y-3">{[0, 1, 2, 3].map((j) => <Bone key={j} className="h-4 w-full" />)}</div>
          </div>
        ))}
      </div>
    </PageLoading>
  );
}
