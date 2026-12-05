"use client";

import { useEffect, useState } from "react";
import { accentsFor, capital } from "@/lib/accents";

export function AccentBar({ language, onPick }: { language: string; onPick: (letter: string) => void }) {
  const [held, setHeld] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const track = (e: KeyboardEvent) => setHeld(e.shiftKey);
    const release = () => setHeld(false);
    window.addEventListener("keydown", track);
    window.addEventListener("keyup", track);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", track);
      window.removeEventListener("keyup", track);
      window.removeEventListener("blur", release);
    };
  }, []);

  const letters = accentsFor(language);
  if (letters.length === 0) return null;
  const upper = held !== locked;
  const keyClass = "min-w-8 rounded-md border border-line bg-card px-2 py-1 font-reading text-base hover:bg-paper";
  return (
    <div role="group" aria-label="Accented letters" className="flex flex-wrap items-center gap-1">
      <button type="button" aria-label="Capitals" aria-pressed={locked} title="Capitals (or hold Shift)"
        onMouseDown={(e) => e.preventDefault()} onClick={() => setLocked((l) => !l)}
        className={`${keyClass} ${locked ? "bg-accent-soft ring-1 ring-accent" : ""}`}>⇧</button>
      {letters.map((letter) => {
        const shown = upper ? capital(letter) : letter;
        return (
          <button key={letter} type="button" lang={language} className={keyClass}
            onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(shown)}>
            {shown}
          </button>
        );
      })}
    </div>
  );
}
