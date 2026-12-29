import { expect, test, type Page } from "@playwright/test";
import type { WritingPiece } from "../lib/writing-types";
import { MISTAKES, correcting, startFree, startPiece, startTopic, writingBox, writingLearner } from "./writing-helpers";

const CONTENT = "Tengo la perro y yo soy ido.";
const notice = (page: Page) => page.getByRole("region", { name: "Unfinished piece" });
const pastWriting = (page: Page) => page.getByRole("region", { name: "Past writing" });
const listed = (page: Page, pieces: WritingPiece[]) =>
  page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: pieces }));

test.describe("free writing is never blocked", () => {
  test("an uncorrected free piece leaves both starts open and can still be corrected", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const free = await startPiece(page, "free");
    await listed(page, [correcting(free, CONTENT, [{ fixed: true, attempts: 0, rewrite: "el perro" }, { fixed: false, attempts: 0 }])]);
    await page.goto("/writing");
    await expect(pastWriting(page)).toContainText("Corrections to do");
    await expect(notice(page)).toHaveCount(0);
    await expect(startTopic(page).first()).toBeEnabled();
    await expect(startFree(page)).toBeEnabled();
    await pastWriting(page).getByRole("button").first().click();
    await expect(page.getByRole("heading", { name: "Corrections to do: 1" })).toBeVisible();
    await expect(page.locator("mark", { hasText: "el perro" })).toBeVisible();
    await page.getByRole("button", { name: "← Writing", exact: true }).click();
    await startFree(page).click();
    await expect(writingBox(page)).toBeVisible();
    await context.close();
  });

  for (const status of ["correcting", "strengthening"] as const) {
    test(`a topic still ${status} is the one in the notice and holds up only topics`, async ({ browser }) => {
      const { context, page } = await writingLearner(browser);
      const topic = await startPiece(page, "topic");
      const free = await startPiece(page, "free");
      const pending: WritingPiece = { ...correcting(topic, CONTENT), status };
      await listed(page, [correcting({ ...free, id: free.id + 1_000_000 }, "Una carta libre."), pending]);
      await page.goto("/writing");
      if (status === "correcting") {
        await expect(page.getByRole("heading", { name: `Corrections to do: ${MISTAKES.length}` })).toBeVisible();
      }
      await page.getByRole("button", { name: "← Writing", exact: true }).click();
      await expect(notice(page)).toContainText("Finish this piece before your next one");
      await expect(notice(page)).toContainText(topic.prompt!);
      await expect(startTopic(page).first()).toBeDisabled();
      await startFree(page).click();
      await expect(writingBox(page)).toBeVisible();
      await context.close();
    });
  }
});
