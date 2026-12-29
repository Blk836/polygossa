import type { WritingGrade } from "@/lib/writing-types";

export function LevelNote({ grade }: { grade: Pick<WritingGrade, "level" | "levelReason"> }) {
  return (
    <>
      {grade.level && <p className="text-sm text-muted">Reads at roughly {grade.level}</p>}
      {grade.levelReason && <p className="text-sm text-muted">{grade.levelReason}</p>}
    </>
  );
}
