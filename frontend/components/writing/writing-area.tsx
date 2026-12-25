"use client";

import { useRef, useState } from "react";
import { inputClass } from "@/components/ui";
import { AccentBar } from "@/components/writing/accent-bar";
import { typeInto } from "@/lib/accents";

export function WritingArea({ language, label, text, autoFocus = true, onChange }: {
  language: string;
  label: string;
  text: string;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}) {
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  return (
    <>
      <textarea
        ref={box}
        className={`${inputClass} min-h-64 font-reading text-base leading-relaxed`}
        lang={language}
        value={text}
        autoFocus={autoFocus}
        spellCheck={false}
        autoCorrect="off"
        onChange={(e) => onChange(e.target.value)}
        onPaste={(e) => {
          e.preventDefault();
          setPasteBlocked(true);
        }}
        aria-label={label}
      />
      <AccentBar language={language} onPick={(letter) => box.current && typeInto(box.current, letter, onChange)} />
      {pasteBlocked && <p className="text-sm text-muted">Pasting is turned off: write it yourself.</p>}
    </>
  );
}
