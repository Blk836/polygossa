import { describe, expect, it } from "vitest";
import { advance, stepLabel, waitingToStart, type ImportStep } from "./import-progress";

const STEPS: ImportStep[] = ["READING", "UPDATING_DOWNLOADER", "DOWNLOADING", "TRANSCRIBING", "PREPARING"];

describe("import progress", () => {
  it("names each step", () => {
    expect(STEPS.map(stepLabel)).toEqual(["Reading the video", "Updating the YouTube downloader", "Downloading the audio",
      "Transcribing the audio", "Preparing your lesson"]);
  });

  it("moves forward through the steps and never reaches the end", () => {
    let state = waitingToStart;
    let last = -1;
    for (const step of STEPS) {
      for (let i = 0; i < 1000; i++) {
        state = advance(state, { step, videoSeconds: 600 }, 1);
        expect(state.percent).toBeGreaterThanOrEqual(last);
        last = state.percent;
      }
      expect(state.step).toBe(step);
    }
    expect(last).toBeLessThan(100);
  });

  it("slows down the longer a step takes", () => {
    let state = waitingToStart;
    const at: number[] = [];
    for (let i = 0; i <= 120; i++) {
      state = advance(state, { step: "TRANSCRIBING", videoSeconds: 600 }, 1);
      at.push(state.percent);
    }
    expect(at[30] - at[0]).toBeGreaterThan(at[120] - at[90]);
  });

  it("moves more slowly for a longer video", () => {
    const after = (videoSeconds: number) =>
      advance(advance(waitingToStart, { step: "TRANSCRIBING", videoSeconds }, 0), { step: "TRANSCRIBING", videoSeconds }, 10).percent;
    expect(after(3600)).toBeLessThan(after(300));
  });

  it("never goes back when a repair follows a download", () => {
    let state = waitingToStart;
    for (let i = 0; i < 60; i++) state = advance(state, { step: "DOWNLOADING", videoSeconds: 60 }, 1);
    const before = state.percent;
    state = advance(state, { step: "UPDATING_DOWNLOADER", videoSeconds: 60 }, 1);
    expect(state.percent).toBe(before);
    expect(state.step).toBe("UPDATING_DOWNLOADER");
  });

  it("stays where it is when progress can't be read", () => {
    const state = advance(waitingToStart, { step: "DOWNLOADING", videoSeconds: 60 }, 5);
    expect(advance(state, null, 5)).toEqual(state);
  });
});
