import { expect, test, type Page } from "@playwright/test";
import type { WritingPiece } from "../lib/writing-types";
import {
  MISTAKES, correcting, finished, writingLearner, results, startFree, startPiece, startTopic, submitButton, writingBox,
} from "./writing-helpers";
import { fixBox, openMistake } from "./writing-inline-helpers";

const corrections = (page: Page) => page.getByRole("region", { name: "Your corrections" });
const rewriteBox = (page: Page, i: number) => corrections(page).getByRole("textbox", { name: `Rewrite “${MISTAKES[i].original}”` });
const check = (page: Page) => page.getByRole("button", { name: "Check" });

async function routeHistory(page: Page, pieces: WritingPiece[]) {
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: pieces }));
}

async function routeFixes(page: Page, reply: (body: { rewrites: { index: number; text: string }[] }) => WritingPiece) {
  const sent: { index: number; text: string }[][] = [];
  await page.route("**/api/writing/tests/*/fixes", async (route) => {
    const body = route.request().postDataJSON() as { rewrites: { index: number; text: string }[] };
    sent.push(body.rewrites);
    await route.fulfill({ json: reply(body) });
  });
  return sent;
}

test.describe("writing practice", () => {
  test("Writing offers free writing and today's topic, with no clock and no level picker", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await expect(page.getByRole("heading", { name: "Free writing" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Today's topic" }).getByRole("heading", { name: "Introduce yourself" })).toBeVisible();
    await expect(page.getByText("A1 · 0 of 8 skills", { exact: true })).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: "Level" })).toHaveCount(0);
    await expect(page.getByText(/5-minute|minutes/)).toHaveCount(0);

    await startFree(page).click();
    await expect(writingBox(page)).toBeVisible();
    await expect(page.getByRole("timer")).toHaveCount(0);
    await expect(page.getByText(/Topic ·/)).toHaveCount(0);
    await context.close();
  });

  test("a topic shows its situation, and Submit waits for the level's minimum", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await startTopic(page).click();
    await expect(writingBox(page)).toBeVisible();
    const piece = await startPiece(page, "topic");
    await expect(page.getByText(piece.prompt!, { exact: true })).toBeVisible();
    await expect(page.getByText("Topic · A1 · Introduce yourself", { exact: true })).toBeVisible();
    await writingBox(page).fill("perro gato ".repeat(24).trim());
    await expect(submitButton(page)).toBeDisabled();
    await expect(page.getByText("48 / 50 words")).toBeVisible();
    await writingBox(page).fill("perro gato ".repeat(25).trim());
    await expect(submitButton(page)).toBeEnabled();
    await context.close();
  });

  test("a draft is saved as you type and comes back after a reload", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await startFree(page).click();
    const saved = page.waitForResponse((r) => r.url().includes("/draft") && r.request().method() === "PUT");
    await writingBox(page).fill("Hoy he comido paella");
    await saved;
    await page.reload();
    await expect(page.getByRole("button", { name: "Continue free writing" })).toBeVisible();
    await page.getByRole("button", { name: "Continue free writing" }).click();
    await expect(writingBox(page)).toHaveValue("Hoy he comido paella");
    await context.close();
  });

  test("pasting is turned off in the writing box", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await startFree(page).click();
    const blocked = await writingBox(page).evaluate((el) => {
      const event = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: new DataTransfer() });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(blocked).toBe(true);
    await expect(page.getByText("Pasting is turned off: write it yourself.")).toBeVisible();
    await context.close();
  });

  test("after grading, every mistake waits for a rewrite with the answers hidden", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "free");
    const content = "Tengo la perro y yo soy ido al parque.";
    await page.route("**/api/writing/tests/*/submit", (route) => route.fulfill({ json: correcting(piece, content) }));
    await page.goto("/writing");
    await startFree(page).click();
    await writingBox(page).fill(content);
    await submitButton(page).click();

    await expect(page.getByText("Corrections to do: 2")).toBeVisible();
    await expect(page.getByTestId("writing-score")).toHaveText("12 / 15");
    await expect(page.getByText("Grammar 4 + Vocabulary 4 + Coherence 4", { exact: true })).toBeVisible();
    await expect(page.getByText("out of 100")).toHaveCount(0);
    await expect(page.locator("mark")).toHaveText(["la perro", "yo soy ido"]);
    for (const i of [0, 1]) {
      await expect(await openMistake(page, MISTAKES[i].original)).toHaveValue(MISTAKES[i].original);
      await expect(fixBox(page)).toContainText(MISTAKES[i].explanation!);
    }
    await expect(page.getByText("el perro")).toHaveCount(0);
    await expect(page.getByText("Corrected", { exact: true })).toHaveCount(0);
    await expect(page.getByText("buenísimo")).toBeVisible();
    await expect(results(page)).toHaveCount(0);
    await context.close();
  });

  test("Check fixes a right rewrite and shows the answer to a wrong one", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    const content = "Tengo la perro y yo soy ido.";
    await routeHistory(page, [correcting(piece, content)]);
    const sent = await routeFixes(page, () => correcting(piece, content, [
      { fixed: true, attempts: 0, rewrite: "el perro" },
      { fixed: false, attempts: 1, rewrite: "yo fui ido" },
    ]));
    await page.goto("/writing");
    await (await openMistake(page, MISTAKES[0].original)).fill("el perro");
    await (await openMistake(page, MISTAKES[1].original)).fill("yo fui ido");
    await check(page).click();

    await expect(page.getByText("Corrections to do: 1")).toBeVisible();
    expect(sent.at(-1)).toEqual([{ index: 1, text: "yo fui ido" }]);
    await expect(corrections(page).getByRole("listitem").filter({ hasText: MISTAKES[0].explanation! })).toHaveCount(0);
    await expect(corrections(page).locator("mark", { hasText: "el perro" })).toHaveClass(/bg-good-soft/);
    await expect(rewriteBox(page, 0)).toHaveCount(0);
    await expect(fixBox(page)).toContainText("yo soy ido → yo he ido");
    await expect(fixBox(page)).toContainText(MISTAKES[1].explanation!);
    await expect(rewriteBox(page, 1)).toHaveValue("yo fui ido");
    await context.close();
  });

  test("after a wrong try the answer is shown and must still be typed", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    await routeHistory(page, [correcting(piece, "Tengo la perro y yo soy ido.", [
      { fixed: true, attempts: 0, rewrite: "el perro" },
      { fixed: false, attempts: 1, rewrite: "yo fui" },
    ])]);
    await page.goto("/writing");
    await openMistake(page, MISTAKES[1].original);
    await expect(fixBox(page)).toContainText("yo soy ido → yo he ido");
    await expect(rewriteBox(page, 1)).toBeVisible();
    const blocked = await rewriteBox(page, 1).evaluate((el) => {
      const event = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: new DataTransfer() });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(blocked).toBe(true);
    await context.close();
  });

  test("fixing the last mistake shows the corrected text", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    const content = "Tengo la perro y yo soy ido.";
    await routeHistory(page, [correcting(piece, content, [{ fixed: true, attempts: 0, rewrite: "el perro" }, { fixed: false, attempts: 0 }])]);
    await routeFixes(page, () => finished(piece, content));
    await page.goto("/writing");
    await (await openMistake(page, MISTAKES[1].original)).fill("yo he ido");
    await check(page).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByText("Corrected text and audio").click();
    await expect(page.getByText("El perro y yo he ido.", { exact: true })).toBeVisible();
    await expect(page.getByText("Corrected", { exact: true })).toBeVisible();
    await expect(results(page)).toBeVisible();
    await context.close();
  });

  test("a failed check keeps the rewrites and shows the error", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    const content = "Tengo la perro y yo soy ido.";
    await routeHistory(page, [correcting(piece, content)]);
    await routeFixes(page, () => ({
      ...correcting(piece, content, [{ fixed: true, attempts: 0, rewrite: "el perro" }, { fixed: false, attempts: 0, rewrite: "yo fui" }]),
      checkError: "The AI service is unavailable right now",
    }));
    await page.goto("/writing");
    await (await openMistake(page, MISTAKES[0].original)).fill("el perro");
    await (await openMistake(page, MISTAKES[1].original)).fill("yo fui");
    await check(page).click();
    await expect(page.getByText("The AI service is unavailable right now")).toBeVisible();
    await openMistake(page, MISTAKES[1].original);
    await expect(rewriteBox(page, 1)).toHaveValue("yo fui");
    await expect(check(page)).toBeEnabled();
    await context.close();
  });

  test("pending corrections reopen on arrival instead of the start page", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    await routeHistory(page, [correcting(piece, "Tengo la perro y yo soy ido.")]);
    await page.goto("/writing");
    await expect(page.getByText("Corrections to do: 2")).toBeVisible();
    await expect(startFree(page)).toHaveCount(0);
    await expect(startTopic(page)).toHaveCount(0);
    await context.close();
  });

  test("history labels free pieces, topics and old timed tests", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const free = await startPiece(page, "free");
    const topic = await startPiece(page, "topic");
    const old: WritingPiece = { ...topic, id: topic.id + 1000, kind: "test", level: "B1", status: "expired", prompt: "An old situation" };
    await routeHistory(page, [finished(free, "Hola."), { ...finished(topic, "Hola."), status: "finished" }, old]);
    await page.goto("/writing");
    const history = page.getByRole("region", { name: "Past writing" });
    await expect(history.getByRole("tab")).toHaveText(["A1 · 1 piece", "B1 · 1 piece", "Free writing · 1 piece"]);
    await expect(history.getByRole("region", { name: "Introduce yourself" }).getByText("12/15")).toBeVisible();
    await history.getByRole("tab", { name: /^Free/ }).click();
    await expect(history.getByRole("listitem")).toContainText(/Hola\..*12\/15/);
    await history.getByRole("tab", { name: /^B1/ }).click();
    await expect(history.getByRole("region", { name: "Timed test" }).getByText(/· Not handed in$/)).toBeVisible();
    await context.close();
  });

  test("an ungraded piece doesn't block writing another", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await startFree(page).click();
    await writingBox(page).fill("Hoy he comido paella con mis amigos.");
    await submitButton(page).click();
    await expect(page.getByText("Your writing is saved but hasn't been graded yet.")).toBeVisible();
    await results(page).click();
    await expect(startFree(page)).toBeVisible();
    await expect(startTopic(page)).toBeVisible();
    await context.close();
  });
});
