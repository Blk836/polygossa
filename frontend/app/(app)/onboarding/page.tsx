"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { InterestPicker } from "@/components/interest-picker";
import { useMe } from "@/components/me-context";
import { Button, ErrorNote, LevelBadge, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { LEARNING_LANGUAGE } from "@/lib/languages";
import { HOME } from "@/lib/nav";
import type { Me, TextSummary } from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const { setMe } = useMe();
  const [texts, setTexts] = useState<TextSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<Me>("me", {
        method: "PATCH",
        body: { targetLanguage: LEARNING_LANGUAGE, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      }),
      api<{ items: TextSummary[] }>(`library?language=${LEARNING_LANGUAGE}&size=6`),
    ])
      .then(([me, page]) => {
        if (cancelled) return;
        setMe(me);
        setTexts(page.items);
      })
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [setMe]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold">Pick something to read</h1>

      <InterestPicker />

      <div className="mt-8">
        <ErrorNote message={error} />
        {!texts && !error && <Spinner />}
        {texts && (
          <div className="space-y-3">
            {texts.map((t) => (
              <button
                key={t.id}
                onClick={() => router.push(`/read/${t.id}`)}
                className="flex w-full items-center gap-3 rounded-xl border border-line bg-card p-4 text-left hover:border-accent"
              >
                <LevelBadge level={t.cefrLevel} />
                <span className="font-reading text-lg font-semibold">{t.title}</span>
                <span className="ml-auto text-sm text-muted">{t.wordCount} words →</span>
              </button>
            ))}
            {texts.length === 0 && <p className="text-sm text-muted">No starter texts yet.</p>}
            <div className="flex flex-wrap items-center gap-3 pt-4 text-sm">
              <span className="text-muted">Or bring your own:</span>
              <Link href="/import" className="text-accent underline">Paste text or import a URL</Link>
              <Button variant="ghost" onClick={() => router.push(HOME)}>Skip for now</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
