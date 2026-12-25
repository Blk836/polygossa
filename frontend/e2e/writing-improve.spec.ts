import { expect, test } from "@playwright/test";
import type { WritingPiece } from "../lib/writing-types";
import { MISTAKES, answerFor, correcting, writingLearner, results, startPiece, writingBox } from "./writing-helpers";
import { firstTry, handIn, improveButton, marked, missed, open, part, revision, revisionBox, routeRevision, routeSuggestions, rubric, scores, strengthen, TIPS, yourText } from "./writing-improve-helpers";

test.describe("improving a part by choice", () => {
  test("a part below 5 opens its suggestions, a revision shows before and after, and the first score counts", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, marked(t, [5, 4, 4, 4], {}));
    await routeSuggestions(page, state, { vocabulary: TIPS.vocabulary });
    await routeRevision(page, state, {
      grade: { ...state.piece.grade!, rubric: rubric(5, 3, 5, 3), summary: "Richer words.", corrections: [{ original: "la perro", corrected: "el perro", explanation: "Gender." }] },
    });
    await page.goto(`/writing?piece=${t.id}`);
    for (const name of ["Grammar", "Vocabulary", "Coherence"]) await expect(improveButton(page, name)).toBeVisible();
    await expect(improveButton(page, "Task")).toHaveCount(0);
    await expect(results(page)).toBeEnabled();

    await improveButton(page, "Vocabulary").click();
    await expect(part(page, "Vocabulary").getByText("Say what the dog eats.")).toBeVisible();
    await improveButton(page, "Vocabulary").click();
    await expect(part(page, "Vocabulary")).toHaveCount(0);
    await improveButton(page, "Vocabulary").click();
    await part(page, "Vocabulary").getByRole("button", { name: "Revise my writing" }).click();
    expect(state.suggestionCalls).toBe(1);
    await expect(revisionBox(page)).toHaveValue(answerFor(t));
    await expect(part(page, "Vocabulary")).toBeVisible();

    await revisionBox(page).fill(`${answerFor(t)} normalmente`);
    await handIn(page).click();
    await expect(page.getByTestId("writing-score")).toHaveText("16 / 20");
    await expect(page.getByText(/^First try: 17/)).toBeVisible();
    for (const [i, row] of ["Task5 / 5", "Grammar3 / 5↓1", "Vocabulary5 / 5↑1", "Coherence3 / 5↓1"].entries()) await expect(scores(page).nth(i)).toContainText(row);
    await expect(yourText(page)).toContainText(`${answerFor(t)} normalmente`);
    await expect(yourText(page).getByRole("textbox")).toHaveCount(0);
    const first = await firstTry(page);
    await expect(first.getByText("Your Writing level uses this score.")).toBeVisible();
    await expect(first.getByText(answerFor(t), { exact: true }).first()).toBeVisible();
    expect(state.handedIn).toEqual([`${answerFor(t)} normalmente`]);
    await context.close();
  });

  test("an unfinished revision is saved, pasting is off, and it can be continued", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, marked(t, [5, 4, 4, 4], { improve: { suggestions: { vocabulary: TIPS.vocabulary } } }));
    await page.goto(`/writing?piece=${t.id}`);
    await improveButton(page, "Vocabulary").click();
    await part(page, "Vocabulary").getByRole("button", { name: "Revise my writing" }).click();
    const blocked = await revisionBox(page).evaluate((el) => {
      const event = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: new DataTransfer() });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(blocked).toBe(true);
    await revisionBox(page).fill("medio hecho");
    await expect(handIn(page)).toBeDisabled();
    await expect.poll(() => state.drafts.at(-1)).toBe("medio hecho");
    await page.reload();
    await page.getByRole("button", { name: "Continue your revision" }).click();
    await expect(revisionBox(page)).toHaveValue("medio hecho");
    await context.close();
  });
});

