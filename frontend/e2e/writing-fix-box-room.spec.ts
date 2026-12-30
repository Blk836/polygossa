import { expect, test, type Page } from "@playwright/test";
import type { WritingCorrection, WritingFix } from "../lib/writing-types";
import { correcting, writingLearner, startPiece } from "./writing-helpers";
import { fixBox, mistake } from "./writing-inline-helpers";

const LAST: WritingCorrection = { original: "la perro", corrected: "el perro", explanation: "Perro is masculine." };
const CONTENT = `Ayer fui al parque y jugué con la perro. ${"Después volvimos a casa con mi hermana y cenamos. ".repeat(12)}Fin.`;

async function open(page: Page, mistakeShape: WritingCorrection, fix: WritingFix) {
  const piece = await startPiece(page, "topic");
  const base = { ...correcting(piece, CONTENT), fixes: [fix] };
  const pending = { ...base, correctionsLeft: 1, grade: { ...base.grade!, corrections: [{ ...mistakeShape, corrected: fix.attempts ? mistakeShape.corrected : null }] } };
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [pending] }));
  await page.goto("/writing");
  await expect(page.getByText("Corrections to do: 1")).toBeVisible();
}

const essay = (page: Page) => page.getByRole("region", { name: "Your corrections" }).getByText(/^\. Después/);

async function gaps(page: Page) {
  const box = (await fixBox(page).boundingBox())!;
  const lines = await essay(page).evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].map((r) => ({ top: r.top, bottom: r.bottom }));
  });
  const covered = lines.filter((l) => l.bottom > box.y + 2 && l.top < box.y + box.height - 2);
  const below = lines.filter((l) => l.top >= box.y + box.height - 2);
  return { covered: covered.length, below: below.length, gap: Math.min(...below.map((l) => l.top)) - (box.y + box.height) };
}

test.describe("the room kept for an open fix box", () => {
  test("the lines after the mistake move down under the box", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, LAST, { fixed: false, attempts: 0 });
    await mistake(page, LAST.original).click();
    await expect.poll(() => gaps(page)).toMatchObject({ covered: 0 });
    const { below, gap } = await gaps(page);
    expect(below).toBeGreaterThan(0);
    expect(gap).toBeLessThanOrEqual(32);
    await context.close();
  });

  test("a tall box on a narrow phone covers nothing and doesn't scroll sideways", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.setViewportSize({ width: 340, height: 800 });
    const long: WritingCorrection = {
      ...LAST,
      explanation: "Perro is a masculine noun, so the article before it has to be masculine too: el, not la. The same goes for un and una, and for any adjective that describes it.",
    };
    await open(page, long, { fixed: false, attempts: 1 });
    await mistake(page, LAST.original).click();
    await expect(fixBox(page)).toContainText("la perro → el perro");
    const accents = fixBox(page).getByRole("group", { name: "Accented letters" });
    const firstKey = (await accents.getByRole("button").first().boundingBox())!;
    const lastKey = (await accents.getByRole("button").last().boundingBox())!;
    expect(lastKey.y).toBeGreaterThan(firstKey.y);
    await expect.poll(() => gaps(page)).toMatchObject({ covered: 0 });
    await fixBox(page).getByRole("button", { name: "Check" }).click({ trial: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(340);
    await context.close();
  });

  test("closing the box gives the room back", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, LAST, { fixed: false, attempts: 0 });
    const height = async () => (await essay(page).evaluate((el) => el.parentElement!.offsetHeight));
    const before = await height();
    await mistake(page, LAST.original).click();
    await expect.poll(height).toBeGreaterThan(before + 100);
    await page.keyboard.press("Escape");
    await expect(fixBox(page)).toHaveCount(0);
    expect(await height()).toBe(before);
    await context.close();
  });
});
