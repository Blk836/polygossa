import { expect, test } from "@playwright/test";
import type { WritingPiece } from "../lib/writing-types";
import { answerFor, correcting, holdSubmit, resultsOutline, startPiece, startTopic, submitButton, writingBox, writingLearner } from "./writing-helpers";
import { marked, missed, open, part, revisionBox, routeSuggestions, rubric, scores, strengthen } from "./writing-improve-helpers";

const FOUND = {
  task: [{ advice: "Add a time." }],
  grammar: [{ quote: "la perro", advice: "Check your genders." }],
  vocabulary: [{ quote: "come", advice: "Name the meal." }],
  coherence: [{ quote: "la perro come", advice: "Link this to the next sentence." }],
};
const TEXT = "la perro come. yo soy ido.";
const TIP = { original: "muy bueno", better: "buenísimo", explanation: "More natural here.", part: "coherence" };

function stuck(t: WritingPiece, fixed: boolean): WritingPiece {
  const base = correcting(t, TEXT, [0, 1].map(() => ({ fixed, attempts: 0 })));
  return {
    ...base, status: fixed ? "strengthening" : "correcting", points: 15, outOf: 20, passed: false, passReasons: ["grammar needs at least 4 / 5"],
    improve: { required: ["grammar"], suggestions: FOUND }, grade: { ...base.grade!, rubric: rubric(4, 3, 4, 4), tips: [TIP] },
  };
}

test("every part keeps its suggestions when I revise, the needed one first, with what I fixed shown as fixed", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const state = await open(page, stuck(await startPiece(page, "topic"), true));
  await routeSuggestions(page, state, {});
  await page.goto("/writing");
  const groups = strengthen(page).getByRole("group");
  await expect(groups).toHaveCount(4);
  await expect(groups.first()).toHaveAccessibleName("Suggestions for Grammar");
  await expect(groups.first()).toContainText("Needed to pass");
  await expect(strengthen(page).getByText("Needed to pass")).toHaveCount(1);
  await expect(part(page, "Grammar")).toContainText("la perro → el perro");
  await expect(part(page, "Grammar")).toContainText("You've fixed these. Watch for them in anything new you write.");
  await expect(part(page, "Task")).toContainText("Add a time.");
  await expect(part(page, "Vocabulary")).toContainText("Name the meal.");
  await expect(part(page, "Coherence")).toContainText("“el perro come”");
  await expect(part(page, "Coherence")).toContainText("muy bueno → buenísimo");
  await expect(part(page, "Coherence")).toContainText("Optional");
  await expect(page.getByText("Strong", { exact: true })).toHaveCount(0);
  await expect(revisionBox(page)).toBeVisible();
  expect(state.suggestionCalls).toBe(0);
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await context.close();
});

test("only the mistakes I fixed are called fixed, below any other grammar suggestion", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const piece = stuck(await startPiece(page, "topic"), true);
  const grammar = [...FOUND.grammar, { quote: "come", advice: "Try another tense." }];
  await open(page, { ...piece, improve: { ...piece.improve!, suggestions: { ...FOUND, grammar } } });
  await page.goto("/writing");
  await expect(part(page, "Grammar")).toContainText(/Try another tense\..*You've fixed these\..*la perro → el perro/);
  await context.close();
});

test("while I correct, suggestions quote my words without the answer, and tips sit in their part", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  await open(page, stuck(await startPiece(page, "topic"), false));
  await page.goto("/writing");
  await expect(part(page, "Grammar")).toContainText("“la perro”");
  await expect(part(page, "Coherence")).toContainText("“la perro come”");
  await expect(part(page, "Coherence")).toContainText("buenísimo");
  await expect(page.getByText("el perro")).toHaveCount(0);
  await expect(page.getByText("You've fixed these", { exact: false })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /^Tips/ })).toHaveCount(0);
  await expect(page.getByText("Strong", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Not a pass yet: grammar needs at least 4 / 5")).toBeVisible();
  await context.close();
});

test("a part with full marks shows only its tip", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "topic");
  const base = marked(t, [5, 5, 5, 5], {});
  await open(page, { ...base, grade: { ...base.grade!, tips: [TIP] } });
  await page.goto(`/writing?piece=${t.id}`);
  await page.getByRole("button", { name: "See 1 optional tip" }).click();
  await expect(scores(page).nth(3)).toContainText("buenísimo");
  await expect(page.getByRole("group", { name: /^Suggestions for/ })).toHaveCount(1);
  await expect(page.getByText("No suggestions for this part.")).toHaveCount(0);
  await context.close();
});

test("one optional part can be asked for again while I revise", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const piece = stuck(await startPiece(page, "topic"), true);
  const state = await open(page, { ...piece, improve: { ...piece.improve!, suggestions: { ...FOUND, vocabulary: [] } } });
  const asked: unknown[] = [];
  await page.route("**/suggestions", (route) => {
    asked.push(route.request().postDataJSON());
    state.piece = { ...state.piece, improve: { ...state.piece.improve!, suggestions: FOUND } };
    return route.fulfill({ json: state.piece });
  });
  await page.goto("/writing");
  await part(page, "Vocabulary").getByRole("button", { name: "Try again" }).click();
  await expect(part(page, "Vocabulary")).toContainText("Name the meal.");
  expect(asked).toEqual([{ part: "vocabulary" }]);
  await context.close();
});

test("the outline while marking has the corrections screen's layout", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "topic");
  const submit = holdSubmit(page, [() => ({ status: 200, json: stuck(t, false) })], t);
  await page.goto("/writing");
  await startTopic(page).first().click();
  await writingBox(page).fill(answerFor(t));
  await submitButton(page).click();
  const cards = resultsOutline(page).locator("[data-skeleton=rubric] > *");
  await expect(cards).toHaveCount(4);
  const [one, two, three] = await Promise.all([0, 1, 2].map(async (i) => (await cards.nth(i).boundingBox())!));
  expect(two.y).toBe(one.y);
  expect(two.x).toBeGreaterThan(one.x);
  expect(three.y).toBeGreaterThan(one.y);
  submit.release();
  await expect(page.getByRole("heading", { name: "Corrections to do: 2" })).toBeVisible();
  await context.close();
});

test("an unfinished piece opens without showing the start page first", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "topic");
  const piece = missed(t);
  await open(page, piece);
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/writing/tests?language=es", async (route) => {
    await released;
    await route.fulfill({ json: [piece] });
  });
  await routeSuggestions(page, { piece, suggestionCalls: 0, drafts: [], handedIn: [] }, {});
  await page.goto("/writing");
  await expect(page.locator("main [data-skeleton=start]")).toBeVisible();
  await expect(startTopic(page)).toHaveCount(0);
  release();
  await expect(strengthen(page)).toBeVisible();
  await context.close();
});
