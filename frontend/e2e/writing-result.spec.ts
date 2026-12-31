import { expect, test } from "@playwright/test";
import { answerFor, writingLearner, results, startPiece } from "./writing-helpers";
import { firstTry, handIn, improveButton, marked, missed, open, part, revisionBox, routeSuggestions, rubric, scores, TIPS, yourText } from "./writing-improve-helpers";

test.describe("passing with a revision", () => {
  test("a missed piece passes after revision, and says so everywhere", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, missed(t));
    await routeSuggestions(page, state, { grammar: TIPS.grammar });
    await page.route("**/revision", (route) => {
      const { content } = route.request().postDataJSON() as { content: string };
      state.piece = {
        ...state.piece, status: "finished", passed: true, revisedPoints: 17,
        improve: { suggestions: {}, passReasons: [], revision: { content, wordCount: 60, at: new Date().toISOString(), grade: { ...state.piece.grade!, rubric: rubric(5, 4, 4, 4), corrections: [] } } },
      };
      return route.fulfill({ json: state.piece });
    });
    await page.goto("/writing");
    await revisionBox(page).fill(`${answerFor(t)} casa`);
    await handIn(page).click();
    await expect(page.getByTestId("writing-pass")).toHaveText("Passed after revision: 15 → 17, counts towards “Introduce yourself”");
    await results(page).click();
    await expect(page.getByRole("region", { name: "Past writing" })).toContainText(/first try 15.*Passed.*17\/20/);
    await context.close();
  });

  test("a revision that still misses says why and can be revised again", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const piece = missed(t);
    const state = await open(page, {
      ...piece, status: "finished",
      improve: { suggestions: {}, passReasons: ["vocabulary needs at least 4 / 5"], revision: { content: "otra vez", wordCount: 2, at: new Date().toISOString(), grade: { ...piece.grade!, rubric: rubric(5, 4, 3, 4), corrections: [] } } },
    });
    await routeSuggestions(page, state, TIPS);
    await page.goto(`/writing?piece=${t.id}`);
    await expect(page.getByTestId("writing-pass")).toHaveText("Not a pass yet: vocabulary needs at least 4 / 5");
    await page.getByRole("button", { name: "Revise again" }).click();
    await expect(revisionBox(page)).toHaveValue("otra vez");
    await context.close();
  });
});

test("after a revision the parts to improve and their suggestions are the revision's", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "topic");
  const state = await open(page, marked(t, [5, 4, 4, 4], { improve: { suggestions: { grammar: TIPS.grammar, vocabulary: TIPS.vocabulary, coherence: [] } } }));
  await routeSuggestions(page, state, { vocabulary: [{ advice: "Name the toy." }] });
  await page.route("**/revision", (route) => {
    const { content } = route.request().postDataJSON() as { content: string };
    const grade = { ...state.piece.grade!, rubric: rubric(5, 5, 3, 4).map((r) => ({ ...r, comment: `Revised ${r.criterion}.` })), corrections: [] };
    state.piece = { ...state.piece, improve: { suggestions: {}, passReasons: ["vocabulary needs at least 4 / 5"], revision: { content, wordCount: 60, at: new Date().toISOString(), grade } } };
    return route.fulfill({ json: state.piece });
  });
  await page.goto(`/writing?piece=${t.id}`);
  await expect(part(page, "Vocabulary").getByText("Say what the dog eats.")).toBeVisible();
  expect(state.suggestionCalls).toBe(0);
  await page.getByRole("button", { name: "Revise my writing" }).click();
  await revisionBox(page).fill(`${answerFor(t)} normalmente`);
  await handIn(page).click();

  await expect(scores(page).nth(2)).toContainText("Revised vocabulary.");
  await expect(page.getByText("Say what the dog eats.")).toHaveCount(0);
  await expect(improveButton(page, "Grammar")).toHaveCount(0);
  await expect(page.getByText("Your first try: 17 / 20")).toBeVisible();
  const first = await firstTry(page);
  await expect(first).toContainText("About vocabulary.");
  await expect(first.getByRole("button", { name: /^Improve this/ })).toHaveCount(0);

  await expect(scores(page).nth(2)).toContainText("Name the toy.");
  expect(state.suggestionCalls).toBe(1);
  await page.getByRole("button", { name: "Revise again" }).click();
  await expect(revisionBox(page)).toHaveValue(`${answerFor(t)} normalmente`);
  await context.close();
});

test("the result shows one version: the latest text once, its mistakes in place, the rest folded", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "topic");
  const piece = missed(t);
  const tips = [{ original: "muy bueno", better: "buenísimo", explanation: "More natural here." }];
  const corrections = [{ original: "la perro", corrected: "el perro", explanation: "Gender.", missed: true }, { original: "no aparece", corrected: "no aparecía", explanation: "Imperfect." }];
  const state = await open(page, {
    ...piece, status: "finished",
    improve: {
      suggestions: {}, passReasons: ["grammar needs at least 4 / 5", "coherence needs at least 4 / 5", "this is an A1 topic"],
      revision: { content: "Tengo la perro.", wordCount: 3, at: new Date().toISOString(), grade: { ...piece.grade!, rubric: rubric(5, 3, 4, 3), corrections, tips } },
    },
  });
  await routeSuggestions(page, state, TIPS);
  await page.goto(`/writing?piece=${t.id}`);
  await expect(page.getByTestId("writing-pass")).toHaveText("Not a pass yet: every part needs at least 4 / 5; this is an A1 topic");
  await expect(page.getByTestId("writing-score")).toHaveCount(1);
  await expect(page.getByText("Tengo la perro.")).toHaveCount(1);
  await expect(page.getByText(answerFor(t))).toHaveCount(0);
  const list = (await page.getByRole("list", { name: "Scores" }).boundingBox())!;
  const again = (await page.getByRole("button", { name: "Revise again" }).boundingBox())!;
  expect(again.y - (list.y + list.height)).toBeGreaterThan(0);
  expect(again.y - (list.y + list.height)).toBeLessThan(40);

  const fix = page.getByTestId("fix");
  await expect(fix).toHaveCount(0);
  await yourText(page).getByRole("button", { name: "la perro" }).click();
  await expect(fix).toContainText("la perro → el perro");
  await expect(fix).toContainText("Gender.");
  await expect(fix).toContainText("Missed last time");
  await expect(yourText(page)).toContainText("2 mistakes, 1 of them missed last time. Click one to see the fix.");
  await yourText(page).getByRole("button", { name: /no aparece/ }).click();
  await expect(fix).toContainText("no aparecía");
  await expect(fix).not.toContainText("Missed last time");
  await yourText(page).getByRole("button", { name: /no aparece/ }).click();
  await expect(fix).toHaveCount(0);

  await expect(part(page, "Vocabulary").getByText("buenísimo")).toBeVisible();
  await expect(page.getByText("buenísimo")).toHaveCount(1);
  await expect(page.getByText(/^Tips/)).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 800 });
  const grammar = scores(page).nth(1);
  const name = (await grammar.getByText("Grammar", { exact: true }).boundingBox())!;
  const improve = (await improveButton(page, "Grammar").boundingBox())!;
  expect(Math.abs(improve.y - name.y)).toBeLessThan(10);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await context.close();
});
