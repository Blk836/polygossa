import type { ReactNode } from "react";
import type { RubricScore } from "@/lib/types";
import { criterionName } from "@/lib/writing";

export type PartAction = (r: RubricScore) => ReactNode;

export function PartCards({ rubric, partAction }: { rubric: RubricScore[]; partAction?: PartAction }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {rubric.map((r) => (
        <div key={r.criterion} className="rounded-xl border border-line bg-card p-4">
          <div className="flex items-baseline justify-between">
            <p className="font-medium">{criterionName(r.criterion)}</p>
            <p className="text-sm tabular-nums text-muted">{r.score} / 5</p>
          </div>
          <div className="mt-2 flex gap-1" aria-hidden>
            {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= r.score ? "bg-accent" : "bg-line"}`} />)}
          </div>
          {r.comment && <p className="mt-2 text-sm text-muted">{r.comment}</p>}
          {partAction?.(r)}
        </div>
      ))}
    </div>
  );
}
