import { expect, test, type Page } from "@playwright/test";
import type { WritingCorrection, WritingFix } from "../lib/writing-types";
import { correcting, writingLearner, startPiece } from "./writing-helpers";
import { fixBox, mistake } from "./writing-inline-helpers";

const LAST: WritingCorrection = { original: "la perro", corrected: "el perro", explanation: "Perro is masculine." };
const CONTENT = "Ayer fui al parque con mi hermana y vimos muchos árboles y flores. Al final jugué con la perro";

async function open(page: Page, mistakeShape: WritingCorrection, fix: WritingFix) {
  const piece = await startPiece(page, "topic");
  const base = { ...correcting(piece, CONTENT), fixes: [fix] };
  const pending = { ...base, correctionsLeft: 1, grade: { ...base.grade!, corrections: [{ ...mistakeShape, corrected: null }] } };
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [pending] }));
  await page.goto("/writing");
  await expect(page.getByText("Corrections to do: 1")).toBeVisible();
}

const check = (page: Page) => page.getByRole("region", { name: "Your corrections" }).getByRole("button", { name: "Check", exact: true });

async function gapBelowBox(page: Page) {
  await check(page).scrollIntoViewIfNeeded();
  const box = (await fixBox(page).boundingBox())!;
  const button = (await check(page).boundingBox())!;
  return button.y - (box.y + box.height);
}

test.describe("the room kept for an open fix box", () => {
  test("Check sits just below an open fix box", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, LAST, { fixed: false, attempts: 0 });
    await mistake(page, LAST.original).click();
    await expect(fixBox(page)).toBeVisible();
    const gap = await gapBelowBox(page);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThanOrEqual(24);
    await context.close();
  });

  test("a tall fix box never covers Check", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.setViewportSize({ width: 340, height: 800 });
    const long: WritingCorrection = {
      ...LAST,
      explanation: "Perro is a masculine noun, so the article before it has to be masculine too: el, not la. The same goes for un and una, and for any adjective that describes it.",
    };
    await open(page, long, { fixed: false, attempts: 2, hint: "Look at the article: it has to agree with perro.", answer: "el perro" });
    await mistake(page, LAST.original).click();
    await expect(fixBox(page)).toContainText("Not quite.");
    const accents = fixBox(page).getByRole("group", { name: "Accented letters" });
    const firstKey = (await accents.getByRole("button").first().boundingBox())!;
    const lastKey = (await accents.getByRole("button").last().boundingBox())!;
    expect(lastKey.y).toBeGreaterThan(firstKey.y);
    expect(await gapBelowBox(page)).toBeGreaterThanOrEqual(0);
    await check(page).click({ trial: true });
    await context.close();
  });

  test("closing the box gives the room back", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, LAST, { fixed: false, attempts: 0 });
    await mistake(page, LAST.original).click();
    await expect(fixBox(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(fixBox(page)).toHaveCount(0);
    await check(page).scrollIntoViewIfNeeded();
    const word = (await mistake(page, LAST.original).boundingBox())!;
    const button = (await check(page).boundingBox())!;
    expect(button.y - (word.y + word.height)).toBeLessThanOrEqual(40);
    await context.close();
  });
});
