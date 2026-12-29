import { expect, test, type Page } from "@playwright/test";
import type { WritingPiece } from "../lib/writing-types";
import { correcting, finished, writingLearner, startPiece } from "./writing-helpers";

const SENTENCES = ["El perro duerme.", "Yo he ido al parque."];

function silentWav(ms: number): Buffer {
  const rate = 8000;
  const samples = Math.round((rate * ms) / 1000);
  const b = Buffer.alloc(44 + samples * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + samples * 2, 4);
  b.write("WAVE", 8);
  b.write("fmt ", 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(samples * 2, 40);
  return b;
}

async function openFinished(page: Page, piece: WritingPiece, audio: () => { status: number; json: unknown }) {
  const done = finished(piece, SENTENCES.join(" "));
  done.grade!.correctedText = SENTENCES.join(" ");
  const calls = { audio: 0 };
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [done] }));
  await page.route(`**/api/writing/tests/${piece.id}/audio`, (route) => {
    calls.audio += 1;
    const reply = audio();
    return route.fulfill({ status: reply.status, json: reply.json });
  });
  await page.route(`**/api/writing/tests/${piece.id}/audio/*`, (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(400) }));
  await page.goto("/writing");
  await page.getByRole("region", { name: "Past writing" }).getByRole("button").first().click();
  await expect(page.getByTestId("writing-score")).toBeVisible();
  expect(calls.audio).toBe(0);
  await page.getByText("Corrected text and audio").click();
  return calls;
}

const ready = (piece: WritingPiece) => () => ({
  status: 200,
  json: { sentences: SENTENCES.map((text, i) => ({ text, url: `/api/writing/tests/${piece.id}/audio/${i}` })) },
});

const player = (page: Page) => page.getByRole("region", { name: "Listen" });
const sentence = (page: Page, i: number) => player(page).getByText(SENTENCES[i], { exact: true });

test.describe("listening to corrected writing", () => {
  test("Play reads every sentence in turn, highlighting the one being read, at the chosen speed", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "free");
    await openFinished(page, piece, ready(piece));

    await player(page).getByRole("button", { name: "0.75×" }).click();
    await player(page).getByRole("button", { name: "Play" }).click();
    await expect(sentence(page, 0)).toHaveAttribute("aria-current", "true");
    expect(await page.locator("audio").evaluate((a: HTMLAudioElement) => a.playbackRate)).toBe(0.75);
    await expect(sentence(page, 1)).toHaveAttribute("aria-current", "true", { timeout: 5_000 });
    await expect(player(page).getByRole("button", { name: "Play" })).toBeVisible({ timeout: 5_000 });
    await context.close();
  });

  test("sentence by sentence waits after each one for Next or Space", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "free");
    await openFinished(page, piece, ready(piece));

    await player(page).getByRole("checkbox", { name: "Sentence by sentence" }).check();
    await player(page).getByRole("button", { name: "Play" }).click();
    await expect(player(page).getByRole("button", { name: "Next" })).toBeVisible({ timeout: 5_000 });
    await expect(sentence(page, 0)).toHaveAttribute("aria-current", "true");
    await page.waitForTimeout(800);
    await expect(sentence(page, 0)).toHaveAttribute("aria-current", "true");

    await page.keyboard.press("Space");
    await expect(sentence(page, 1)).toHaveAttribute("aria-current", "true");
    await context.close();
  });

  test("when the audio can't be made, the text stays and Try again asks once more", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "free");
    let fail = true;
    const calls = await openFinished(page, piece, () => (fail
      ? { status: 503, json: { code: "audio_unavailable", message: "Audio isn't available right now" } }
      : ready(piece)()));

    await expect(player(page)).toContainText("Audio isn't available right now");
    await expect(page.getByText("Corrected", { exact: true })).toBeVisible();
    fail = false;
    await player(page).getByRole("button", { name: "Try again" }).click();
    await expect(player(page).getByRole("button", { name: "Play" })).toBeVisible();
    expect(calls.audio).toBe(2);
    await context.close();
  });

  test("a piece still being corrected has no player", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    let asked = false;
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [correcting(piece, "Tengo la perro.")] }));
    await page.route(`**/api/writing/tests/${piece.id}/audio`, (route) => {
      asked = true;
      return route.fulfill({ status: 409, json: {} });
    });
    await page.goto("/writing");
    await expect(page.getByText("Corrections to do: 2")).toBeVisible();
    await expect(player(page)).toHaveCount(0);
    expect(asked).toBe(false);
    await context.close();
  });
});
