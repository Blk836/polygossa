import { expect, test, type Page } from "@playwright/test";
import type { WritingFix, WritingPiece } from "../lib/writing-types";
import { MISTAKES, contrast, correcting, finished, startPiece, writingLearner } from "./writing-helpers";
import { fixBox, mistake, openMistake, rewrite } from "./writing-inline-helpers";

const CONTENT = "Ayer comí. Tengo la perro en casa. Luego yo soy ido al mar.";
const untouched: WritingFix = { fixed: false, attempts: 0 };
const again = (page: Page) => page.getByRole("region", { name: "Try these again" });
const answerBox = (page: Page) => page.getByRole("textbox", { name: "Your answer" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

type Call = { path: string; body: Record<string, unknown> };

async function open(page: Page, first: (t: WritingPiece) => WritingPiece, reply: (call: Call, t: WritingPiece) => WritingPiece) {
  const t = await startPiece(page, "topic");
  const calls: Call[] = [];
  let now = first(t);
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [now] }));
  await page.route(/\/api\/writing\/tests\/\d+\/(fixes|retries)/, async (route) => {
    const call = { path: route.request().url().replace(/.*\/tests\/\d+\//, ""), body: route.request().postDataJSON() as Record<string, unknown> };
    calls.push(call);
    now = reply(call, t);
    await route.fulfill({ json: now });
  });
  await page.goto("/writing");
  return calls;
}

const start = (...fixes: WritingFix[]) => (t: WritingPiece) => correcting(t, CONTENT, fixes.length ? fixes : [untouched, untouched]);
const loud = (calls: Call[]) => calls.filter((c) => !c.body.quiet);

function retrying(t: WritingPiece, retry: number[], results: WritingFix["retry"][] = []): WritingPiece {
  const fixes = MISTAKES.map((_, i): WritingFix => ({ fixed: true, attempts: 1, retry: results[i] }));
  const base = correcting(t, CONTENT, fixes);
  const corrections = MISTAKES.map((m, i) => (retry.includes(i) ? { original: m.original } : m));
  return { ...base, retry, grade: { ...base.grade!, corrections } };
}

test.describe("one try, then the answer", () => {
  test("I don't know shows the answer at once, and typing it moves on to the next mistake", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const calls = await open(page, start(), (c, t) => correcting(t, CONTENT,
      [c.path === "fixes" ? { fixed: true, attempts: 1, rewrite: "el perro" } : { fixed: false, attempts: 1 }, untouched]));
    const field = await openMistake(page, "la perro");
    await expect(fixBox(page)).not.toContainText("el perro");
    await button(page, "I don't know").click();
    await expect(fixBox(page).getByTestId("answer")).toContainText("la perro → el perro");
    await expect(fixBox(page)).toContainText("Perro is masculine.");
    await expect(button(page, "I don't know")).toHaveCount(0);
    expect(calls[0].path).toBe("fixes/0/answer");
    await expect(field).toBeFocused();
    await field.fill("el perro");
    await expect(rewrite(page, "yo soy ido")).toBeFocused();
    await expect(page.locator("mark.bg-good-soft", { hasText: "el perro" })).toBeVisible();
    await context.close();
  });

  test("Enter checks the open mistake, keeps the cursor, and shows what was right and wrong", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const calls = await open(page, start(), (c, t) => correcting(t, CONTENT, [untouched, c.body.quiet ? untouched
      : { fixed: false, attempts: 1, rewrite: "yo he ida", checked: "yo he ida", marks: [{ start: 6, end: 9 }] }]));
    const field = await openMistake(page, "yo soy ido");
    await field.fill("yo he ida");
    await page.keyboard.press("Enter");
    await expect(fixBox(page)).toContainText("yo soy ido → yo he ido");
    expect(loud(calls)).toEqual([{ path: "fixes", body: { rewrites: [{ index: 1, text: "yo he ida" }] } }]);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("yo he ida");
    await expect(fixBox(page).locator("mark")).toHaveText(["ida"]);
    await expect(fixBox(page).locator("[data-right]").first()).toHaveText("yo he ");
    await context.close();
  });

  test("checking unchanged words asks me to change them, and nothing is sent", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const calls = await open(page, start(), (_, t) => start()(t));
    const field = await openMistake(page, "la perro");
    await button(page, "Check").click();
    await expect(fixBox(page).getByRole("status")).toContainText("Change the words first");
    await expect(field).toBeFocused();
    expect(calls).toEqual([]);
    await context.close();
  });

  test("Escape closes the box even right after pressing Check", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, start(), (_, t) => start({ fixed: false, attempts: 1, rewrite: "un perro" }, untouched)(t));
    await (await openMistake(page, "la perro")).fill("un perro");
    await button(page, "Check").click();
    await expect(fixBox(page).getByTestId("answer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(fixBox(page)).toHaveCount(0);
    await context.close();
  });

  test("when the AI is down my words stay and I don't know still works", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, start(), (c, t) => c.path === "fixes"
      ? { ...start({ ...untouched, rewrite: "un perro" }, untouched)(t), checkError: "The AI service is unavailable right now" }
      : start({ fixed: false, attempts: 1, rewrite: "un perro" }, untouched)(t));
    const field = await openMistake(page, "la perro");
    await field.fill("un perro");
    await button(page, "Check").click();
    await expect(fixBox(page)).toContainText("The AI service is unavailable right now");
    await expect(field).toHaveValue("un perro");
    await button(page, "I don't know").click();
    await expect(fixBox(page)).toContainText("la perro → el perro");
    await context.close();
  });

  test("a right fix without its accents passes and says to watch them", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, start(), (_, t) => start({ fixed: true, attempts: 0, rewrite: "el pérro", accents: true }, untouched)(t));
    await (await openMistake(page, "la perro")).fill("el pérro");
    await button(page, "Check").click();
    await expect(page.getByRole("status").filter({ hasText: "Right. Watch the accents: el perro" })).toBeVisible();
    await expect(page.locator("mark.bg-good-soft")).toHaveText(["el perro"]);
    await context.close();
  });

  for (const theme of ["light", "dark"] as const) {
    test(`red and green words are readable (${theme})`, async ({ browser }) => {
      const { context, page } = await writingLearner(browser);
      await page.emulateMedia({ colorScheme: theme });
      await open(page, start({ fixed: true, attempts: 0, rewrite: "el perro" }, untouched), (_, t) => start()(t));
      expect(await contrast(page.locator("mark", { hasText: "el perro" }))).toBeGreaterThanOrEqual(4.5);
      expect(await contrast(mistake(page, "yo soy ido"))).toBeGreaterThanOrEqual(4.5);
      await context.close();
    });
  }
});

