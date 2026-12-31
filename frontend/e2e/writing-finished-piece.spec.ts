import { expect, test, type Locator, type Page } from "@playwright/test";
import { results, startPiece, writingLearner } from "./writing-helpers";
import { improveButton, marked, open, part, revisionBox, routeSuggestions, scores, TIPS, yourText } from "./writing-improve-helpers";

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("the finished piece", () => {
  const show = async (page: Page, given: [number, number, number, number], found: Record<string, { advice: string }[]> = {}, comment?: string) => {
    const t = await startPiece(page, "topic");
    const piece = marked(t, given, { improve: { suggestions: {} } });
    piece.grade!.tips = [{ original: "muy bueno", better: "buenísimo", explanation: "More natural here.", part: "vocabulary" }];
    if (comment) piece.grade!.rubric[0].comment = comment;
    const state = await open(page, piece);
    await routeSuggestions(page, state, found);
    await page.goto(`/writing?piece=${t.id}`);
    await expect(page.getByTestId("writing-score")).toBeVisible();
  };

  test("my text comes right after the score, before the score for each part", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await show(page, [5, 5, 5, 5]);
    const ys = [];
    for (const l of [page.getByRole("heading", { name: "Meeting a new classmate" }), page.getByRole("region", { name: "Result" }), yourText(page), page.getByRole("list", { name: "Scores" }), results(page)]) {
      ys.push((await l.boundingBox())!.y);
    }
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    await context.close();
  });

  test("an optional tip on a full score starts closed, and no suggestions link shows", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await show(page, [5, 5, 5, 5]);
    await expect(page.getByText("buenísimo")).toHaveCount(0);
    await scores(page).nth(2).getByRole("button", { name: "See 1 optional tip" }).click();
    await expect(page.getByText("buenísimo")).toBeVisible();
    await expect(page.getByRole("button", { name: /\d suggestions?/ })).toHaveCount(0);
    await context.close();
  });

  test("the score links down to my suggestions, and revising opens right under them", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.setViewportSize({ width: 390, height: 700 });
    await show(page, [5, 4, 4, 5], { grammar: [{ advice: "Check your genders." }], vocabulary: TIPS.vocabulary });
    await expect(part(page, "Grammar")).toBeVisible();
    await page.getByRole("region", { name: "Result" }).getByRole("button", { name: "3 suggestions" }).click();
    await expect(page.getByText("Check your genders.")).toBeInViewport();
    await expect.poll(async () => {
      const row = (await scores(page).nth(1).boundingBox())!;
      const header = (await page.getByRole("banner").boundingBox())!;
      return row.y - (header.y + header.height);
    }).toBeGreaterThanOrEqual(0);
    await page.getByRole("button", { name: "Revise my writing" }).click();
    await expect(revisionBox(page)).toBeInViewport();
    await expect(page.getByText("Check your genders.")).toBeVisible();
    await expect(improveButton(page, "Grammar")).toHaveAttribute("aria-expanded", "true");
    const list = (await page.getByRole("list", { name: "Scores" }).boundingBox())!;
    const box = (await page.getByRole("region", { name: "Revise your writing" }).boundingBox())!;
    expect(box.y - (list.y + list.height)).toBeLessThan(30);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await context.close();
  });

  test("a long comment leaves the bars beside the part's name", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await show(page, [5, 5, 5, 5], {}, "You said where you are and what there is to see. ".repeat(6));
    const row = scores(page).first();
    expect((await row.boundingBox())!.height).toBeGreaterThan(70);
    const middle = async (l: Locator) => { const b = (await l.boundingBox())!; return b.y + b.height / 2; };
    expect(Math.abs((await middle(row.locator("[aria-hidden]").first())) - (await middle(row.getByText("Task", { exact: true }))))).toBeLessThanOrEqual(3);
    await context.close();
  });
});
