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

  test("a piece that doesn't pass says what it needs", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await submitWith(page, "topic", () => ({
      passed: false,
      passReasons: ["grammar needs at least 4 / 5", "coherence needs at least 4 / 5"],
    }));
    await expect(passLine(page)).toHaveText("Not a pass yet: every part needs at least 4 / 5");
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

  test("the result gives the level roughly, with its reason, or says the piece is too short", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const grade = (piece: WritingPiece, level: "A2" | null, levelReason: string) => ({ grade: { ...finished(piece, "x").grade!, level, levelReason } });
    await submitWith(page, "free", (t) => grade(t, "A2", "Simple linked sentences in the past."));
    const result = page.getByRole("region", { name: "Result" });
    await expect(result).toContainText("Reads at roughly A2");
    await expect(result).toContainText("Simple linked sentences in the past.");
    await page.unroute("**/api/writing/tests/*/submit");
    await page.request.post(`/api/writing/tests/${(await startPiece(page, "free")).id}/submit`, { data: { content: "Hola a todos mis amigos." } });
    await submitWith(page, "free", (t) => grade(t, null, "Too short to judge a level"));
    await expect(result).toContainText("Too short to judge a level");
    await expect(result).not.toContainText("Reads at");
    await context.close();
  });

  test("the start page states the rule", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await expect(page.getByText(
      "Score 16/20, with at least 4 in every part, twice in every skill to move up. A piece that misses can still pass with a revision.",
    )).toBeVisible();
    await context.close();
  });
});