test.describe("strengthening a piece that didn't pass", () => {
  test("the step opens by itself, survives a reload, and one revision finishes it", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, missed(t));
    await routeSuggestions(page, state, { grammar: TIPS.grammar });
    await routeRevision(page, state, { grade: { ...state.piece.grade!, rubric: rubric(5, 2, 4, 4), corrections: [] } });
    await page.goto("/writing");
    await expect(strengthen(page)).toBeVisible();
    await expect(part(page, "Grammar").getByText("Check each verb.")).toBeVisible();
    await expect(part(page, "Vocabulary")).toHaveCount(0);
    await expect(results(page)).toHaveCount(0);

    await revisionBox(page).fill(`${answerFor(t)} casa`);
    await expect.poll(() => state.drafts.length).toBeGreaterThan(0);
    await page.reload();
    await expect(strengthen(page)).toBeVisible();
    await expect(revisionBox(page)).toHaveValue(`${answerFor(t)} casa`);
    await handIn(page).click();
    await expect(scores(page).nth(1)).toContainText("Grammar2 / 5");
    await expect(results(page)).toBeVisible();
    await expect(strengthen(page)).toHaveCount(0);
    await context.close();
  });

  test("when suggestions fail I see the teacher's comment, can retry, and can still revise", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, missed(t));
    await page.route("**/suggestions", (route) => route.fulfill({ status: 502, json: { code: "ai_error", message: "The AI service is unavailable right now" } }));
    await routeRevision(page, state, { error: "The AI service is unavailable right now" });
    await page.goto("/writing");
    await expect(strengthen(page).getByText("The AI service is unavailable right now")).toBeVisible();
    await expect(part(page, "Grammar").getByText("About grammar.")).toBeVisible();
    await expect(strengthen(page).getByRole("button", { name: "Try again" })).toBeVisible();

    await revisionBox(page).fill(`${answerFor(t)} casa`);
    await handIn(page).click();
    await expect(revision(page).getByText("Not marked yet. Your revision is saved.")).toBeVisible();
    await expect(results(page)).toBeVisible();

    await page.route("**/revision/grade", (route) => route.fulfill({
      json: { ...state.piece, improve: { ...state.piece.improve!, revision: { ...state.piece.improve!.revision!, error: undefined, grade: { ...state.piece.grade!, rubric: rubric(5, 4, 4, 4) } } } },
    }));
    await revision(page).getByRole("button", { name: "Mark it now" }).click();
    await expect(scores(page).nth(1)).toContainText("Grammar4 / 5↑2");
    await expect(revision(page)).toHaveCount(0);
    await context.close();
  });

  test("a revision the server refuses keeps my text and says why", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, missed(t));
    await routeSuggestions(page, state, { grammar: TIPS.grammar });
    await page.route("**/revision", (route) => route.fulfill({ status: 400, json: { code: "bad_request", message: "Change something before handing in your revision" } }));
    await page.goto("/writing");
    await handIn(page).click();
    await expect(page.getByText("Change something before handing in your revision")).toBeVisible();
    await expect(revisionBox(page)).toHaveValue(answerFor(t));
    await expect(writingBox(page)).toHaveCount(0);
    await context.close();
  });
});

test.describe("suggestions while corrections are pending", () => {
  const pending = (t: WritingPiece, scores: [number, number, number, number], extra: Partial<WritingPiece>): WritingPiece => {
    const base = correcting(t, `la perro come. yo soy ido. ${answerFor(t)}`);
    return { ...base, points: scores.reduce((a, b) => a + b), outOf: 20, ...extra, grade: { ...base.grade!, rubric: rubric(...scores) } };
  };

  test("after a miss, parts open at once and the screen says what comes next", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, pending(t, [5, 2, 4, 4], { passed: false, passReasons: ["grammar needs at least 4 / 5"], improve: { required: ["grammar"], suggestions: {} } }));
    await routeSuggestions(page, state, { vocabulary: TIPS.vocabulary });
    await page.goto("/writing");
    await expect(page.getByText("Next: strengthen grammar.")).toBeVisible();
    await expect(page.getByText("You'll revise this next")).toHaveCount(1);
    for (const name of ["Grammar", "Vocabulary", "Coherence"]) await expect(improveButton(page, name)).toBeVisible();
    await expect(improveButton(page, "Task")).toHaveCount(0);
    await improveButton(page, "Vocabulary").click();
    await expect(part(page, "Vocabulary").getByText("Say what the dog eats.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Revise my writing" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: `Corrections to do: ${MISTAKES.length}` })).toBeVisible();
    expect(state.suggestionCalls).toBe(1);
    await context.close();
  });

  test("after a pass, the screen says revising comes after the fixes", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    await open(page, pending(t, [5, 4, 4, 4], { passed: true, passReasons: [], improve: { suggestions: {} } }));
    await page.goto("/writing");
    await expect(page.getByText("Fix these first, then you can revise to improve any part below 5.")).toBeVisible();
    await expect(page.getByText("You'll revise this next")).toHaveCount(0);
    await context.close();
  });
});
