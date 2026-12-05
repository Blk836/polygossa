"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMe } from "@/components/me-context";
import { ErrorNote, PageHeader, UpgradeNote } from "@/components/ui";
import { TopicMap, TopicMapSkeleton } from "@/components/writing/topic-map";
import { api, errorMessage } from "@/lib/api";
import type { WritingTopicMap } from "@/lib/writing-types";

export default function TopicsPage() {
  const { me, isPro } = useMe();
  if (!isPro || !me.targetLanguage) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="All topics" />
        <UpgradeNote message="Writing practice with AI corrections is part of Pro." />
      </div>
    );
  }
  return <Topics key={me.targetLanguage} language={me.targetLanguage} />;
}

function Topics({ language }: { language: string }) {
  const [map, setMap] = useState<WritingTopicMap | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<WritingTopicMap>(`writing/topics?language=${language}`)
      .then((m) => !cancelled && setMap(m))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [language]);

  if (!map && !error) return <TopicMapSkeleton />;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="All topics" subtitle="Every writing skill and topic by level, and how you did. Today's topic still comes from your level." />
      <Link href="/writing" className="mb-4 inline-block text-sm text-muted hover:text-ink">← Writing</Link>
      <ErrorNote message={error} />
      {map && <TopicMap map={map} />}
    </div>
  );
}
