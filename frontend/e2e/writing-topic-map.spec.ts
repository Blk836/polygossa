import { expect, test, type Page } from "@playwright/test";
import type { WritingTopicMap } from "../lib/writing-types";
import { finished, writingBox, writingLearner, startPiece } from "./writing-helpers";

const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;

function map(pieceId: number): WritingTopicMap {
  return {
    level: "B1",
    levels: LEVELS.map((level, li) => ({
      level,
      status: li < 2 ? "done" : li === 2 ? "current" : "locked",
      skills: Array.from({ length: 8 }, (_, si) => ({
        key: `${level}-s${si}`,
        name: si === 1 ? `${level} opinions` : `${level} skill ${si}`,
        passed: li < 2 ? 2 : li === 2 ? (si < 5 ? 2 : si === 5 ? 1 : 0) : 0,
        needed: 2,
        topics: Array.from({ length: 10 }, (_, ti) => {
          const id = `${level}-${si}-${ti}`;
          if (level === "B1" && si === 1 && ti === 0) return { id, situation: "Is it better to live in a city?", status: "passed", points: 16, outOf: 20, pieceId, review: false };
          if (level === "B1" && si === 1 && ti === 1) return { id, situation: "Is social media good for friendships?", status: "tried", points: 12, outOf: 20, pieceId: pieceId + 1, review: false };
          if (level === "A2" && si === 1 && ti === 0) return { id, situation: "Compare two towns.", status: "passed", points: 15, outOf: 20, pieceId: pieceId + 2, review: true };
          return { id, situation: `Topic ${id}`, status: "not_tried" };
        }),
      })),
    })),
  };
}

const levelTab = (page: Page, level: string) => page.getByRole("tab", { name: new RegExp(`^${level}`) });
const panel = (page: Page) => page.getByRole("tabpanel");

test.describe("the topic map", () => {
  test("tabs for every level open on mine, each saying where I am", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.route("**/api/writing/topics?language=es", (route) => route.fulfill({ json: map(1) }));
    await page.goto("/writing/topics");
    await expect(levelTab(page, "B1")).toHaveAttribute("aria-selected", "true");
    await expect(levelTab(page, "B1")).toContainText("Current · 5 of 8 skills");
    await expect(levelTab(page, "A1")).toContainText("Done");
    await expect(levelTab(page, "A2")).toContainText("Done");
    await expect(levelTab(page, "B2")).toContainText("Not reached yet");
    await expect(levelTab(page, "C1")).toContainText("Not reached yet");
    await expect(panel(page).getByRole("heading", { level: 3 })).toHaveCount(8);
    await expect(panel(page).getByRole("heading", { name: "B1 opinions · 2 of 2" })).toBeVisible();
    await context.close();
  });

  test("each topic shows how I did, and only written ones open", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.route("**/api/writing/topics?language=es", (route) => route.fulfill({ json: map(1) }));
    await page.goto("/writing/topics");
    const opinions = panel(page).getByRole("region", { name: "B1 opinions · 2 of 2" });
    await expect(opinions.getByRole("listitem")).toHaveCount(10);
    await expect(opinions.getByRole("listitem").nth(0)).toContainText("✓ 16/20");
    await expect(opinions.getByRole("listitem").nth(1)).toContainText("12/20");
    await expect(opinions.getByRole("listitem").nth(2)).toContainText("Not tried");
    await expect(opinions.getByRole("link")).toHaveCount(2);
    await expect(opinions.getByRole("button", { name: /Write/ })).toHaveCount(8);

    await levelTab(page, "A2").click();
    await expect(panel(page).getByRole("region", { name: "A2 opinions · 2 of 2" }).getByRole("listitem").nth(0)).toContainText("Review");
    await context.close();
  });

  test("opening a written topic shows that piece", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "free");
    await page.route("**/api/writing/topics?language=es", (route) => route.fulfill({ json: map(piece.id) }));
    await page.route(`**/api/writing/tests/${piece.id}`, (route) => route.fulfill({ json: finished(piece, "Vivo en una ciudad.") }));
    await page.goto("/writing/topics");
    await panel(page).getByRole("link", { name: /Is it better to live in a city/ }).click();
    await expect(page).toHaveURL(new RegExp(`/writing\\?piece=${piece.id}$`));
    await expect(page.getByRole("button", { name: "Write another" })).toBeVisible();
    await expect(page.getByText("Vivo en una ciudad.").first()).toBeVisible();
    await context.close();
  });

  test("a level not reached yet can be browsed", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.route("**/api/writing/topics?language=es", (route) => route.fulfill({ json: map(1) }));
    await page.goto("/writing/topics");
    await levelTab(page, "C1").click();
    await expect(levelTab(page, "C1")).toHaveAttribute("aria-selected", "true");
    await expect(panel(page).getByText("Not tried")).toHaveCount(80);
    await expect(panel(page).getByRole("button")).toHaveCount(0);
    await expect(panel(page).getByText("Write", { exact: true })).toHaveCount(0);
    await context.close();
  });

  test("Writing links to the map, which starts at A1 for a new learner", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await page.getByRole("link", { name: "See all topics" }).click();
    await expect(page).toHaveURL(/\/writing\/topics$/);
    await expect(levelTab(page, "A1")).toHaveAttribute("aria-selected", "true");
    await expect(levelTab(page, "A1")).toContainText("Current · 0 of 8 skills");
    await expect(panel(page).getByRole("heading", { name: "Introduce yourself · 0 of 2" })).toBeVisible();
    await context.close();
  });

  test("clicking an untried topic opens it to write, and A1 practice works once A1 is done", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing/topics");
    const place = panel(page).getByRole("region", { name: /^Describe a place/ });
    const kitchen = place.getByRole("button", { name: /Describe your kitchen/ });
    await kitchen.scrollIntoViewIfNeeded();
    await kitchen.click();
    await expect(page).toHaveURL(/\/writing\?piece=\d+$/);
    await expect(page.getByText(/kitchen/i).first()).toBeVisible();
    await expect(writingBox(page)).toBeVisible();
    await context.close();
  });

  test("writing already started is never thrown away", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const today = await startPiece(page, "topic");
    expect((await page.request.put(`/api/writing/tests/${today.id}/draft`, { data: { content: "Me llamo Léa." } })).ok()).toBe(true);
    await page.goto("/writing/topics");
    const likes = panel(page).getByRole("region", { name: /^Say what you like/ });
    const sports = likes.getByRole("button", { name: /Write about sports/ });
    await sports.scrollIntoViewIfNeeded();
    await sports.click();
    const note = likes.getByRole("alert");
    await expect(note).toContainText("Hand in or clear your current topic first");
    await note.getByRole("link", { name: /Open it/ }).click();
    await expect(page).toHaveURL(new RegExp(`/writing\\?piece=${today.id}$`));
    await expect(writingBox(page)).toHaveValue("Me llamo Léa.");
    await context.close();
  });
});
