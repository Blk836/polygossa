"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { api, beacon } from "@/lib/api";

const HEARTBEAT_MS = 15_000;
const IDLE_MS = 2 * 60_000;

export function useWritingTime(pieceId: number, step: string, onTime: (writingSeconds: number) => void) {
  const sittingId = useRef<number | null>(null);
  const lastBeat = useRef(0);
  const lastActivity = useRef(0);
  const flush = useEffectEvent((useBeacon: boolean) => {
    const id = sittingId.current;
    const now = Date.now();
    const idle = now - lastActivity.current > IDLE_MS;
    const seconds = idle ? 0 : Math.max(Math.round((now - lastBeat.current) / 1000), 0);
    lastBeat.current = now;
    if (!id || seconds <= 0) return;
    const path = `writing/sittings/${id}/heartbeat`;
    if (useBeacon) beacon(path, { seconds });
    else void api<{ writingSeconds: number }>(path, { body: { seconds } }).then((r) => onTime(r.writingSeconds), () => {});
  });

  useEffect(() => {
    let cancelled = false;
    lastBeat.current = Date.now();
    lastActivity.current = Date.now();
    api<{ id: number }>(`writing/tests/${pieceId}/sittings`, { method: "POST" })
      .then((s) => {
        if (!cancelled) sittingId.current = s.id;
      })
      .catch(() => {});

    const markActive = () => (lastActivity.current = Date.now());
    const events = ["keydown", "input", "pointerdown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, markActive, { passive: true }));

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") flush(false);
      else lastBeat.current = Date.now();
    }, HEARTBEAT_MS);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush(true);
      else lastBeat.current = Date.now();
    };
    const onPageHide = () => flush(true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      cancelled = true;
      flush(true);
      sittingId.current = null;
      window.clearInterval(interval);
      events.forEach((e) => window.removeEventListener(e, markActive));
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [pieceId]);

  useEffect(() => {
    if (document.visibilityState === "visible") flush(false);
  }, [step]);
}
