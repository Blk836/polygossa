import { expect, test, type Browser, type Page } from "@playwright/test";
import { signUp, type Person } from "./photo-helpers";
import { createText, openReader, TALL } from "./reader-helpers";

test.use({ viewport: TALL });

const people: Person[] = [];

test.afterEach(async () => {
  await Promise.all(people.splice(0).map((p) => p.context.close()));
});

const mainNav = (page: Page) => page.getByRole("banner").getByRole("navigation", { name: "Main" });
const practice = (page: Page) => mainNav(page).getByRole("link", { name: /^Practice/ });
const sections = (page: Page) => page.getByRole("banner").getByRole("navigation", { name: "Section" }).getByRole("link");
const theSwitch = (page: Page) => page.getByRole("checkbox", { name: "I review my words in Anki" });

async function stubDue(page: Page, dueWords: number) {
  await page.route("**/api/review/stats*", (route) =>
    route.fulfill({ json: { dueWords, reviewedToday: 0, dailyGoal: 20, goalMet: false, streak: 0, history: [], wordsInAnki: 0 } }),
  );
}

async function person(browser: Browser, tier: "FREE" | "PRO" = "PRO", reviewInAnki = false): Promise<Person> {
  const p = await signUp(browser, `${tier} Anki learner`, TALL);
  people.push(p);
  if (tier === "PRO") expect((await p.context.request.post("/api/me/plan", { data: { tier } })).ok()).toBe(true);
  if (reviewInAnki) expect((await p.context.request.patch("/api/me", { data: { reviewInAnki } })).ok()).toBe(true);
  return p;
}

test("the switch is off to begin with, and Practice offers Review", async ({ browser }) => {
  const { page } = await person(browser);
  await page.goto("/settings/anki");
  await expect(theSwitch(page)).not.toBeChecked();
  await page.goto("/review");
  await expect(sections(page)).toHaveText(["Review", "Words", "Write"]);
});

test("turning it on hides Review, the due count and the reviews goal, and it is kept", async ({ browser }) => {
  const { page } = await person(browser);
  await stubDue(page, 4);
  await page.goto("/settings/anki");
  await expect(practice(page).getByTestId("due-badge")).toHaveText("4");

  await theSwitch(page).check();
  await expect(practice(page).getByTestId("due-badge")).toHaveCount(0);
  await expect(practice(page)).toHaveAttribute("href", "/vocabulary");

  await page.reload();
  await expect(theSwitch(page)).toBeChecked();
  await expect(practice(page).getByTestId("due-badge")).toHaveCount(0);

  await practice(page).click();
  await expect(page).toHaveURL(/\/vocabulary/);
  await expect(sections(page)).toHaveText(["Words", "Write"]);

  await page.goto("/settings");
  const measures = page.getByLabel("Daily goal measures");
  await expect(measures.locator("option")).toHaveText(["Words read", "Minutes read", "Minutes listened"]);
  await expect(measures).toHaveValue("words_read");
});

test("opening /review shows no flashcards, only the way back to the setting", async ({ browser }) => {
  const { page } = await person(browser, "PRO", true);
  await page.goto("/review");
  await expect(page.locator("[data-tour=review-goal]")).toHaveCount(0);
  await expect(page.locator("[data-tour=review-card]")).toHaveCount(0);
  const note = page.getByTestId("review-in-anki");
  await expect(note).toContainText("You review your words in Anki");
  await expect(note.getByRole("link")).toHaveAttribute("href", "/settings/anki");
});

test("turning it off brings Review and the reviews goal back", async ({ browser }) => {
  const { page } = await person(browser, "PRO", true);
  await stubDue(page, 2);
  await page.goto("/settings/anki");
  await theSwitch(page).uncheck();
  await expect(practice(page).getByTestId("due-badge")).toHaveText("2");
  await expect(practice(page)).toHaveAttribute("href", "/review");
  await page.goto("/settings");
  await expect(page.getByLabel("Daily goal measures")).toHaveValue("reviews");
});

test("finishing a lesson offers See your words, not Review", async ({ browser }) => {
  const { page } = await person(browser, "PRO", true);
  const created = await createText(page);
  await openReader(page, `/read/${created.id}?page=4`);
  await page.getByRole("button", { name: "Finish lesson" }).click();
  const summary = page.locator("[data-finish=summary]");
  await expect(summary.getByRole("link", { name: "See your words" })).toHaveAttribute("href", "/vocabulary");
  await expect(summary.getByRole("link", { name: "Review your words" })).toHaveCount(0);
});

test("when saving fails, the switch goes back off and Review stays", async ({ browser }) => {
  const { page } = await person(browser);
  await page.route("**/api/me", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 500, json: { code: "server_error", message: "Could not save" } })
      : route.fallback());
  await page.goto("/settings/anki");
  await theSwitch(page).click();
  await expect(page.getByRole("region", { name: "Review in Anki" }).getByRole("alert")).toBeVisible();
  await expect(theSwitch(page)).not.toBeChecked();
  await expect(practice(page)).toHaveAttribute("href", "/review");
});

test("on the free plan the switch is there and hides Review too", async ({ browser }) => {
  const { page } = await person(browser, "FREE");
  await page.goto("/settings/anki");
  await theSwitch(page).check();
  await practice(page).click();
  await expect(sections(page)).toHaveText(["Words", "Write"]);
});
