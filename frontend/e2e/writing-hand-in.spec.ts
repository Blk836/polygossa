import { expect, test } from "@playwright/test";
import { answerFor, failure, holdSubmit, ok, writingLearner, results, resultsOutline, startPiece, submitButton, top, writingBox } from "./writing-helpers";

test.describe("submitting a piece of writing", () => {
  test("submitting replaces the editor with an outline of the results", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const answer = answerFor(t);
    const submit = holdSubmit(page, [ok(answer)], t);
    await page.goto("/writing");
    await page.getByRole("button", { name: "Continue today's topic" }).click();
    await writingBox(page).fill(answer);
    await submitButton(page).click();

    await expect(resultsOutline(page)).toBeVisible();
    await expect(writingBox(page)).toHaveCount(0);
    await expect(submitButton(page)).toHaveCount(0);
    for (const part of ["score", "rubric", "texts"]) await expect(resultsOutline(page).locator(`[data-skeleton=${part}]`)).toBeVisible();
    const situation = page.getByText(t.prompt!, { exact: true });
    const during = await top(situation);

    submit.release();
    await expect(results(page)).toBeVisible();
    await expect(resultsOutline(page)).toHaveCount(0);
    expect(await top(situation)).toBe(during);
    await context.close();
  });

  test("a failed submit puts the editor back with the writing and the error", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const answer = answerFor(t);
    const submit = holdSubmit(page, [failure], t);
    submit.release();
    await page.goto("/writing");
    await page.getByRole("button", { name: "Continue today's topic" }).click();
    await writingBox(page).fill(answer);
    await submitButton(page).click();

    await expect(page.getByText("The server is busy, try again.")).toBeVisible();
    await expect(writingBox(page)).toHaveValue(answer);
    await expect(submitButton(page)).toBeEnabled();
    expect(submit.calls).toBe(1);
    await context.close();
  });
});
