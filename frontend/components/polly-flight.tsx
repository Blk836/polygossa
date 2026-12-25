"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Polly } from "./polly";

const EVENT = "polly-known";
const MARKING = "polly-marking";
const FLIGHT_MS = 700;
const SIZE = 24;

const WAIT_MS = 5000;

interface Box { x: number; y: number }
export interface Flight { id: number; from: Box; before: number }

const centre = (r: DOMRect): Box => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

export function expectPolly() {
  window.dispatchEvent(new Event(MARKING));
}

export function sendPollyFrom(element: Element | null) {
  const rect = element?.getBoundingClientRect();
  if (rect && rect.width > 0) window.dispatchEvent(new CustomEvent<Box>(EVENT, { detail: centre(rect) }));
}

function onScreen(r: DOMRect | undefined): r is DOMRect {
  return !!r && r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
}

function stillMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function usePollyFlights(count: number, target: () => Element | null): { flight: Flight | null; shown: number; land: () => void } {
  const [pending, setPending] = useState<Flight | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [seen, setSeen] = useState(count);
  const latest = useRef(count);
  const marked = useRef<number | null>(null);
  useEffect(() => {
    latest.current = count;
  }, [count]);
  let current = flight;
  if (count !== seen) {
    setSeen(count);
    if (pending && !flight && count > pending.before) {
      current = pending;
      setFlight(pending);
      setPending(null);
    }
  }
  useEffect(() => {
    const listen = (e: Event) => {
      const before = marked.current ?? latest.current;
      marked.current = null;
      setHeld(null);
      if (stillMotion() || !onScreen(target()?.getBoundingClientRect())) return;
      const waiting: Flight = { id: Date.now(), from: (e as CustomEvent<Box>).detail, before };
      if (latest.current > before) {
        setFlight((f) => f ?? waiting);
        return;
      }
      setPending(waiting);
      setTimeout(() => setPending((p) => (p?.id === waiting.id ? null : p)), WAIT_MS);
    };
    const mark = () => {
      const before = latest.current;
      marked.current = before;
      setHeld(before);
      setTimeout(() => setHeld((h) => (h === before ? null : h)), WAIT_MS);
    };
    window.addEventListener(EVENT, listen);
    window.addEventListener(MARKING, mark);
    return () => {
      window.removeEventListener(EVENT, listen);
      window.removeEventListener(MARKING, mark);
    };
  }, [target]);
  const land = useCallback(() => setFlight(null), []);
  return { flight: current, shown: current ? current.before : Math.min(held ?? count, count), land };
}

export function PollyFlight({ flight, target, onLand }: { flight: Flight; target: () => Element | null; onLand: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const landed = useRef(onLand);
  useEffect(() => {
    landed.current = onLand;
  }, [onLand]);
  useEffect(() => {
    const rect = target()?.getBoundingClientRect();
    if (!onScreen(rect)) {
      landed.current();
      return;
    }
    const { from } = flight;
    const to = centre(rect);
    const at = (p: Box, scale = 1) => `translate(${p.x - SIZE / 2}px, ${p.y - SIZE / 2}px) scale(${scale})`;
    const top: Box = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 60 };
    const animation = ref.current!.animate(
      [{ transform: at(from, 0.6) }, { transform: at(top, 1.1) }, { transform: at(to, 0.8) }],
      { duration: FLIGHT_MS, easing: "ease-in-out", fill: "forwards" },
    );
    const done = () => landed.current();
    animation.onfinish = done;
    animation.oncancel = done;
    return () => {
      animation.onfinish = null;
      animation.oncancel = null;
      animation.cancel();
    };
  }, [flight, target]);
  return createPortal(
    <div ref={ref} data-testid="polly-flight" aria-hidden className="pointer-events-none fixed left-0 top-0 z-50" style={{ width: SIZE, height: SIZE }}>
      <Polly size="small" className="size-full" />
    </div>,
    document.body,
  );
}
