import { expect, test, type Locator, type Page } from "@playwright/test";
import type { WritingPiece } from "../lib/writing-types";
import { MISTAKES, answerFor, correcting, finished, holdSubmit, ok, writingLearner, startFree, startPiece, startTopic, submitButton, writingBox } from "./writing-helpers";

const back = (page: Page) => page.getByRole("button", { name: "← Writing", exact: true });
const pastWriting = (page: Page) => page.getByRole("region", { name: "Past writing" });
const history = (page: Page, pieces: () => WritingPiece[]) =>
  page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: pieces() }));

const look = (link: Locator) =>
  link.evaluate((el) => {
    const { color, fontSize, fontWeight, lineHeight, backgroundColor, borderTopWidth, paddingLeft } = getComputedStyle(el);
    const { x, height } = el.getBoundingClientRect();
    const gap = Math.round(el.getBoundingClientRect().top - document.querySelector("h1")!.getBoundingClientRect().bottom);
    return { color, fontSize, fontWeight, lineHeight, backgroundColor, borderTopWidth, paddingLeft, x, height, gap };
  });

test.describe("the way back", () => {
  test("it looks like the back link on the All topics page", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing/topics");
    const link = page.getByRole("link", { name: "← Writing" });
    await expect(link).toBeVisible();
    const expected = await look(link);
    await page.goto("/writing");
    await startFree(page).click();
    await expect(back(page)).toBeVisible();
    await page.mouse.move(0, 0);
    await expect.poll(() => look(back(page))).toEqual(expected);
    await context.close();
  });

  test("from corrections it leads to the start page, where Continue returns to them", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const piece = correcting(t, `la perro. yo soy ido. ${answerFor(t)}`);
    await history(page, () => [piece]);
    await page.route(`**/api/writing/tests/${t.id}`, (route) => route.fulfill({ json: piece }));
    await page.goto("/writing");
    const step = page.getByRole("heading", { name: `Corrections to do: ${MISTAKES.length}` });
    await expect(step).toBeVisible();
    await back(page).click();
    const unfinished = page.getByRole("region", { name: "Unfinished piece" });
    await expect(unfinished).toContainText("Corrections to do");
    await expect(step).toHaveCount(0);
    await expect(startTopic(page).first()).toBeDisabled();
    await expect(startFree(page)).toBeDisabled();
    await unfinished.getByRole("button", { name: "Continue" }).click();
    await expect(step).toBeVisible();
    await page.reload();
    await expect(step).toBeVisible();
    await context.close();
  });

  test("from a result and from the writing box it leads to the start page", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    await history(page, () => [finished(t, answerFor(t))]);
    await page.goto("/writing");
    await pastWriting(page).getByRole("button").first().click();
    await expect(page.getByTestId("writing-score")).toBeVisible();
    await back(page).click();
    await expect(pastWriting(page)).toBeVisible();
    await expect(page.getByRole("region", { name: "Unfinished piece" })).toHaveCount(0);
    await startFree(page).click();
    await expect(writingBox(page)).toBeVisible();
    await back(page).click();
    await expect(pastWriting(page)).toBeVisible();
    await context.close();
  });

  test("leaving while a piece is marked doesn't pull me back", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const answer = answerFor(t);
    const submit = holdSubmit(page, [ok(answer)], t);
    await page.goto("/writing");
    await startTopic(page).first().click();
    await writingBox(page).fill(answer);
    await submitButton(page).click();
    await expect(page.getByText("Grading your writing…")).toBeVisible();
    await back(page).click();
    submit.release();
    await expect(pastWriting(page).getByText("12/15")).toBeVisible();
    await expect(page.getByTestId("writing-score")).toHaveCount(0);
    await context.close();
  });

  test("a slow list doesn't undo a result that came in first", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const answer = answerFor(t);
    const submit = holdSubmit(page, [ok(answer)], t);
    await page.goto("/writing");
    await startTopic(page).first().click();
    await writingBox(page).fill(answer);
    await submitButton(page).click();
    await expect(page.getByText("Grading your writing…")).toBeVisible();
    let releaseList = () => {};
    const held = new Promise<void>((resolve) => (releaseList = resolve));
    await page.route("**/api/writing/tests?language=es", async (route) => {
      await held;
      await route.fulfill({ json: [{ ...t, status: "ungraded", content: answer }] });
    });
    await back(page).click();
    submit.release();
    await expect(pastWriting(page).getByText("12/15")).toBeVisible();
    const listed = page.waitForResponse((r) => r.url().includes("/api/writing/tests?language=es"));
    releaseList();
    await (await listed).finished();
    await page.waitForTimeout(300);
    await expect(pastWriting(page).getByText("12/15")).toBeVisible();
    await expect(pastWriting(page).getByRole("listitem")).toHaveCount(1);
    await context.close();
  });
});
