import type { CefrLevel, LanguageCode, RubricScore } from "./types";

export interface WritingCorrection {
  original: string;
  corrected?: string | null;
  explanation?: string | null;
  kind?: string | null;
  missed?: boolean;
}

export interface WritingTip {
  original: string;
  better: string;
  explanation: string;
  part?: string;
}

export interface WritingGrade {
  score: number;
  level: CefrLevel | null;
  levelReason?: string | null;
  rubric: RubricScore[];
  corrections: WritingCorrection[];
  correctedText?: string | null;
  summary: string;
  tips?: WritingTip[] | null;
}

export interface FixMark {
  start: number;
  end: number;
}

export interface WritingFix {
  fixed: boolean;
  attempts: number;
  rewrite?: string;
  checked?: string;
  marks?: FixMark[];
  accents?: boolean;
  own?: boolean;
  retry?: "right" | "missed" | "skipped";
}

export interface WritingSuggestion {
  quote?: string;
  advice: string;
}

export interface WritingRevision {
  content: string;
  wordCount: number;
  at: string;
  grade?: WritingGrade;
  error?: string;
}

export interface WritingImprove {
  required?: string[];
  suggestions: Record<string, WritingSuggestion[]>;
  draft?: string;
  revision?: WritingRevision;
  passReasons?: string[];
  start?: string;
}

export interface WritingPiece {
  id: number;
  kind: "free" | "topic" | "test";
  language: LanguageCode;
  level?: CefrLevel;
  prompt?: string;
  topic?: string;
  skill?: string;
  review?: boolean;
  minWords: number;
  unit: "words" | "characters";
  startedAt: string;
  status: "draft" | "expired" | "ungraded" | "correcting" | "strengthening" | "finished";
  content?: string;
  wordCount?: number;
  submittedAt?: string;
  grade?: WritingGrade;
  points?: number;
  outOf?: number;
  passed?: boolean;
  passReasons?: string[];
  gradeError?: string;
  gradeModel?: string;
  gradePromptVersion?: string;
  fixes?: WritingFix[];
  correctionsLeft?: number;
  checkError?: string;
  improve?: WritingImprove;
  revisedPoints?: number;
  retry?: number[];
}

export interface WritingSkillProgress {
  key: string;
  name: string;
  passed: number;
  needed: number;
}

export interface WritingLadder {
  level: CefrLevel;
  top: boolean;
  skills: WritingSkillProgress[];
  revisit: { level: CefrLevel; key: string; name: string }[];
  next?: { level: CefrLevel; name: string; about: string; review: boolean };
}

export interface WritingCard extends Pick<WritingPiece,
  "id" | "kind" | "language" | "level" | "topic" | "skill" | "review" | "startedAt" | "status" | "points" | "outOf" | "passed"> {
  begins?: string;
  latestPoints?: number;
  revised?: boolean;
  readsLike?: CefrLevel | null;
}

export interface WritingHistory {
  skills: { level: CefrLevel; name: string }[];
  pieces: WritingCard[];
}

export interface WritingTopicView {
  id: string;
  situation: string;
  status: "not_tried" | "tried" | "passed";
  points?: number;
  outOf?: number;
  pieceId?: number;
  review?: boolean;
}

export interface WritingTopicMap {
  level: CefrLevel;
  levels: {
    level: CefrLevel;
    status: "done" | "current" | "locked";
    skills: (WritingSkillProgress & { topics: WritingTopicView[] })[];
  }[];
}
