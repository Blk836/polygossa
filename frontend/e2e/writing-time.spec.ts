import { expect, test, type Page } from "@playwright/test";
import { answerFor, finished, startPiece, writingBox, writingLearner } from "./writing-helpers";
import { open } from "./writing-improve-helpers";
import type { Dashboard } from "../lib/types";

const BEAT = 15_000;

async function countBeats(page: Page) {
  const claimed: number[] = [];
  await page.route("**/api/writing/tests/*/sittings", (route) => route.fulfill({ status: 201, json: { id: 1 } }));
  await page.route("**/api/writing/sittings/1/heartbeat", (route) => {
    claimed.push((route.request().postDataJSON() as { seconds: number }).seconds);
    return route.fulfill({ json: { writingSeconds: claimed.reduce((a, b) => a + b, 0) } });
  });
  return () => claimed.reduce((a, b) => a + b, 0);
}

async function typeFor(page: Page, beats: number) {
  for (let i = 0; i < beats; i++) {
    await writingBox(page).press("a");
    await page.clock.runFor(BEAT);
  }
}

const setVisibility = (page: Page, state: "hidden" | "visible") => page.evaluate((s) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => s });
  document.dispatchEvent(new Event("visibilitychange"));
}, state);

test.describe("time spent writing", () => {
  test("typing counts, idle time after two minutes doesn't, and neither does another tab", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "free");
    const counted = await countBeats(page);
    await page.clock.install();
    await page.goto(`/writing?piece=${t.id}`);
    await expect(writingBox(page)).toBeVisible();

    await typeFor(page, 8);
    await expect.poll(counted).toBeGreaterThanOrEqual(2 * 60 - 15);
    expect(counted()).toBeLessThanOrEqual(2 * 60 + 15);

    const beforeIdle = counted();
    await page.clock.runFor(10 * 60_000);
    expect(counted() - beforeIdle).toBeLessThanOrEqual(2 * 60 + 15);

    await typeFor(page, 1);
    const beforeHidden = counted();
    await setVisibility(page, "hidden");
    await page.clock.runFor(5 * 60_000);
    await setVisibility(page, "visible");
    await typeFor(page, 4);
    await expect.poll(counted).toBeGreaterThanOrEqual(beforeHidden + 60 - 15);
    expect(counted() - beforeHidden).toBeLessThanOrEqual(60 + 15);
    await context.close();
  });

  test("a failed check-in doesn't stop me writing or show an error", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "free");
    await page.route("**/api/writing/tests/*/sittings", (route) => route.fulfill({ status: 201, json: { id: 1 } }));
    await page.route("**/api/writing/sittings/1/heartbeat", (route) => route.abort("internetdisconnected"));
    await page.clock.install();
    await page.goto(`/writing?piece=${t.id}`);
    await typeFor(page, 4);
    await writingBox(page).fill("Bonjour tout le monde");
    await expect(writingBox(page)).toHaveValue("Bonjour tout le monde");
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    await context.close();
  });

  test("the result says how many words I wrote in how long", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    await open(page, { ...finished(t, answerFor(t)), wordCount: 212, writingSeconds: 14 * 60 + 10 });
    await page.goto(`/writing?piece=${t.id}`);
    await expect(page.getByTestId("writing-time")).toHaveText("212 words in 14 min");
    await context.close();
  });

  test("a short piece says under a minute, and an untimed one says nothing", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const state = await open(page, { ...finished(t, answerFor(t)), wordCount: 30, writingSeconds: 40 });
    await page.goto(`/writing?piece=${t.id}`);
    await expect(page.getByTestId("writing-time")).toHaveText("30 words in under 1 min");
    state.piece = { ...state.piece, writingSeconds: undefined };
    await page.goto(`/writing?piece=${t.id}`);
    await expect(page.getByTestId("writing-score")).toBeVisible();
    await expect(page.getByTestId("writing-time")).toHaveCount(0);
    await context.close();
  });

  test("past writing shows the time beside each timed piece", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    await open(page, { ...finished(t, answerFor(t)), writingSeconds: 14 * 60 });
    await page.goto("/writing");
    await expect(page.locator(`[data-piece="${t.id}"]`)).toContainText("14 min");
    await context.close();
  });
});

test.describe("writing on Progress", () => {
  const withWriting = async (page: Page, current: number, previous: number, total: number) => {
    await page.route("**/api/dashboard?*", async (route) => {
      const res = await route.fetch();
      const d = (await res.json()) as Dashboard;
      d.period.current.writingSeconds = current;
      if (d.period.previous) d.period.previous.writingSeconds = previous;
      d.totalWritingSeconds = total;
      await route.fulfill({ response: res, json: d });
    });
    await page.goto("/dashboard");
  };

  test("the period card has a Writing tile and all time includes writing", async ({ page }) => {
    await withWriting(page, 20 * 60, 5 * 60, 65 * 60);
    const week = page.getByRole("region", { name: "Last week", exact: true });
    await expect(week.getByText("Writing", { exact: true })).toBeVisible();
    await expect(week.getByTestId("writing")).toHaveText("20 min");
    await expect(week.getByTestId("writing").locator("..")).toContainText("↑");
    await expect(page.getByTestId("all-time")).toContainText("1 h 5 min writing");
  });

  test("the tile and the all-time line round like the piece does", async ({ page }) => {
    await withWriting(page, 95, 0, 95);
    await expect(page.getByRole("region", { name: "Last week", exact: true }).getByTestId("writing")).toHaveText("2 min");
    await expect(page.getByTestId("all-time")).toContainText("2 min writing");
  });

  test("the Writing tile shows 0 min before any writing, and today's minutes on Today", async ({ page }) => {
    await withWriting(page, 0, 0, 0);
    await expect(page.getByRole("region", { name: "Last week", exact: true }).getByTestId("writing")).toHaveText("0 min");
    await expect(page.getByTestId("all-time")).toContainText("0 min writing");
    await page.getByRole("combobox", { name: "Period" }).selectOption("today");
    await expect(page.getByRole("region", { name: "Today", exact: true }).getByTestId("writing")).toHaveText("0 min");
  });

  test("six tiles fit the period card without overflowing", async ({ page }) => {
    await withWriting(page, 20 * 60, 5 * 60, 65 * 60);
    const card = page.getByRole("region", { name: "Last week", exact: true });
    await card.scrollIntoViewIfNeeded();
    const box = (await card.boundingBox())!;
    for (const tile of await card.getByTestId(/./).all()) {
      const b = (await tile.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width);
    }
  });
});
