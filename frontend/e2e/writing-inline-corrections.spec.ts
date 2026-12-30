import { expect, test, type Page } from "@playwright/test";
import type { WritingCorrection, WritingFix, WritingPiece } from "../lib/writing-types";
import { correcting, finished, writingLearner, startPiece } from "./writing-helpers";
import { fixBox, mistake, rewrite } from "./writing-inline-helpers";

const ELEVEN: WritingCorrection[] = Array.from({ length: 11 }, (_, i) => ({
  original: `palabra${i} mala`,
  corrected: `palabra${i} buena`,
  explanation: `Explanation ${i}: what went wrong here.`,
}));
const CONTENT = ELEVEN.map((m) => `Hoy ${m.original} y otra frase.`).join(" ");
const none = (): WritingFix[] => ELEVEN.map(() => ({ fixed: false, attempts: 0 }));

function pending(piece: WritingPiece, fixes: WritingFix[], corrections: WritingCorrection[] = ELEVEN, content = CONTENT): WritingPiece {
  const base = correcting(piece, content, fixes);
  return {
    ...base,
    correctionsLeft: fixes.filter((f) => !f.fixed).length,
    grade: { ...base.grade!, corrections: corrections.map((m, i) => ({ ...m, corrected: fixes[i].fixed || fixes[i].attempts ? m.corrected : null })) },
  };
}

async function open(page: Page, fixes: WritingFix[] = none(), corrections?: WritingCorrection[], content?: string) {
  const piece = await startPiece(page, "topic");
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [pending(piece, fixes, corrections, content)] }));
  await page.goto("/writing");
  await expect(page.getByText(`Corrections to do: ${fixes.filter((f) => !f.fixed).length}`)).toBeVisible();
  return piece;
}

type Sent = { rewrites: { index: number; text: string }[]; quiet?: boolean };

async function routeFixes(page: Page, reply: (body: Sent) => WritingPiece) {
  const sent: Sent[] = [];
  await page.route("**/api/writing/tests/*/fixes", async (route) => {
    const body = route.request().postDataJSON() as Sent;
    sent.push(body);
    await route.fulfill({ json: reply(body) });
  });
  return sent;
}

const fixedAt = (indexes: number[], extra: Record<number, WritingFix> = {}) =>
  ELEVEN.map((m, i): WritingFix => extra[i] ?? (indexes.includes(i) ? { fixed: true, attempts: 0, rewrite: m.corrected! } : { fixed: false, attempts: 0 }));

