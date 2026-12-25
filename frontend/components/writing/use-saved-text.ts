import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

const SAVE_AFTER_MS = 800;

export function useSavedText(path: string, initial: string) {
  const [text, setText] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unsaved = useRef<string | null>(null);

  const discard = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    unsaved.current = null;
  }, []);

  const save = useCallback(() => {
    const content = unsaved.current;
    discard();
    if (content !== null) void api(path, { method: "PUT", body: { content } }).catch(() => {});
  }, [path, discard]);

  useEffect(() => save, [save]);

  function change(value: string) {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    unsaved.current = value;
    timer.current = setTimeout(save, SAVE_AFTER_MS);
  }

  return { text, change, save, discard };
}
