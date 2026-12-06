import { expect, test, type Page } from "@playwright/test";
import type { WritingCorrection, WritingFix, WritingPiece } from "../lib/writing-types";
import { correcting, finished, proLearner, startPiece } from "./writing-helpers";

const ELEVEN: WritingCorrection[] = Array.from({ length: 11 }, (_, i) => ({
  original: `palabra${i} mala`,
  corrected: `palabra${i} buena`,
  explanation: `Explanation ${i}: a longer note about what went wrong so the list fills the screen.`,
}));
const CONTENT = ELEVEN.map((m) => `Hoy ${m.original} y otra frase.`).join(" ");

const row = (page: Page) => page.getByRole("group", { name: "Accented letters" });
const key = (page: Page, letter: string) => row(page).getByRole("button", { name: letter, exact: true });
const box = (page: Page, i: number) => page.getByRole("textbox", { name: `Rewrite “${ELEVEN[i].original}”` });
const list = (page: Page) => page.getByRole("region", { name: "Your corrections" }).getByRole("listitem");
const mark = (page: Page, i: number) => page.locator("mark", { hasText: ELEVEN[i].original });

function pending(piece: WritingPiece, fixes: WritingFix[] = ELEVEN.map(() => ({ fixed: false, attempts: 0 }))): WritingPiece {
  const base = correcting(piece, CONTENT, fixes);
  return {
    ...base,
    correctionsLeft: fixes.filter((f) => !f.fixed).length,
    grade: { ...base.grade!, corrections: ELEVEN.map((m, i) => ({ ...m, corrected: fixes[i].fixed ? m.corrected : null })) },
  };
}

async function open(page: Page, fixes?: WritingFix[]) {
  const piece = await startPiece(page, "free");
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [pending(piece, fixes)] }));
  await page.goto("/writing");
  await expect(box(page, fixes ? fixes.findIndex((f) => !f.fixed) : 0)).toBeVisible();
  return piece;
}

async function gapUnder(page: Page, i: number) {
  const b = (await box(page, i).boundingBox())!;
  const r = (await row(page).boundingBox())!;
  return r.y - (b.y + b.height);
}

async function inView(page: Page) {
  return row(page).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= window.innerHeight;
  });
}

test.describe("correcting a long list", () => {
  test("clicking a correction box brings the accented letters under it, and they type there", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    await open(page);
    await box(page, 0).click();
    const gap = await gapUnder(page, 0);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(40);
    expect(await inView(page)).toBe(true);
    await box(page, 0).fill("palabra mal");
    await box(page, 0).evaluate((el: HTMLInputElement) => el.setSelectionRange(9, 9));
    await key(page, "é").click();
    await expect(box(page, 0)).toHaveValue("palabra méal");
    await expect(box(page, 0)).toBeFocused();
    await context.close();
  });

  test("the row follows the box I move to, and there is only one", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    await open(page);
    await box(page, 0).click();
    await box(page, 6).click();
    await expect(row(page)).toHaveCount(1);
    const gap = await gapUnder(page, 6);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(40);
    await key(page, "ñ").click();
    await expect(box(page, 6)).toHaveValue("ñ");
    await expect(box(page, 0)).toHaveValue("");
    await context.close();
  });

  test("before any box is clicked, the row is under the first correction still to do", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    await open(page, ELEVEN.map((_, i) => (i === 0 ? { fixed: true, attempts: 0, rewrite: "x" } : { fixed: false, attempts: 0 })));
    const gap = await gapUnder(page, 1);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(40);
    await context.close();
  });

  test("capitals type into the box the row is under", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    await open(page);
    await box(page, 2).click();
    await row(page).getByRole("button", { name: "Capitals" }).click();
    await key(page, "É").click();
    await expect(box(page, 2)).toHaveValue("É");
    await context.close();
  });

  test("a right rewrite fades out after Check, a wrong one stays", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    const piece = await open(page);
    const after = ELEVEN.map((_, i): WritingFix => (i === 0 ? { fixed: true, attempts: 0, rewrite: "palabra0 buena" }
      : i === 1 ? { fixed: false, attempts: 1, rewrite: "palabra1 peor", hint: "Look at the ending." } : { fixed: false, attempts: 0 }));
    await page.route("**/api/writing/tests/*/fixes", (route) => route.fulfill({ json: pending(piece, after) }));
    await box(page, 0).fill("palabra0 buena");
    await box(page, 1).fill("palabra1 peor");
    await page.getByRole("button", { name: "Check" }).click();

    await expect(page.getByText("Corrections to do: 10")).toBeVisible();
    await expect(box(page, 0)).toHaveCount(0);
    await expect(list(page).filter({ hasText: ELEVEN[0].explanation })).toHaveCount(0);
    await expect(list(page)).toHaveCount(10);
    await expect(mark(page, 0)).toHaveClass(/bg-good-soft/);
    await expect(list(page).filter({ hasText: ELEVEN[1].explanation })).toContainText("Not quite. Look at the ending.");
    await expect(box(page, 1)).toHaveValue("palabra1 peor");
    await context.close();
  });

  test("fixed corrections stay gone when I come back, and the text still marks all of them", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    await open(page, ELEVEN.map((m, i) => (i < 4 ? { fixed: true, attempts: 0, rewrite: m.corrected! } : { fixed: false, attempts: 0 })));
    await expect(list(page)).toHaveCount(7);
    await expect(page.getByText("Corrections to do: 7")).toBeVisible();
    await expect(page.locator("mark")).toHaveCount(11);
    await expect(page.locator("mark.bg-good-soft")).toHaveCount(4);
    await expect(page.locator("mark.bg-bad-soft")).toHaveCount(7);
    await context.close();
  });

  test("with reduced motion a fixed correction leaves without fading", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/writing");
    const names = await page.evaluate(() => {
      const el = document.createElement("li");
      el.className = "correction-leave";
      document.body.append(el);
      const s = getComputedStyle(el);
      return { name: s.animationName, ms: parseFloat(s.animationDuration) * 1000 };
    });
    expect(names.name).not.toBe("correction-leave");
    expect(names.ms).toBeLessThanOrEqual(1);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const normal = await page.evaluate(() => getComputedStyle(document.querySelector(".correction-leave")!).animationName);
    expect(normal).toBe("correction-leave");
    await context.close();
  });

  test("the last fix shows the finished piece with every mistake and its correction", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    const piece = await open(page, ELEVEN.map((m, i) => (i < 10 ? { fixed: true, attempts: 0, rewrite: m.corrected! } : { fixed: false, attempts: 0 })));
    const done = finished(piece, CONTENT);
    await page.route("**/api/writing/tests/*/fixes", (route) => route.fulfill({
      json: { ...done, fixes: ELEVEN.map((m) => ({ fixed: true, attempts: 0, rewrite: m.corrected! })), grade: { ...done.grade!, corrections: ELEVEN } },
    }));
    await box(page, 10).fill("palabra10 buena");
    await page.getByRole("button", { name: "Check" }).click();
    const all = page.getByRole("heading", { name: "Corrections", exact: true }).locator("..").getByRole("listitem");
    await expect(all).toHaveCount(11);
    for (const m of ELEVEN) await expect(all.filter({ hasText: m.original })).toContainText(m.corrected!);
    await context.close();
  });
});