test.describe("fixing mistakes inside the essay", () => {
  test("the essay shows every mistake in red, with no list of boxes, and hovering says what's wrong", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page);
    await expect(page.locator("mark.bg-bad-soft")).toHaveCount(11);
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(mistake(page, ELEVEN[0].original)).toHaveAttribute("title", ELEVEN[0].explanation!);
    await context.close();
  });

  test("clicking a mistake opens one box under it, with its words to edit and the accented letters", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page);
    await mistake(page, ELEVEN[3].original).click();
    await expect(fixBox(page)).toHaveCount(1);
    await expect(fixBox(page)).toContainText(ELEVEN[3].explanation!);
    await expect(rewrite(page, ELEVEN[3].original)).toHaveValue(ELEVEN[3].original);
    await expect(rewrite(page, ELEVEN[3].original)).toBeFocused();
    const m = (await mistake(page, ELEVEN[3].original).boundingBox())!;
    const b = (await fixBox(page).boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(m.y + m.height - 1);
    expect(b.y - (m.y + m.height)).toBeLessThan(40);
    await rewrite(page, ELEVEN[3].original).press("End");
    await fixBox(page).getByRole("button", { name: "ñ", exact: true }).click();
    await expect(rewrite(page, ELEVEN[3].original)).toHaveValue(`${ELEVEN[3].original}ñ`);
    await mistake(page, ELEVEN[5].original).click();
    await expect(fixBox(page)).toHaveCount(1);
    await expect(fixBox(page)).toContainText(ELEVEN[5].explanation!);
    await context.close();
  });

  test("Tab opens the next red mistake and Escape closes the box", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, fixedAt([1]));
    await mistake(page, ELEVEN[0].original).click();
    await page.keyboard.press("Tab");
    await expect(rewrite(page, ELEVEN[2].original)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(fixBox(page)).toHaveCount(0);
    await context.close();
  });

  test("a right fix turns green in the text by itself, counts down and moves on", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await open(page);
    const sent = await routeFixes(page, () => pending(piece, fixedAt([0])));
    await mistake(page, ELEVEN[0].original).click();
    await rewrite(page, ELEVEN[0].original).fill(ELEVEN[0].corrected!);
    await expect(page.getByText("Corrections to do: 10")).toBeVisible();
    expect(sent[0]).toEqual({ rewrites: [{ index: 0, text: ELEVEN[0].corrected }], quiet: true });
    await expect(page.locator("mark.bg-good-soft", { hasText: ELEVEN[0].corrected! })).toBeVisible();
    await expect(mistake(page, ELEVEN[0].original)).toHaveCount(0);
    await expect(rewrite(page, ELEVEN[1].original)).toBeFocused();
    await context.close();
  });

  test("a wrong fix stays red with no warning, and the same text isn't sent twice", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await open(page);
    const sent = await routeFixes(page, (b) => pending(piece, fixedAt([], { 0: { fixed: false, attempts: 0, rewrite: b.rewrites[0].text } })));
    await mistake(page, ELEVEN[0].original).click();
    await rewrite(page, ELEVEN[0].original).fill("palabra0 peor");
    await expect.poll(() => sent.length).toBe(1);
    await page.waitForTimeout(2000);
    expect(sent).toHaveLength(1);
    await expect(fixBox(page)).not.toContainText("Not quite");
    await expect(rewrite(page, ELEVEN[0].original)).toHaveValue("palabra0 peor");
    await expect(page.getByText("Corrections to do: 11")).toBeVisible();
    await context.close();
  });

  test("a typed fix not yet accepted is still there when I come back", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, fixedAt([], { 2: { fixed: false, attempts: 0, rewrite: "palabra2 casi" } }));
    await mistake(page, ELEVEN[2].original).click();
    await expect(rewrite(page, ELEVEN[2].original)).toHaveValue("palabra2 casi");
    await context.close();
  });

  test("Check reviews only the open mistake and shows its answer when it is wrong", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await open(page);
    const sent = await routeFixes(page, (b) => pending(piece, fixedAt([], Object.fromEntries(
      b.rewrites.map((r) => [r.index, { fixed: false, attempts: b.quiet ? 0 : 1, rewrite: r.text, checked: b.quiet ? undefined : r.text }])))));
    for (const i of [0, 1]) {
      await mistake(page, ELEVEN[i].original).click();
      await rewrite(page, ELEVEN[i].original).fill(`palabra${i} peor`);
    }
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0]).toEqual({ rewrites: [{ index: 0, text: "palabra0 peor" }], quiet: true });
    await fixBox(page).getByRole("button", { name: "Check" }).click();
    await expect(fixBox(page)).toContainText("palabra1 mala → palabra1 buena");
    expect(sent.filter((s) => !s.quiet)).toEqual([{ rewrites: [{ index: 1, text: "palabra1 peor" }] }]);
    await mistake(page, ELEVEN[0].original).click();
    await expect(fixBox(page)).not.toContainText("palabra0 buena");
    await context.close();
  });

  test("when the last mistake turns green Continue shows the finished piece", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await open(page, fixedAt([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));
    const done = finished(piece, CONTENT);
    await routeFixes(page, () => ({ ...done, fixes: fixedAt(ELEVEN.map((_, i) => i)), grade: { ...done.grade!, corrections: ELEVEN } }));
    await mistake(page, ELEVEN[10].original).click();
    await rewrite(page, ELEVEN[10].original).fill(ELEVEN[10].corrected!);
    await expect(page.locator("mark.bg-good-soft")).toHaveCount(11);
    await expect(page.getByText("Corrections to do: 0")).toBeVisible();
    const all = page.getByRole("region", { name: "Your text" });
    await expect(page.getByRole("button", { name: /^(Finish|Check)$/ })).toHaveCount(0);
    await page.waitForTimeout(2000);
    await expect(all).toHaveCount(0);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(all).toContainText("11 mistakes fixed. Click one to see what you first wrote.");
    await expect(all.locator("mark").getByRole("button")).toHaveCount(11);
    await context.close();
  });

  test("a mistake not found in the text is listed under it and opens the same box", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const odd: WritingCorrection[] = [...ELEVEN.slice(0, 10), { original: "no aparece", corrected: "no aparecía", explanation: "Use the imperfect." }];
    await open(page, none(), odd);
    const also = page.getByRole("button", { name: "Also fix: “no aparece”" });
    await expect(also).toBeVisible();
    await also.click();
    await expect(fixBox(page)).toContainText("Use the imperfect.");
    await expect(rewrite(page, "no aparece")).toHaveValue("no aparece");
    await context.close();
  });

  test("on a phone the box fits the screen and the field has the cursor", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.setViewportSize({ width: 390, height: 800 });
    await open(page);
    await mistake(page, ELEVEN[4].original).click();
    await expect(rewrite(page, ELEVEN[4].original)).toBeFocused();
    const b = (await fixBox(page).boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await context.close();
  });
});
