"use client";

import { useCallback, useEffect } from "react";
import type { ReadingProgress, WordTiming } from "@/lib/types";
import type { Spoken } from "./media-nav";
import { pageOfToken } from "./reader-pages";
import type { useReaderPages } from "./use-reader-pages";
import type { PopupTarget } from "./word-popup";

export interface ResumeSpot {
  token: number | null;
  ms: number | null;
  media: boolean;
}

type Media = { timings: WordTiming[] } | null | undefined;

const END_SLACK_MS = 1000;

const lastWordEnd = (timings: WordTiming[]) => timings.reduce((last, t) => Math.max(last, t.e), 0);

export function resumeSpot(progress: ReadingProgress | undefined, audio: Media, video: Media): ResumeSpot {
  const playing = audio ?? video;
  const media = !!playing;
  if (!progress) return { token: null, ms: null, media };
  const ms = progress.mediaMs ?? null;
  const end = lastWordEnd(playing?.timings ?? []);
  if (ms !== null && end > 0 && ms >= end - END_SLACK_MS) return { token: 0, ms: 0, media };
  return { token: progress.position, ms, media };
}

interface Options {
  paging: ReturnType<typeof useReaderPages>;
  resume: ResumeSpot;
  target: PopupTarget | null;
  spoken: Spoken;
}

export function useResumeSpot({ paging, resume, target, spoken }: Options) {
  const { page, pages, saveSpot, fromSaved, resumeTo } = paging;
  const onResumePage = fromSaved && resume.token !== null && page === resumeTo && page === pageOfToken(pages, resume.token);
  const cueAt = onResumePage ? resume.ms : null;
  const onSpot = useCallback((token: number, ms: number) => saveSpot(token, ms), [saveSpot]);
  const lookedUp = resume.media ? null : (target?.startToken ?? null);
  useEffect(() => {
    if (lookedUp !== null) saveSpot(lookedUp);
  }, [lookedUp, saveSpot]);
  const active = spoken.token ?? (cueAt !== null ? resume.token : null);
  return { cueAt, onSpot, active };
}
