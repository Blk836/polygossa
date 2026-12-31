import { expect, test, type Page } from "@playwright/test";
import type { WritingLadder, WritingPiece } from "../lib/writing-types";
import { showSkills, writingLearner, startPiece, startTopic } from "./writing-helpers";

const B1 = ["Tell a story with feelings", "Give and justify an opinion", "Write a formal letter", "Explain a problem",
  "Give advice", "Hopes and plans with reasons", "Write a short review", "Report what someone said"];

function ladder(passes: number[], extra: Partial<WritingLadder> = {}): WritingLadder {
  return {
    level: "B1",
    top: false,
    skills: B1.map((name, i) => ({ key: `s${i}`, name, passed: passes[i], needed: 2 })),
    ...extra,
  };
}

const routeLadder = (page: Page, l: WritingLadder) => page.route("**/api/writing/ladder?language=es", (route) => route.fulfill({ json: l }));
const progress = (page: Page) => page.getByRole("list", { name: "Skills at this level" });

test.describe("the skill ladder", () => {
  test("the start page shows the level, how many skills are done, and each skill's passes", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await routeLadder(page, ladder([2, 2, 2, 2, 2, 1, 0, 0]));
    await page.goto("/writing");
    await expect(page.getByText("B1 · 5 of 8 skills", { exact: true })).toBeVisible();
    await showSkills(page);
    await expect(progress(page).getByRole("listitem")).toHaveCount(8);
    await expect(progress(page).getByRole("listitem").nth(1)).toHaveText("Give and justify an opinion · 2 of 2");
    await expect(progress(page).getByRole("listitem").nth(5)).toHaveText("Hopes and plans with reasons · 1 of 2");
    await context.close();
  });

  test("there is no To revisit list", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.route("**/api/writing/ladder?language=es", async (route) => {
      const real = await (await route.fetch()).json();
      await route.fulfill({ json: { ...real, revisit: [{ level: "A2", key: "compare", name: "Compare things" }] } });
    });
    await page.goto("/writing");
    await showSkills(page);
    await expect(progress(page).getByRole("listitem")).toHaveCount(8);
    await expect(page.getByText("To revisit")).toHaveCount(0);
    await expect(page.getByText("Compare things")).toHaveCount(0);
    await context.close();
  });

  test("the top level says so", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await routeLadder(page, { ...ladder([2, 2, 2, 2, 2, 2, 2, 2]), level: "C1", top: true });
    await page.goto("/writing");
    await expect(page.getByText("C1 · top level for now", { exact: true })).toBeVisible();
    await context.close();
  });

  test("a topic shows its level and skill", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await expect(page.getByRole("progressbar", { name: "Skills done at A1" })).toBeVisible();
    await startTopic(page).click();
    await expect(page.getByText("Topic · A1 · Introduce yourself", { exact: true })).toBeVisible();
    await expect(page.getByText("Write in Spanish, at least 50 words.", { exact: false })).toBeVisible();
    await context.close();
  });

  test("a review topic is marked as a review", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    const review: WritingPiece = { ...piece, review: true, level: "A2", skill: "Compare things" };
    await page.route("**/api/writing/tests", (route) =>
      route.request().method() === "POST" ? route.fulfill({ status: 201, json: review }) : route.fallback());
    await page.goto("/writing");
    await startTopic(page).click();
    await expect(page.getByText("Review · A2 · Compare things", { exact: true })).toBeVisible();
    await context.close();
  });

  test("a picked topic from a finished level is shown as practice, not as my next skill", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await routeLadder(page, ladder([0, 0, 0, 0, 0, 0, 0, 0], {
      next: { level: "A1", name: "Introduce yourself", about: "Give your name.", review: false },
    }));
    await page.goto("/writing");
    const today = page.getByRole("region", { name: "Today's topic" });
    await expect(today.getByText("Practice · A1", { exact: true })).toBeVisible();
    await expect(today.getByText("Your next skill", { exact: true })).toHaveCount(0);
    await context.close();
  });
});

