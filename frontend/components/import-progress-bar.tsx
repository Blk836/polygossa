"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { advance, stepLabel, waitingToStart, type ImportProgress } from "@/lib/import-progress";

const TICK_MS = 500;
const POLL_MS = 1000;
const SLOW_MS = 1000;

export function newImportId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function Bar({ label, percent }: { label: string; percent?: number }) {
  return (
    <div className="space-y-2">
      <p role="status" className="text-sm text-muted">{label}</p>
      <div role="progressbar" aria-label="Import progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
        aria-valuetext={label} className="h-2 overflow-hidden rounded-full bg-line">
        {percent === undefined
          ? <div className="import-slide h-full w-1/3 rounded-full bg-rubric" />
          : <div className="h-full rounded-full bg-rubric transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${percent}%` }} />}
      </div>
    </div>
  );
}

function VideoImportBar({ importId }: { importId: string }) {
  const [state, setState] = useState(waitingToStart);
  useEffect(() => {
    let cancelled = false;
    let latest: ImportProgress | null = null;
    let polling = false;
    const poll = () => {
      if (polling) return;
      polling = true;
      api<ImportProgress>(`texts/import-progress/${importId}`)
        .then((progress) => { latest = progress; }, () => { latest = null; })
        .finally(() => { polling = false; });
    };
    poll();
    const polls = setInterval(poll, POLL_MS);
    const ticks = setInterval(() => {
      if (!cancelled) setState((s) => advance(s, latest, TICK_MS / 1000));
    }, TICK_MS);
    return () => {
      cancelled = true;
      clearInterval(polls);
      clearInterval(ticks);
    };
  }, [importId]);
  return <Bar label={stepLabel(state.step)} percent={Math.floor(state.percent)} />;
}

function PlainImportBar() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);
  return slow ? <Bar label="Importing" /> : null;
}

export function ImportBar({ importId, video }: { importId: string | null; video: boolean }) {
  if (!importId) return null;
  return video ? <VideoImportBar key={importId} importId={importId} /> : <PlainImportBar key={importId} />;
}
