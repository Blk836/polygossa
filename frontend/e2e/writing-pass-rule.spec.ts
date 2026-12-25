import { expect, test, type Page } from "@playwright/test";
import type { WritingPiece } from "../lib/writing-types";
import { answerFor, finished, writingLearner, startFree, startPiece, startTopic, submitButton, writingBox } from "./writing-helpers";

const passLine = (page: Page) => page.getByTestId("writing-pass");

async function submitWith(page: Page, kind: "free" | "topic", verdict: (t: WritingPiece) => Partial<WritingPiece>) {
  const piece = await startPiece(page, kind);
  const content = answerFor(piece);
  await page.route("**/api/writing/tests/*/submit", (route) =>
    route.fulfill({ json: { ...finished(piece, content), ...verdict(piece) } }));
  await page.goto("/writing");
  await (kind === "free" ? startFree(page) : startTopic(page)).click();
  await writingBox(page).fill(content);
  await submitButton(page).click();
}

test.describe("writing pass rule", () => {
  test("a topic piece that passes says which skill it counts towards", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await submitWith(page, "topic", () => ({ passed: true, passReasons: [] }));
    await expect(passLine(page)).toHaveText("Pass: counts towards “Introduce yourself”");
    await context.close();
  });

  test("a piece that doesn't pass lists every reason", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await submitWith(page, "topic", () => ({
      passed: false,
      passReasons: ["grammar needs at least 4 / 5", "coherence needs at least 4 / 5"],
    }));
    await expect(passLine(page)).toHaveText("Not a pass yet: grammar needs at least 4 / 5; coherence needs at least 4 / 5");
    await context.close();
  });

  test("a review says whether it passed", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await submitWith(page, "topic", () => ({ review: true, passed: false, passReasons: ["grammar needs at least 4 / 5"] }));
    await expect(passLine(page)).toHaveText("Review not passed: grammar needs at least 4 / 5");
    await context.close();
  });

  test("free writing has no pass line", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await submitWith(page, "free", () => ({}));
    await expect(page.getByTestId("writing-score")).toBeVisible();
    await expect(passLine(page)).toHaveCount(0);
    await context.close();
  });

  test("the start page states the rule", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await expect(page.getByText(
      "Score 16/20, with at least 4 in every part and writing at the topic's level, twice in every skill to move up. A piece that misses can still pass with a revision.",
    )).toBeVisible();
    await context.close();
  });
});
