import { expect, test, type Locator, type Page } from "@playwright/test";
import type { WritingFix, WritingPiece } from "../lib/writing-types";
import { MISTAKES, correcting, finished, startPiece, writingLearner } from "./writing-helpers";
import { fixBox, mistake, openMistake, rewrite } from "./writing-inline-helpers";

const CONTENT = "Ayer comí. Tengo la perro en casa. Luego yo soy ido al mar.";
const untouched: WritingFix = { fixed: false, attempts: 0 };
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const own: WritingFix = { fixed: true, attempts: 0, rewrite: "un perro", own: true };

async function open(page: Page, first: (t: WritingPiece) => WritingPiece, reply: (t: WritingPiece) => WritingPiece) {
  const t = await startPiece(page, "topic");
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [first(t)] }));
  await page.route(/\/api\/writing\/tests\/\d+\/(fixes|retries)/, (route) => route.fulfill({ json: reply(t) }));
  await page.goto("/writing");
}

const start = (...fixes: WritingFix[]) => (t: WritingPiece) => correcting(t, CONTENT, fixes);

test("the last explanation stays until Continue, which Enter presses", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  await open(page, start({ fixed: true, attempts: 0, rewrite: "el perro" }, untouched), (t) => ({
    ...finished(t, CONTENT), fixes: [{ fixed: true, attempts: 0 }, { fixed: true, attempts: 0, rewrite: "yo hé ido", accents: true }],
  }));
  await (await openMistake(page, "yo soy ido")).fill("yo hé ido");
  await page.keyboard.press("Enter");
  const said = page.getByRole("status").filter({ hasText: "Right. Watch the accents: yo he ido Use haber for the perfect." });
  await expect(said).toBeVisible();
  await expect(button(page, "Continue")).toBeFocused();
  await page.waitForTimeout(2500);
  await expect(said).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Your text" })).toBeVisible();
  await context.close();
});

test("my own accepted wording stays in my text, with the correction beside it", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  await open(page, start(untouched, { fixed: true, attempts: 0, rewrite: "yo he ido" }), (t) => ({
    ...finished(t, CONTENT), fixes: [own, { fixed: true, attempts: 0, rewrite: "yo he ido" }],
  }));
  await (await openMistake(page, "la perro")).fill("un perro");
  await button(page, "Check").click();
  await expect(page.locator("mark.bg-good-soft")).toHaveText(["un perro", "yo he ido"]);
  await expect(page.getByRole("status").filter({ hasText: "Also: el perro" })).toHaveText("un perro. Also: el perro. Perro is masculine.");
  await button(page, "Continue").click();
  const text = page.getByRole("region", { name: "Your text" });
  await expect(text).toContainText("Tengo un perro en casa.");
  await text.getByRole("button", { name: "un perro" }).click();
  await expect(page.getByTestId("fix")).toContainText("la perro → un perro");
  await expect(page.getByTestId("fix")).toContainText("Also: el perro");
  await text.getByRole("button", { name: "yo he ido" }).click();
  await expect(page.getByTestId("fix")).not.toContainText("Also");
  await context.close();
});

test("a wrong answer from memory shows what I typed, and the answer in green", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  await open(page, (t) => {
    const base = correcting(t, CONTENT, [{ fixed: true, attempts: 1 }, { fixed: true, attempts: 0 }]);
    return { ...base, retry: [0], grade: { ...base.grade!, corrections: [{ original: "la perro" }, MISTAKES[1]] } };
  }, (t) => ({ ...finished(t, CONTENT), fixes: [{ fixed: true, attempts: 1, retry: "missed" }, { fixed: true, attempts: 0 }] }));
  await page.getByRole("textbox", { name: "Your answer" }).fill("los perro");
  await page.keyboard.press("Enter");
  const typed = page.getByText("You typed: los perro");
  const answer = page.getByTestId("gap").locator("mark");
  await expect(typed).toBeVisible();
  await expect(answer).toHaveText("el perro");
  await expect(answer).toHaveClass(/bg-good-soft/);
  expect((await typed.boundingBox())!.y).toBeLessThan((await answer.boundingBox())!.y);
  await context.close();
});

const LONG = `Hoy es lunes. ${"Me gusta mucho leer en casa por la tarde. ".repeat(4)}Tengo la perro. ${"Después cenamos juntos en la cocina. ".repeat(8)}Luego yo soy ido.`;

async function clear(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!;
  const top = (await page.getByRole("banner").boundingBox())!;
  const nav = page.getByRole("navigation").filter({ hasText: "Library" }).last();
  const bar = (page.viewportSize()!.width < 768 ? await nav.boundingBox() : null)?.y ?? page.viewportSize()!.height;
  return box.y >= top.y + top.height && box.y + box.height <= bar;
}

const putAtBottom = (page: Page, word: string) => mistake(page, word).evaluate((el) => el.scrollIntoView({ block: "end" }));

for (const size of [{ width: 1280, height: 720 }, { width: 390, height: 800 }]) {
  test(`the whole box is on screen however it opens (${size.width} wide)`, async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.setViewportSize(size);
    let now: WritingFix[] = [untouched, untouched];
    await open(page, (t) => correcting(t, LONG, now), (t) => correcting(t, LONG, now));
    const check = fixBox(page).getByRole("button", { name: "Check", exact: true });
    await putAtBottom(page, "la perro");
    await mistake(page, "la perro").evaluate((el) => (el as HTMLElement).click());
    await expect.poll(() => clear(page, check)).toBe(true);
    await expect.poll(() => clear(page, mistake(page, "la perro"))).toBe(true);

    now = [{ fixed: false, attempts: 1, rewrite: "los perro" }, untouched];
    await rewrite(page, "la perro").fill("los perro");
    await check.click();
    await expect(fixBox(page).getByTestId("answer")).toBeVisible();
    await expect.poll(() => clear(page, check)).toBe(true);

    now = [{ fixed: true, attempts: 1, rewrite: "el perro" }, untouched];
    await rewrite(page, "la perro").fill("el perro");
    await expect(rewrite(page, "yo soy ido")).toBeFocused();
    await expect.poll(() => clear(page, check)).toBe(true);

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await context.close();
  });
}
