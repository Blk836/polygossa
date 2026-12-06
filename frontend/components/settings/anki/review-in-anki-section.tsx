"use client";

import { useId, useState } from "react";
import { useMe } from "@/components/me-context";
import { ErrorNote } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import type { Me } from "@/lib/types";

export function ReviewInAnkiSection() {
  const { me, setMe } = useMe();
  const heading = useId();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean | null>(null);
  const on = saving ?? me.reviewInAnki;

  async function choose(reviewInAnki: boolean) {
    setError(null);
    setSaving(reviewInAnki);
    try {
      setMe(await api<Me>("me", { method: "PATCH", body: { reviewInAnki } }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(null);
    }
  }

  return (
    <section aria-labelledby={heading} className="rounded-xl border border-line bg-card p-5">
      <h2 id={heading} className="font-semibold">Review in Anki</h2>
      <label className="mt-2 flex cursor-pointer items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5" checked={on} disabled={saving !== null} onChange={(e) => void choose(e.target.checked)} />
        <span>
          <span className="font-medium">I review my words in Anki</span>
          <span className="block text-muted">Turns off the app&apos;s own flashcards: Review, its due count and its daily goal. Anki sync keeps working.</span>
        </span>
      </label>
      <div className="mt-3"><ErrorNote message={error} /></div>
    </section>
  );
}
