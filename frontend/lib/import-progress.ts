export type ImportStep = "READING" | "UPDATING_DOWNLOADER" | "DOWNLOADING" | "TRANSCRIBING" | "PREPARING";

export interface ImportProgress {
  step: ImportStep | null;
  videoSeconds: number | null;
}

export interface BarState {
  step: ImportStep;
  elapsed: number;
  percent: number;
}

interface StepInfo {
  label: string;
  from: number;
  to: number;
  expectedSeconds: (videoSeconds: number) => number;
}

const TYPICAL_VIDEO_SECONDS = 600;

const STEPS: Record<ImportStep, StepInfo> = {
  READING: { label: "Reading the video", from: 0, to: 10, expectedSeconds: () => 4 },
  UPDATING_DOWNLOADER: { label: "Updating the YouTube downloader", from: 10, to: 15, expectedSeconds: () => 10 },
  DOWNLOADING: { label: "Downloading the audio", from: 10, to: 40, expectedSeconds: (video) => 8 + video / 120 },
  TRANSCRIBING: { label: "Transcribing the audio", from: 40, to: 90, expectedSeconds: (video) => 5 + video / 20 },
  PREPARING: { label: "Preparing your lesson", from: 90, to: 99, expectedSeconds: () => 5 },
};

export const waitingToStart: BarState = { step: "READING", elapsed: 0, percent: 0 };

export function stepLabel(step: ImportStep): string {
  return STEPS[step].label;
}

export function advance(state: BarState, progress: ImportProgress | null, seconds: number): BarState {
  if (!progress?.step) return state;
  const { step, videoSeconds } = progress;
  const elapsed = (step === state.step ? state.elapsed : 0) + seconds;
  const { from, to, expectedSeconds } = STEPS[step];
  const done = 1 - Math.exp(-elapsed / expectedSeconds(videoSeconds ?? TYPICAL_VIDEO_SECONDS));
  return { step, elapsed, percent: Math.max(state.percent, from + (to - from) * done) };
}
