import { expect, test, type Page } from "@playwright/test";
import type { WritingFix, WritingPiece } from "../lib/writing-types";
import { correcting, startPiece, writingLearner } from "./writing-helpers";
import { fixBox, openMistake, rewrite } from "./writing-inline-helpers";

const ORIGINAL = "la gros arbol";
const LONG = "la gros perro que vive en la casa grande de mi hermana mayor duerme siempre debajo del arbol";
const both = (text: string): WritingFix => ({
  fixed: false,
  attempts: 0,
  marks: [{ start: 0, end: 2 }, { start: text.length - 5, end: text.length - 4 }],
});

async function open(page: Page, original: string, fix: WritingFix, theme?: "light" | "dark") {
  const piece = await startPiece(page, "topic");
  const shape = (f: WritingFix): WritingPiece => {
    const base = correcting(piece, `Ayer vi ${original} y otra frase.`, [f, { fixed: true, attempts: 0 }]);
    return { ...base, fixes: [f], correctionsLeft: 1, grade: { ...base.grade!, corrections: [{ original, corrected: null, explanation: "Look again." }] } };
  };
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [shape(fix)] }));
  if (theme) await page.emulateMedia({ colorScheme: theme });
  await page.goto("/writing");
  const field = await openMistake(page, original);
  await expect(field).toBeFocused();
  return { field, shape };
}

const marks = (page: Page) => fixBox(page).locator("mark");

async function drift(page: Page, original: string, start: number) {
  return rewrite(page, original).evaluate((el, at) => {
    const input = el as HTMLInputElement;
    const style = getComputedStyle(input);
    const probe = document.createElement("span");
    for (const p of ["fontFamily", "fontSize", "fontWeight", "letterSpacing", "fontKerning", "fontVariantLigatures"] as const) probe.style[p] = style[p];
    probe.style.whiteSpace = "pre";
    probe.style.position = "absolute";
    probe.textContent = input.value.slice(0, at);
    document.body.append(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    const letter = input.getBoundingClientRect().left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft) + width - input.scrollLeft;
    const all = input.closest('[role="group"]')!.querySelectorAll("mark");
    return Math.abs(all[all.length - 1].getBoundingClientRect().left - letter);
  }, start);
}

test.describe("highlights in the fix box", () => {
  test("the wrong word and letter are highlighted, and editing one clears only that one", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const { field } = await open(page, ORIGINAL, both(ORIGINAL));
    await expect(marks(page)).toHaveText(["la", "a"]);
    await field.fill("le gros arbol");
    await expect(marks(page)).toHaveText(["a"]);
    await field.fill("le gros arbxl");
    await expect(marks(page)).toHaveCount(0);
    await context.close();
  });

  test("a missing word shows a visible marker in the gap until something is typed there", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const { field } = await open(page, "y hablamos", { fixed: false, attempts: 0, marks: [{ start: 1, end: 1 }] });
    await expect(marks(page)).toHaveCount(1);
    await expect(marks(page)).toHaveText("");
    expect((await marks(page).boundingBox())!.width).toBeGreaterThanOrEqual(2);
    await field.fill("y n hablamos");
    await expect(marks(page)).toHaveCount(0);
    await context.close();
  });

  test("an accent slip says which letter to use until its word is edited", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const { field } = await open(page, "la proximo dia", { fixed: false, attempts: 0,
      marks: [{ start: 0, end: 2 }, { start: 5, end: 6, accent: "ó" }, { start: 12, end: 13, accent: "í" }] });
    await expect(fixBox(page).getByText("Accents:")).toHaveText("Accents: o → ó, i → í");
    await field.fill("la próximo dia");
    await expect(fixBox(page).getByText("Accents:")).toHaveText("Accents: i → í");
    await field.fill("la próximo día");
    await expect(fixBox(page).getByText("Accents:")).toHaveCount(0);
    await context.close();
  });

  test("pausing adds no highlight; Check highlights what is still wrong", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const { field, shape } = await open(page, ORIGINAL, both(ORIGINAL));
    const typed = "un gran arból";
    let quiet = 0;
    await page.route("**/api/writing/tests/*/fixes", async (route) => {
      const body = route.request().postDataJSON() as { quiet?: boolean };
      if (body.quiet) quiet += 1;
      await route.fulfill({ json: shape(body.quiet
        ? { ...both(ORIGINAL), rewrite: typed }
        : { fixed: false, attempts: 1, rewrite: typed, checked: typed, hint: "The accent.", marks: [{ start: 8, end: 9 }, { start: 11, end: 12 }] }) });
    });
    await field.fill(typed);
    await expect(marks(page)).toHaveCount(0);
    await expect.poll(() => quiet).toBe(1);
    await page.waitForTimeout(500);
    await expect(marks(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(fixBox(page)).toContainText("Not quite. The accent.");
    await expect(marks(page)).toHaveText(["a", "ó"]);
    await context.close();
  });

  for (const theme of ["light", "dark"] as const) {
    test(`on a phone the highlight stays on its letter as a long fix scrolls (${theme})`, async ({ browser }) => {
      const { context, page } = await writingLearner(browser);
      await page.setViewportSize({ width: 390, height: 800 });
      const { field } = await open(page, LONG, both(LONG), theme);
      const at = LONG.length - 5;
      await field.press("Home");
      await expect.poll(() => drift(page, LONG, at)).toBeLessThan(1.5);
      await field.press("End");
      await expect.poll(() => field.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50);
      await expect.poll(() => drift(page, LONG, at)).toBeLessThan(1.5);
      const typed = LONG.replace("mayor", "mayorcita");
      await field.fill(typed);
      await expect.poll(() => drift(page, LONG, typed.length - 5)).toBeLessThan(1.5);
      const colours = await marks(page).last().evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el.closest("[data-field]")!).backgroundColor]);
      expect(colours[0]).not.toBe(colours[1]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await context.close();
    });
  }
});
