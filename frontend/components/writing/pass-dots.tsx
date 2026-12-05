export function PassDots({ passed, needed, className = "" }: { passed: number; needed: number; className?: string }) {
  return (
    <span data-testid="pass-dots" aria-hidden className={`inline-flex gap-1 align-middle ${className}`}>
      {Array.from({ length: needed }, (_, i) => (
        <span key={i} className={`size-2 rounded-full ${i < passed ? "bg-good" : "border border-muted/60"}`} />
      ))}
    </span>
  );
}
