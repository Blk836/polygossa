import { expect, test, type Page } from "@playwright/test";
import type { WritingImprove, WritingPiece } from "../lib/writing-types";
import { MISTAKES, answerFor, correcting, finished, proLearner, results, startPiece, writingBox } from "./writing-helpers";

const revisionBox = (page: Page) => page.getByRole("textbox", { name: "Your revision" });
const handIn = (page: Page) => page.getByRole("button", { name: "Hand in revision" });
const part = (page: Page, name: string) => page.getByRole("group", { name: `Suggestions for ${name}` });
const improveButton = (page: Page, name: string) => page.getByRole("button", { name: `Improve this: ${name}` });
const revision = (page: Page) => page.getByRole("region", { name: "Your revision" });
const strengthen = (page: Page) => page.getByRole("region", { name: "Strengthen your writing" });

const rubric = (task: number, grammar: number, vocabulary: number, coherence: number) =>
  Object.entries({ task, grammar, vocabulary, coherence }).map(([criterion, score]) => ({ criterion, score, comment: `About ${criterion}.` })) as NonNullable<WritingPiece["grade"]>["rubric"];

const TIPS = {
  vocabulary: [{ quote: "perro gato", advice: "Say what the dog eats." }, { advice: "Try “normalmente”." }],
  grammar: [{ advice: "Two of your mistakes were genders." }, { advice: "Check each verb." }],
};

function marked(t: WritingPiece, scores: [number, number, number, number], extra: Partial<WritingPiece>): WritingPiece {
  const base = finished(t, answerFor(t));
  return {
    ...base, points: scores.reduce((a, b) => a + b), outOf: 20, passed: true, passReasons: [], improve: { suggestions: {} }, ...extra,
    grade: { ...base.grade!, rubric: rubric(...scores), correctedText: answerFor(t) },
  };
}

async function open(page: Page, piece: WritingPiece) {
  const state = { piece, suggestionCalls: 0, drafts: [] as string[], handedIn: [] as string[] };
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [state.piece] }));
  await page.route(`**/api/writing/tests/${piece.id}`, (route) => route.fulfill({ json: state.piece }));
  await page.route(`**/api/writing/tests/${piece.id}/audio`, (route) => route.fulfill({ status: 503, json: { code: "x", message: "No audio" } }));
  await page.route(`**/api/writing/tests/${piece.id}/revision/draft`, (route) => {
    const draft = (route.request().postDataJSON() as { content: string }).content;
    state.drafts.push(draft);
    state.piece = { ...state.piece, improve: { ...state.piece.improve!, draft } };
    return route.fulfill({ json: state.piece });
  });
  return state;
}

type State = Awaited<ReturnType<typeof open>>;

const routeSuggestions = (page: Page, state: State, found: WritingImprove["suggestions"]) =>
  page.route("**/suggestions", (route) => {
    state.suggestionCalls += 1;
    state.piece = { ...state.piece, improve: { ...state.piece.improve!, suggestions: found } };
    return route.fulfill({ json: state.piece });
  });

const routeRevision = (page: Page, state: State, latest: Partial<NonNullable<WritingImprove["revision"]>>) =>
  page.route("**/revision", (route) => {
    const { content } = route.request().postDataJSON() as { content: string };
    state.handedIn.push(content);
    state.piece = {
      ...state.piece, status: "finished",
      improve: { suggestions: state.piece.improve!.suggestions, revision: { content, wordCount: 60, at: new Date().toISOString(), ...latest } },
    };
    return route.fulfill({ json: state.piece });
  });

const missed = (t: WritingPiece) => marked(t, [5, 2, 4, 4], {
  status: "strengthening", passed: false, passReasons: ["grammar needs at least 4 / 5"],
  improve: { required: ["grammar"], suggestions: {} },
});

