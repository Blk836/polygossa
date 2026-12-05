"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import type { WritingPiece } from "@/lib/writing-types";

type Sentence = { text: string; url: string };

const RATES = [1, 0.75];

export function Listen({ piece, text }: { piece: WritingPiece; text: string }) {
  const [sentences, setSentences] = useState<Sentence[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [current, setCurrent] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [rate, setRate] = useState(1);
  const [step, setStep] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let cancelled = false;
    api<{ sentences: Sentence[] }>(`writing/tests/${piece.id}/audio`)
      .then((a) => !cancelled && setSentences(a.sentences))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [piece.id, round]);

  function play(i: number) {
    const a = audio.current;
    if (!a || !sentences?.[i]) return;
    a.src = sentences[i].url;
    a.defaultPlaybackRate = rate;
    a.playbackRate = rate;
    setCurrent(i);
    setWaiting(false);
    setPlaying(true);
    void a.play().catch(() => setPlaying(false));
  }

  function ended() {
    const next = (current ?? 0) + 1;
    if (!sentences || next >= sentences.length) {
      setPlaying(false);
      setWaiting(false);
      setCurrent(null);
    } else if (step) {
      setPlaying(false);
      setWaiting(true);
    } else {
      play(next);
    }
  }

  function toggle() {
    const a = audio.current;
    if (!a) return;
    if (playing) {
      a.pause();
      setPlaying(false);
    } else if (current !== null && !waiting) {
      setPlaying(true);
      void a.play().catch(() => setPlaying(false));
    } else {
      play(waiting && current !== null ? current + 1 : 0);
    }
  }

  function changeRate(r: number) {
    setRate(r);
    if (audio.current) {
      audio.current.defaultPlaybackRate = r;
      audio.current.playbackRate = r;
    }
  }

  const nextSentence = () => current !== null && play(current + 1);
  const onSpace = useRef(nextSentence);
  useEffect(() => {
    onSpace.current = nextSentence;
  });
  useEffect(() => {
    if (!waiting) return;
    const press = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (e.key === " " && !typing) {
        e.preventDefault();
        onSpace.current();
      }
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [waiting]);

  return (
    <section aria-label="Listen" className="rounded-xl border border-line bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Corrected</h2>
      <p className="mt-2 font-reading whitespace-pre-wrap" lang={piece.language}>
        {sentences ? sentences.map((s, i) => (
          <span key={i} aria-current={current === i ? "true" : undefined}
            className={`rounded px-0.5 ${current === i ? "bg-accent-soft" : ""}`}>{s.text}{" "}</span>
        )) : text}
      </p>
      <audio ref={audio} onEnded={ended} preload="none" />
      {error ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <span className="text-muted">{error}</span>
          <Button variant="secondary" onClick={() => { setError(null); setRound((r) => r + 1); }}>Try again</Button>
        </div>
      ) : !sentences ? (
        <p className="mt-3 text-sm text-muted">Preparing audio…</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <Button onClick={toggle}>{playing ? "Pause" : "Play"}</Button>
          {waiting && <Button variant="secondary" onClick={nextSentence}>Next</Button>}
          <div className="flex gap-1" role="group" aria-label="Speed">
            {RATES.map((r) => (
              <button key={r} type="button" aria-pressed={rate === r} onClick={() => changeRate(r)}
                className={`rounded-md border border-line px-2 py-1 ${rate === r ? "bg-accent-soft font-medium" : "bg-card"}`}>
                {r}×
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={step} onChange={(e) => setStep(e.target.checked)} />
            Sentence by sentence
          </label>
        </div>
      )}
    </section>
  );
}
