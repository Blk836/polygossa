import { BRAND, markLetters } from "@/lib/brand";

export function LetterTiles({ className = "" }: { className?: string }) {
  return (
    <span data-testid="letter-tiles" aria-hidden="true" className={`inline-grid grid-cols-2 gap-[0.06em] ${className}`}>
      {markLetters(BRAND).map((letter, i) => (
        <span
          key={i}
          data-letter={letter}
          className={`flex items-center justify-center rounded-[0.15em] border border-mark-line font-display text-[0.45em] font-semibold leading-none before:content-[attr(data-letter)] ${
            i === 0 ? "bg-honey text-mark-on-honey" : "bg-card text-mark-line"
          }`}
        />
      ))}
    </span>
  );
}