test.describe("improving a part by choice", () => {
  test("a part below 5 opens its suggestions, a revision shows before and after, and the first score counts", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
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
    await expect(revision(page).getByRole("list", { name: "Before and after" }).getByRole("listitem"))
      .toHaveText(["Task 5 → 5", "Grammar 4 → 3", "Vocabulary 4 → 5", "Coherence 4 → 3"]);
    await expect(revision(page).getByText("Your Writing level still uses your first score, 17 / 20.")).toBeVisible();
    await expect(revision(page).getByText("el perro", { exact: true })).toBeVisible();
    await expect(revision(page).getByRole("textbox")).toHaveCount(0);
    await expect(revision(page).getByText(`${answerFor(t)} normalmente`)).toBeVisible();
    await expect(revision(page).getByText(answerFor(t), { exact: true })).toBeVisible();
    expect(state.handedIn).toEqual([`${answerFor(t)} normalmente`]);
    await context.close();
  });

  test("an unfinished revision is saved, pasting is off, and it can be continued", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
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
    const { context, page } = await proLearner(browser);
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
    await expect(revision(page).getByText("Grammar 2 → 2")).toBeVisible();
    await expect(results(page)).toBeVisible();
    await expect(strengthen(page)).toHaveCount(0);
    await context.close();
  });

  test("when suggestions fail I see the teacher's comment, can retry, and can still revise", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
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
    await expect(revision(page).getByText("Grammar 2 → 4")).toBeVisible();
    await context.close();
  });

  test("a revision the server refuses keeps my text and says why", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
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
    const { context, page } = await proLearner(browser);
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
    const { context, page } = await proLearner(browser);
    const t = await startPiece(page, "topic");
    await open(page, pending(t, [5, 4, 4, 4], { passed: true, passReasons: [], improve: { suggestions: {} } }));
    await page.goto("/writing");
    await expect(page.getByText("Fix these first, then you can revise to improve any part below 5.")).toBeVisible();
    await expect(page.getByText("You'll revise this next")).toHaveCount(0);
    await context.close();
  });
});

test.describe("passing with a revision", () => {
  test("a missed piece passes after revision, and says so everywhere", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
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
    await expect(revision(page).getByText("This revision passes.")).toBeVisible();
    await results(page).click();
    await expect(page.getByRole("region", { name: "Past writing" })).toContainText("Passed after revision");
    await context.close();
  });

  test("a revision that still misses says why and can be revised again", async ({ browser }) => {
    const { context, page } = await proLearner(browser);
    const t = await startPiece(page, "topic");
    const piece = missed(t);
    await open(page, {
      ...piece, status: "finished",
      improve: { suggestions: {}, passReasons: ["vocabulary needs at least 4 / 5"], revision: { content: "otra vez", wordCount: 2, at: new Date().toISOString(), grade: { ...piece.grade!, rubric: rubric(5, 4, 3, 4), corrections: [] } } },
    });
    await page.goto(`/writing?piece=${t.id}`);
    await expect(revision(page).getByText("This revision doesn't pass yet: vocabulary needs at least 4 / 5.")).toBeVisible();
    await page.getByRole("button", { name: "Revise again" }).click();
    await expect(revisionBox(page)).toHaveValue("otra vez");
    await context.close();
  });
});

test("after a revision the parts to improve and their suggestions are the revision's", async ({ browser }) => {
  const { context, page } = await proLearner(browser);
  const t = await startPiece(page, "topic");
  const state = await open(page, marked(t, [5, 4, 4, 4], { improve: { suggestions: { vocabulary: TIPS.vocabulary } } }));
  await page.route("**/revision", (route) => {
    const { content } = route.request().postDataJSON() as { content: string };
    const grade = { ...state.piece.grade!, rubric: rubric(5, 5, 3, 4).map((r) => ({ ...r, comment: `Revised ${r.criterion}.` })), corrections: [] };
    state.piece = { ...state.piece, improve: { suggestions: {}, passReasons: ["vocabulary needs at least 4 / 5"], revision: { content, wordCount: 60, at: new Date().toISOString(), grade } } };
    return route.fulfill({ json: state.piece });
  });
  await page.goto(`/writing?piece=${t.id}`);
  await improveButton(page, "Vocabulary").click();
  await part(page, "Vocabulary").getByRole("button", { name: "Revise my writing" }).click();
  await revisionBox(page).fill(`${answerFor(t)} normalmente`);
  await handIn(page).click();

  await expect(revision(page).getByText("Revised vocabulary.")).toBeVisible();
  await expect(page.getByText("Say what the dog eats.")).toHaveCount(0);
  await expect(improveButton(page, "Grammar")).toHaveCount(0);
  const first = page.getByRole("region", { name: "Your first try" });
  await expect(first.getByTestId("writing-score")).toHaveText("17 / 20");
  await expect(first.getByRole("button", { name: /^Improve this/ })).toHaveCount(0);

  await routeSuggestions(page, state, { vocabulary: [{ advice: "Name the toy." }] });
  await improveButton(page, "Vocabulary").click();
  await expect(revision(page).getByText("Name the toy.")).toBeVisible();
  expect(state.suggestionCalls).toBe(1);
  await part(page, "Vocabulary").getByRole("button", { name: "Revise my writing" }).click();
  await expect(revisionBox(page)).toHaveValue(`${answerFor(t)} normalmente`);
  await context.close();
});
