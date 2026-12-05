"use client";

import { useEffect, useRef, useState } from "react";
import { useHoldPage } from "@/components/page-restart";
import { Button, FailureNote, inputClass } from "@/components/ui";
import { AccentBar } from "@/components/writing/accent-bar";
import { GradingOutline, Situation } from "@/components/writing/grade-view";
import { ApiError, api } from "@/lib/api";
import { languageInfo } from "@/lib/languages";
import type { WritingPiece } from "@/lib/writing-types";
import { typeInto } from "@/lib/accents";
import { countWriting } from "@/lib/writing";

const SAVE_AFTER_MS = 800;

export function WritingEditor({ piece, onDone, onBack }: {
  piece: WritingPiece;
  onDone: (t: WritingPiece) => void;
  onBack: () => void;
}) {
  const [text, setText] = useState(piece.content ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unsaved = useRef<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useHoldPage();
  const count = countWriting(text, piece.language);
  const id = piece.id;

  useEffect(() => () => saveNow(id, saveTimer, unsaved), [id]);

  function change(value: string) {
    setText(value);
    unsaved.current = value;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveNow(id, saveTimer, unsaved), SAVE_AFTER_MS);
  }

  async function submit() {
    if (busy) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    unsaved.current = null;
    setBusy(true);
    setError(null);
    try {
      onDone(await api<WritingPiece>(`writing/tests/${piece.id}/submit`, { body: { content: text } }));
    } catch (e) {
      setError(e instanceof ApiError ? e : String(e));
      setBusy(false);
    }
  }

  if (busy) return <GradingOutline piece={piece} />;

  const enough = count >= piece.minWords;
  const language = languageInfo(piece.language)?.name;
  return (
    <div className="space-y-4">
      <Situation piece={piece} />
      <p className="text-sm text-muted">
        {piece.kind === "topic" ? `Write in ${language}, at least ${piece.minWords} ${piece.unit}.` : `Write about anything you like in ${language}.`}
        {" "}There&apos;s no time limit, and your draft is saved as you type.
      </p>
      <textarea
        ref={box}
        className={`${inputClass} min-h-64 font-reading text-base leading-relaxed`}
        lang={piece.language}
        value={text}
        autoFocus
        spellCheck={false}
        autoCorrect="off"
        onChange={(e) => change(e.target.value)}
        onPaste={(e) => {
          e.preventDefault();
          setPasteBlocked(true);
        }}
        aria-label="Your writing"
      />
      <AccentBar language={piece.language} onPick={(letter) => box.current && typeInto(box.current, letter, change)} />
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void submit()} disabled={!enough}>Submit</Button>
        <Button variant="secondary" onClick={() => { saveNow(id, saveTimer, unsaved); onBack(); }}>Back</Button>
        <span className={`text-sm tabular-nums ${enough ? "text-good" : "text-muted"}`}>
          {piece.kind === "topic" ? `${count} / ${piece.minWords} ${piece.unit}` : `${count} ${piece.unit}`}
        </span>
        {pasteBlocked && <span className="text-sm text-muted">Pasting is turned off: write it yourself.</span>}
      </div>
      <FailureNote error={error} />
    </div>
  );
}

type Ref<T> = { current: T };

function saveNow(id: number, timer: Ref<ReturnType<typeof setTimeout> | null>, unsaved: Ref<string | null>) {
  if (timer.current) clearTimeout(timer.current);
  timer.current = null;
  const content = unsaved.current;
  unsaved.current = null;
  if (content !== null) void api(`writing/tests/${id}/draft`, { method: "PUT", body: { content } }).catch(() => {});
}
