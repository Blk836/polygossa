import { expect, test, type Locator, type Page } from "@playwright/test";
import { cleanUp, createText, createTextWith, openReader, TALL, wordAt, type Created } from "./reader-helpers";
import { answerFor, holdSubmit, ok, writingLearner, results, resultsOutline, startPiece, submitButton, writingBox } from "./writing-helpers";

const pictures = (scope: Locator | Page) => scope.locator("svg, img");

async function nothingDue(page: Page) {
  await page.route("**/api/review/queue*", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/review/stats*", (route) => route.fulfill({
    json: { dueWords: 0, reviewedToday: 3, dailyGoal: 20, goalMet: false, streak: 1, history: [], wordsInAnki: 0 },
  }));
}

async function emptyWords(page: Page) {
  await page.route("**/api/vocabulary?*", (route) =>
    route.request().method() === "GET" ? route.fulfill({ json: { items: [], total: 0, page: 0, size: 50 } }) : route.continue());
}

test("no bee is drawn on a busy page", async ({ page }) => {
  await nothingDue(page);
  await page.goto("/review");
  await expect(page.getByTestId("empty")).toBeVisible();
  await expect(page.locator("[data-polly], [data-testid=polly-flight], [data-testid=honey-jar]")).toHaveCount(0);
});

test("an empty Words list has no picture", async ({ page }) => {
  await emptyWords(page);
  await page.goto("/vocabulary");
  const empty = page.getByTestId("empty").filter({ hasText: "No words here yet" });
  await expect(empty).toBeVisible();
  await expect(pictures(empty)).toHaveCount(0);
});

test("all caught up in Review has no picture", async ({ page }) => {
  await nothingDue(page);
  await page.goto("/review");
  const empty = page.getByTestId("empty").filter({ hasText: "All caught up!" });
  await expect(empty).toBeVisible();
  await expect(pictures(empty)).toHaveCount(0);
});

test("Explore filtered to videos with no results has no picture", async ({ page }) => {
  await page.route("**/api/library?*", (route) =>
    new URL(route.request().url()).searchParams.get("kind") === "video"
      ? route.fulfill({ json: { items: [], total: 0, page: 0, size: 24 } })
      : route.fallback());
  await page.goto("/community");
  await page.getByRole("searchbox", { name: "Search titles" }).fill("zzqx");
  await page.getByRole("searchbox", { name: "Search titles" }).press("Enter");
  await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Videos" }).click();
  const empty = page.getByTestId("empty").filter({ hasText: "Nothing matches" });
  await expect(empty).toBeVisible();
  await expect(pictures(empty)).toHaveCount(0);
});

test("a playlist that doesn't exist has no picture", async ({ page }) => {
  await page.goto("/playlists/987654321");
  const empty = page.getByTestId("empty").filter({ hasText: "Playlist not found" });
  await expect(empty).toBeVisible();
  await expect(pictures(empty)).toHaveCount(0);
});

test("no playlists yet has no picture", async ({ page }) => {
  await page.route("**/api/playlists*", (route) => (route.request().method() === "GET" ? route.fulfill({ json: [] }) : route.fallback()));
  await page.goto("/playlists");
  await expect(page.getByTestId("empty")).toBeVisible();
  await expect(pictures(page.getByTestId("empty"))).toHaveCount(0);
});

test("a page that fails to load says so, offers to try again, keeps the top bar, and has no picture", async ({ page }) => {
  await page.goto("/read/99999999999999999999999");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "This page couldn't load" })).toBeVisible();
  await expect(main.getByText("Check your connection and try again.")).toBeVisible();
  await expect(main.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(pictures(main)).toHaveCount(0);
  await expect(page.getByRole("banner")).toBeVisible();
});

test("an address that isn't a page says so, links home, and has no picture", async ({ page }) => {
  await page.goto("/no-such-page-here");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(pictures(page.getByRole("main"))).toHaveCount(0);
  await page.getByRole("link", { name: "Go home" }).click();
  await page.waitForURL((url) => url.pathname !== "/no-such-page-here");
});

test.describe("waiting and finishing", () => {
  let created: Created | null = null;
  test.afterEach(async ({ page }) => cleanUp(page, created));

  test("a small spinner shows while a word's meaning loads", async ({ page }) => {
    created = await createTextWith(page, (w) => `${w(0)} ${w(1)}.`);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/dictionary?*", async (route) => {
      await held;
      await route.fallback();
    });
    await openReader(page, `/read/${created.id}`);
    await wordAt(page, 0).click();
    const loading = page.getByRole("status", { name: "Loading" });
    await expect(loading.getByTestId("spinner")).toBeVisible();
    await expect(loading.locator("[data-polly]")).toHaveCount(0);
    release();
    await expect(page.getByTestId("meanings")).toBeVisible();
    await expect(loading).toHaveCount(0);
  });

  test("finishing a lesson says Lesson complete with nothing beside it", async ({ page }) => {
    await page.setViewportSize(TALL);
    created = await createText(page);
    await openReader(page, `/read/${created.id}?page=4`);
    await page.getByRole("button", { name: "Finish lesson" }).click();
    const summary = page.locator("[data-finish=summary]");
    const heading = summary.getByText("Lesson complete", { exact: true });
    await expect(heading).toBeVisible();
    await expect(heading).toHaveText("Lesson complete");
    await expect(pictures(heading)).toHaveCount(0);
    await expect(summary).not.toContainText("🎉");
  });
});

test("Grading your writing sits above the results' outline, with no picture", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "topic");
  const answer = answerFor(t);
  const submit = holdSubmit(page, [ok(answer)], t);
  await page.goto("/writing");
  await page.getByRole("button", { name: "Continue today's topic" }).click();
  await writingBox(page).fill(answer);
  await submitButton(page).click();
  const grading = page.getByTestId("grading");
  await expect(grading).toHaveText("Grading your writing…");
  await expect(pictures(grading)).toHaveCount(0);
  expect((await grading.boundingBox())!.y).toBeLessThan((await resultsOutline(page).boundingBox())!.y);
  submit.release();
  await expect(results(page)).toBeVisible();
  await expect(grading).toHaveCount(0);
  await context.close();
});
