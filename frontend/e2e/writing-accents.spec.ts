import { expect, test, type Page } from "@playwright/test";
import type { WritingPiece } from "../lib/writing-types";
import { MISTAKES, correcting, writingLearner, startFree, startPiece, writingBox } from "./writing-helpers";
import { openMistake } from "./writing-inline-helpers";

const accents = (page: Page) => page.getByRole("group", { name: "Accented letters" });
const key = (page: Page, letter: string) => accents(page).getByRole("button", { name: letter, exact: true });

test.describe("accent buttons", () => {
  test("the cursor is after the new letter at once, so fast typing doesn't land at the end", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await startFree(page).click();
    await writingBox(page).fill("Ma ana");
    await writingBox(page).evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
    const letter = await key(page, "ñ").elementHandle();
    const after = await writingBox(page).evaluate((el: HTMLTextAreaElement, button) => {
      (button as HTMLButtonElement).click();
      return { value: el.value, start: el.selectionStart, end: el.selectionEnd };
    }, letter);
    expect(after).toEqual({ value: "Mañ ana", start: 3, end: 3 });
    await context.close();
  });

  test("a button types its letter at the cursor, keeps the cursor there, and the draft is saved", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await startFree(page).click();
    for (const letter of ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"]) await expect(key(page, letter)).toBeVisible();

    await writingBox(page).fill("Ma ana");
    await writingBox(page).evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
    const saved = page.waitForResponse((r) => r.url().includes("/draft") && r.request().postDataJSON()?.content === "Maña ana");
    await key(page, "ñ").click();
    await expect(writingBox(page)).toHaveValue("Mañ ana");
    await expect(writingBox(page)).toBeFocused();
    await page.keyboard.type("a");
    await expect(writingBox(page)).toHaveValue("Maña ana");
    await saved;
    await context.close();
  });

  test("Shift, held or switched on, gives capitals", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await startFree(page).click();
    await writingBox(page).focus();

    await page.keyboard.down("Shift");
    await expect(key(page, "É")).toBeVisible();
    await page.keyboard.up("Shift");
    await expect(key(page, "é")).toBeVisible();

    const shift = accents(page).getByRole("button", { name: "Capitals" });
    await shift.click();
    await expect(shift).toHaveAttribute("aria-pressed", "true");
    await key(page, "Á").click();
    await expect(writingBox(page)).toHaveValue("Á");
    await expect(key(page, "¿")).toBeVisible();
    await context.close();
  });

  test("the row types into the open correction box", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece: WritingPiece = await startPiece(page, "topic");
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [correcting(piece, "Tengo la perro y yo soy ido.")] }));
    await page.goto("/writing");
    const second = await openMistake(page, MISTAKES[1].original);
    await second.fill("yo he id");
    await key(page, "ó").click();
    await expect(second).toHaveValue("yo he idó");
    await expect(second).toBeFocused();
    await context.close();
  });
});
