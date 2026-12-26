import { expect, test } from "@playwright/test";
import { startPiece, writingLearner } from "./writing-helpers";
import { missed, open, rubric } from "./writing-improve-helpers";

test("past writing shows the latest revision's score", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "topic");
  const piece = missed(t);
  await open(page, {
    ...piece, status: "finished", passed: true, passReasons: [], revisedPoints: 17,
    improve: { suggestions: {}, passReasons: [], revision: { content: "otra vez", wordCount: 2, at: new Date().toISOString(), grade: { ...piece.grade!, rubric: rubric(5, 4, 4, 4), corrections: [] } } },
  });
  await page.goto("/writing");
  const history = page.getByRole("region", { name: "Past writing" });
  await expect(history.getByRole("button")).toContainText("17/20");
  await history.getByRole("button").click();
  await expect(page.getByTestId("writing-score")).toHaveText("17 / 20");
  await context.close();
});
