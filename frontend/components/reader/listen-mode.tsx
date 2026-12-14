"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Token, WordTiming } from "@/lib/types";
import type { ReaderPage } from "./reader-pages";
import type { ReaderView } from "./reader-settings";
import type { MediaHandle } from "./use-media-player";

export const NO_AUDIO = "This lesson has no audio to listen to";
export const NOT_MATCHED = "This lesson's audio isn't matched to its text yet";

export function listenState(view: ReaderView, media: { audio: WordTiming[] | null; video: WordTiming[] | null }) {
  const timings = media.video ?? media.audio;
  const blocked = timings === null ? NO_AUDIO : timings.length === 0 ? NOT_MATCHED : null;
  return { listen: view === "listen" && blocked === null, blocked };
}

export function listenFor(view: ReaderView, audio: { timings: WordTiming[] } | null, video: { timings: WordTiming[] } | null) {
  return listenState(view, { audio: audio?.timings ?? null, video: video?.timings ?? null });
}

export function masked(text: string): string {
  return text.replace(/[\p{L}\p{M}\p{N}]+/gu, (word) => "x".repeat([...word.replace(/\p{M}/gu, "")].length));
}

export const HoldContext = createContext<((held: boolean) => void) | null>(null);
export const ListeningContext = createContext(false);

export function useHiddenCaptions(player: RefObject<{ unloadModule?(module: string): void } | null>, ready: boolean, playing: boolean) {
  const listening = useContext(ListeningContext);
  useEffect(() => {
    if (listening && (ready || playing)) player.current?.unloadModule?.("captions");
  }, [listening, ready, playing, player]);
}

const TYPING ="button, a, input, textarea, select, [contenteditable]";

function useRevealKey(on: boolean, reveal: () => void) {
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.defaultPrevented || (e.target as HTMLElement | null)?.closest?.(TYPING)) return;
      e.preventDefault();
      reveal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on, reveal]);
}

export function useListen({ on, page, pages, mediaRef }: {
  on: boolean;
  page: number;
  pages: ReaderPage[] | null;
  mediaRef: RefObject<MediaHandle | null>;
}) {
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(() => new Set());
  const [heldPage, setHeldPage] = useState<number | null>(null);
  const current = useRef(page);
  useEffect(() => {
    current.current = page;
  }, [page]);

  const hides = useCallback((n: number) => on && !revealed.has(n), [on, revealed]);
  const reveal = useCallback(() => setRevealed((r) => (r.has(current.current) ? r : new Set(r).add(current.current))), []);
  const hold = useCallback((held: boolean) => setHeldPage(held ? current.current : null), []);
  const playPage = useCallback(
    (n: number) => {
      const first = pages?.[n - 1]?.flat().find((t) => t.word);
      if (on && first) mediaRef.current?.playFromToken(first.index);
    },
    [on, pages, mediaRef],
  );
  const replay = useCallback(() => mediaRef.current?.shortcut("replay"), [mediaRef]);
  useRevealKey(on && !revealed.has(page), reveal);

  return { on, hides, reveal, hold, playPage, replay, held: on && heldPage === page, counts: (n: number) => !hides(n), hiddenHere: hides(page) };
}

export type Listen = ReturnType<typeof useListen>;

export function listenStage(listen: Listen, translation: ReactNode, pauseEach: boolean) {
  if (!listen.on) return { stage: { below: translation }, pauseEach };
  const below = <ListenBar listen={listen} hidden={listen.hiddenHere}>{translation}</ListenBar>;
  return { stage: { below, hides: listen.hides, onReveal: listen.reveal }, pauseEach: null };
}

export function HiddenSentence({ page }: { page: ReaderPage }) {
  return (
    <div className="listen-blur select-none" aria-hidden="true" inert>
      {page.map((p: Token[], k) => (
        <p key={k}>{masked(p.map((t) => t.text).join(""))}</p>
      ))}
    </div>
  );
}

const button = "rounded-full border px-4 py-1.5 text-sm transition-colors";

export function ListenBar({ listen, hidden, children }: { listen: Listen; hidden: boolean; children: ReactNode }) {
  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-2">
      {hidden && <p className="min-h-5 text-sm font-medium text-muted">{listen.held ? "Did you catch it?" : ""}</p>}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={listen.replay} title="Replay (R)" className={`${button} border-line bg-card text-ink hover:border-accent/40`}>
          Replay
        </button>
        {hidden && (
          <button type="button" onClick={listen.reveal} title="Reveal (Enter)" className={`${button} border-accent bg-accent font-medium text-accent-ink hover:opacity-90`}>
            Reveal
          </button>
        )}
      </div>
      {!hidden && children}
    </div>
  );
}
