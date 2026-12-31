"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Bone, PageLoading, SkeletonHeader } from "@/components/skeletons/parts";
import { PassDots } from "@/components/writing/pass-dots";
import { api, errorMessage } from "@/lib/api";
import { unfinishedTopic } from "@/lib/writing";
import type { WritingPiece, WritingTopicMap, WritingTopicView } from "@/lib/writing-types";

type LevelMap = WritingTopicMap["levels"][number];

function levelStatus(l: LevelMap): string {
  if (l.status === "done") return "Done";
  if (l.status === "locked") return "Not reached yet";
  const done = l.skills.filter((s) => s.passed >= s.needed).length;
  return `Current · ${done} of ${l.skills.length} skills`;
}

export function TopicMap({ map, language }: { map: WritingTopicMap; language: string }) {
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
                {s.topics.map((t) => <Topic key={t.id} topic={t} language={language} canStart={shown.status !== "locked"} />)}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

type Blocked = { message: string; open?: number };

async function blockingPiece(language: string): Promise<number | undefined> {
  const pieces = await api<WritingPiece[]>(`writing/tests?language=${language}`).catch((): WritingPiece[] => []);
  return pieces.find((p) => unfinishedTopic(p) || (p.kind === "topic" && p.status === "draft"))?.id;
}

function resultLabel(topic: WritingTopicView): string {
  if (topic.status === "not_tried") return "Not tried";
  if (topic.points === undefined) return "Not graded yet";
  return `${topic.status === "passed" ? "✓ " : ""}${topic.points}/${topic.outOf}`;
}

function Topic({ topic, language, canStart }: { topic: WritingTopicView; language: string; canStart: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const startable = canStart && topic.status === "not_tried";

  async function write() {
    setBusy(true);
    setBlocked(null);
    try {
      const piece = await api<WritingPiece>("writing/tests", { body: { language, kind: "topic", promptId: topic.id } });
      router.push(`/writing?piece=${piece.id}`);
    } catch (e) {
      setBlocked({ message: errorMessage(e), open: await blockingPiece(language) });
      setBusy(false);
    }
  }

  const body = (
    <>
      <span className="min-w-0 flex-1 text-sm">{topic.situation}</span>
      <span className="flex shrink-0 items-center gap-2 text-xs">
        {topic.review && <span className="rounded bg-paper px-1.5 py-0.5 text-muted">Review</span>}
        <span className={`tabular-nums ${topic.status === "passed" ? "font-medium text-good" : "text-muted"}`}>{resultLabel(topic)}</span>
        {startable && <span className="font-medium text-accent">{busy ? "Opening…" : "Write"}</span>}
      </span>
    </>
  );
  return (
    <li>
      <TopicRow pieceId={topic.pieceId} startable={startable} busy={busy} onWrite={() => void write()}>{body}</TopicRow>
      {blocked && <BlockedNote blocked={blocked} />}
    </li>
  );
}

function TopicRow({ pieceId, startable, busy, onWrite, children }: {
  pieceId?: number;
  startable: boolean;
  busy: boolean;
  onWrite: () => void;
  children: ReactNode;
}) {
  if (pieceId) return <Link href={`/writing?piece=${pieceId}`} className="flex items-center gap-4 py-2 hover:bg-paper">{children}</Link>;
  if (!startable) return <div className="flex items-center gap-4 py-2">{children}</div>;
  return (
    <button type="button" onClick={onWrite} disabled={busy}
      className="flex w-full items-center gap-4 py-2 text-left hover:bg-paper disabled:opacity-60">{children}</button>
  );
}

function BlockedNote({ blocked }: { blocked: Blocked }) {
  return (
    <p role="alert" className="mb-2 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
      {blocked.message}
      {blocked.open && <> · <Link href={`/writing?piece=${blocked.open}`} className="font-medium underline">Open it</Link></>}
    </p>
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
