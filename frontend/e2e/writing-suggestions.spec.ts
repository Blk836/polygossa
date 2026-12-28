import { expect, test } from "@playwright/test";
import { correcting, results, startPiece, writingLearner } from "./writing-helpers";
import { improveButton, marked, open, part, rubric, scores, TIPS } from "./writing-improve-helpers";

const ALL = { ...TIPS, coherence: [{ advice: "Link the two sentences." }] };

test.describe("suggestions fill in by themselves", () => {
  test("the scores come first, then every part's suggestions, asked for once and kept", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, marked(t, [5, 4, 4, 4], {}));
    const asked: unknown[] = [];
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/suggestions", async (route) => {
      asked.push(route.request().postDataJSON());
      await released;
      state.piece = { ...state.piece, improve: { ...state.piece.improve!, suggestions: ALL } };
      await route.fulfill({ json: state.piece });
    });
    await page.goto(`/writing?piece=${t.id}`);
    await expect(page.getByTestId("writing-score")).toHaveText("17 / 20");
    await expect(results(page)).toBeEnabled();
    await expect(page.getByRole("status", { name: "Loading suggestions" })).toHaveCount(3);
    const before = asked.length;
    expect(asked[0]).toEqual({ all: true });

    release();
    await expect(part(page, "Grammar").getByText("Check each verb.")).toBeVisible();
    await expect(part(page, "Vocabulary").getByText("Say what the dog eats.")).toBeVisible();
    await expect(part(page, "Coherence").getByText("Link the two sentences.")).toBeVisible();
    await expect(part(page, "Task")).toHaveCount(0);

    await improveButton(page, "Vocabulary").click();
    await expect(part(page, "Vocabulary")).toHaveCount(0);
    await expect(part(page, "Grammar")).toBeVisible();
    await improveButton(page, "Vocabulary").click();
    await expect(part(page, "Vocabulary")).toBeVisible();

    await page.reload();
    await expect(part(page, "Coherence").getByText("Link the two sentences.")).toBeVisible();
    expect(asked).toHaveLength(before);
    await context.close();
  });

  test("a failure is said once, my scores stay, and Try again fills them in", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, marked(t, [5, 4, 4, 4], {}));
    let failing = true;
    await page.route("**/suggestions", (route) => {
      if (failing) return route.fulfill({ status: 502, json: { code: "ai_error", message: "The AI service is unavailable right now" } });
      state.piece = { ...state.piece, improve: { ...state.piece.improve!, suggestions: ALL } };
      return route.fulfill({ json: state.piece });
    });
    await page.goto(`/writing?piece=${t.id}`);
    await expect(page.getByText("The AI service is unavailable right now")).toHaveCount(1);
    await expect(page.getByRole("status", { name: "Loading suggestions" })).toHaveCount(0);
    await expect(scores(page).nth(1)).toContainText("About grammar.");
    failing = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(part(page, "Grammar").getByText("Check each verb.")).toBeVisible();
    await expect(page.getByText("The AI service is unavailable right now")).toHaveCount(0);
    await context.close();
  });

  test("a part with nothing to suggest says so and is only asked again when I ask", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, marked(t, [5, 4, 4, 5], { improve: { suggestions: { grammar: TIPS.grammar, vocabulary: [] } } }));
    const asked: unknown[] = [];
    await page.route("**/suggestions", (route) => {
      asked.push(route.request().postDataJSON());
      state.piece = { ...state.piece, improve: { ...state.piece.improve!, suggestions: TIPS } };
      return route.fulfill({ json: state.piece });
    });
    await page.goto(`/writing?piece=${t.id}`);
    await expect(part(page, "Vocabulary").getByText("No suggestions for this part.")).toBeVisible();
    expect(asked).toEqual([]);
    await part(page, "Vocabulary").getByRole("button", { name: "Try again" }).click();
    await expect(part(page, "Vocabulary").getByText("Say what the dog eats.")).toBeVisible();
    expect(asked).toEqual([{ part: "vocabulary" }]);
    await context.close();
  });

  test("on the corrections screen a failure leaves the corrections working", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const base = correcting(t, "la perro come. yo soy ido.");
    await open(page, { ...base, passed: true, passReasons: [], improve: { suggestions: {} }, grade: { ...base.grade!, rubric: rubric(5, 4, 4, 4) } });
    await page.route("**/suggestions", (route) => route.fulfill({ status: 429, json: { code: "ai_limit", message: "Today's AI allowance is used up" } }));
    await page.goto("/writing");
    await expect(page.getByText("Today's AI allowance is used up")).toHaveCount(1);
    await page.getByRole("button", { name: "la perro" }).click();
    await expect(page.getByRole("button", { name: "Check" })).toBeEnabled();
    await context.close();
  });
});