test.describe("shown mistakes come back once", () => {
  test("each comes back in its sentence without the answer; a miss shows it and Next moves on", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const calls = await open(page, (t) => retrying(t, [0, 1]), (c, t) => c.body.index === 0
      ? retrying(t, [1], ["right"]) : { ...finished(t, CONTENT), fixes: [{ fixed: true, attempts: 1, retry: "right" }, { fixed: true, attempts: 1, retry: "missed" }] });
    await expect(again(page).getByRole("heading")).toHaveText("Try these again: 2");
    await expect(page.getByTestId("gap")).toContainText("Tengo");
    await expect(page.getByTestId("gap")).toContainText("en casa.");
    await expect(page.getByTestId("gap")).not.toContainText("Ayer");
    await expect(again(page)).toContainText("You first wrote: la perro");
    await expect(again(page)).not.toContainText("el perro");
    await answerBox(page).fill("el perro");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("gap").locator("mark")).toHaveText("el perro");
    await expect(again(page).getByRole("heading")).toHaveText("Try these again: 1");
    await expect(answerBox(page)).toBeFocused();
    await expect(answerBox(page)).toHaveValue("");
    await answerBox(page).fill("yo he");
    await button(page, "I don't know").click();
    await expect(again(page).getByTestId("answer")).toContainText("yo soy ido → yo he ido");
    await expect(again(page)).not.toContainText("You typed");
    await expect(again(page)).toContainText("Use haber for the perfect.");
    await button(page, "Next").click();
    await expect(page.getByRole("region", { name: "Your text" })).toBeVisible();
    expect(calls).toEqual([{ path: "retries", body: { index: 0, text: "el perro" } }, { path: "retries", body: { index: 1 } }]);
    await context.close();
  });

  test("the retry starts after the last mistake turns green, and what is left survives leaving", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page, start({ fixed: true, attempts: 1, rewrite: "el perro" }, { fixed: false, attempts: 1 }),
      (c, t) => (c.path === "retries" ? retrying(t, [1], ["right"]) : retrying(t, [0, 1])));
    await (await openMistake(page, "yo soy ido")).fill("yo he ido");
    await button(page, "Continue").click();
    await expect(again(page).getByRole("heading")).toHaveText("Try these again: 2");
    await answerBox(page).fill("el perro");
    await button(page, "Check").click();
    await expect(again(page).getByRole("heading")).toHaveText("Try these again: 1");
    await page.reload();
    await expect(again(page).getByRole("heading")).toHaveText("Try these again: 1");
    await expect(again(page)).toContainText("You first wrote: yo soy ido");
    await context.close();
  });

  test("Skip goes straight to the result, on a phone too", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.setViewportSize({ width: 375, height: 800 });
    const calls = await open(page, (t) => retrying(t, [0]), (_, t) => finished(t, CONTENT));
    await expect(answerBox(page)).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await button(page, "Skip").click();
    await expect(page.getByRole("region", { name: "Your text" })).toBeVisible();
    expect(calls[0].path).toBe("retries/skip");
    await context.close();
  });
});

test("a finished piece shows my fixes in green, and what I wrote on request", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "topic");
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [finished(t, CONTENT)] }));
  await page.route(`**/api/writing/tests/${t.id}`, (route) => route.fulfill({ json: finished(t, CONTENT) }));
  await page.goto(`/writing?piece=${t.id}`);
  const text = page.getByRole("region", { name: "Your text" });
  await expect(text).toContainText("Tengo el perro en casa. Luego yo he ido al mar.");
  await expect(text.locator("mark.bg-good-soft")).toHaveCount(2);
  await expect(text.locator("mark.bg-bad-soft")).toHaveCount(0);
  await text.getByRole("button", { name: "el perro" }).click();
  await expect(page.getByTestId("fix")).toContainText("la perro → el perro");
  await expect(page.getByTestId("fix")).toContainText("Perro is masculine.");
  await button(page, "What I wrote").click();
  await expect(text).toContainText("Tengo la perro en casa. Luego yo soy ido al mar.");
  await expect(text.locator("mark.bg-bad-soft")).toHaveCount(2);
  await button(page, "What I wrote").click();
  await expect(text.locator("mark.bg-good-soft")).toHaveCount(2);
  await context.close();
});
