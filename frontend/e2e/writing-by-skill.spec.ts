import { expect, test, type Locator, type Page } from "@playwright/test";
import type { WritingCard, WritingLadder, WritingPiece } from "../lib/writing-types";
import { answerFor, correcting, finished, results, startFree, startPiece, startTopic, writingBox, writingLearner } from "./writing-helpers";
import { improveButton, marked, open, part, revisionBox, routeSuggestions, scores, TIPS, yourText } from "./writing-improve-helpers";

const A2 = ["Tell what happened", "Describe an experience", "Make plans", "Invite, accept or decline", "Compare things",
  "Give directions and instructions", "Make a simple formal request", "Then and now"];
const A1 = ["Introduce yourself", "Describe a person", "Describe a place"];

const today = (page: Page) => page.getByRole("region", { name: "Today's topic" });
const past = (page: Page) => page.getByRole("region", { name: "Past writing" });
const tab = (page: Page, name: string) => past(page).getByRole("tab", { name, exact: true });
const group = (page: Page, name: string) => past(page).getByRole("region", { name });
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const ladder = (passes: number[], extra: Partial<WritingLadder> = {}): WritingLadder => ({
  level: "A2", top: false, revisit: [],
  skills: A2.map((name, i) => ({ key: `s${i}`, name, passed: passes[i] ?? 0, needed: 2 })),
  next: { level: "A2", name: A2[0], about: "Say what you did, in order.", review: false },
  ...extra,
});
const routeLadder = (page: Page, l: WritingLadder) => page.route("**/api/writing/ladder?language=es", (route) => route.fulfill({ json: l }));

let made = 0;
const card = (over: Partial<WritingCard> = {}): WritingCard => {
  made += 1;
  return {
    id: 9_000_000 + made, kind: "topic", language: "es", level: "A1", skill: A1[1], topic: `Subject ${made}`, review: false,
    startedAt: new Date(Date.UTC(2026, 0, 1) - made * 86_400_000).toISOString(), status: "finished", begins: "Hola.", points: 17, latestPoints: 17, outOf: 20, passed: true, ...over,
  };
};
const free = (over: Partial<WritingCard> = {}) => card({ kind: "free", level: undefined, skill: undefined, topic: undefined, passed: undefined, points: 12, latestPoints: 12, outOf: 15, ...over });
const routeHistory = (page: Page, pieces: WritingCard[]) => page.route("**/api/writing/history?language=es", (route) =>
  route.fulfill({ json: { skills: [...A1.map((name) => ({ level: "A1", name })), ...A2.map((name) => ({ level: "A2", name }))], pieces } }));

test.describe("the start page leads with the next skill", () => {
  test("it names the skill, says what it practises, and gives a topic in it", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    await expect(today(page)).toContainText("Your next skill");
    await expect(today(page).getByRole("heading", { name: "Introduce yourself" })).toBeVisible();
    await expect(today(page)).toContainText("Give your name");
    await startTopic(page).click();
    await expect(page.getByText("Topic · A1 · Introduce yourself", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Meeting a new classmate" })).toBeVisible();
    await page.getByRole("button", { name: "← Writing", exact: true }).click();
    await expect(today(page).getByRole("heading", { name: "Introduce yourself" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue today's topic" })).toBeVisible();
    await context.close();
  });

  test("a review says so", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await routeLadder(page, ladder([], { next: { level: "A1", name: "Describe a place", about: "Say what there is.", review: true } }));
    await page.goto("/writing");
    await expect(today(page)).toContainText("Review · A1");
    await expect(today(page).getByRole("heading", { name: "Describe a place" })).toBeVisible();
    await expect(today(page)).not.toContainText("Your next skill");
    await context.close();
  });

  test("progress is one line until I open it, and every pass shows in the bar", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await routeLadder(page, ladder([1, 0, 2, 2, 2]));
    await page.goto("/writing");
    await expect(page.getByText("A2 · 3 of 8 skills", { exact: true })).toBeVisible();
    const bar = page.getByRole("progressbar", { name: "Skills done at A2" });
    await expect(bar).toHaveAttribute("aria-valuenow", "3");
    const widths = await bar.evaluate((el) => [...el.children].map((s) => Math.round((100 * s.firstElementChild!.getBoundingClientRect().width) / s.getBoundingClientRect().width)));
    expect(widths).toEqual([50, 0, 100, 100, 100, 0, 0, 0]);
    const skills = page.getByRole("list", { name: "Skills at this level" });
    await expect(skills).toHaveCount(0);
    await expect(page.getByText("Score 16/20")).toHaveCount(0);
    await page.getByRole("button", { name: "Show skills" }).click();
    await expect(skills.getByRole("listitem").first()).toHaveText("Tell what happened · 1 of 2");
    await expect(page.getByText("Score 16/20")).toBeVisible();
    await page.getByRole("button", { name: "Hide skills" }).click();
    await expect(skills).toHaveCount(0);
    await context.close();
  });

  test("without the next skill, everything else still works", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.route("**/api/writing/ladder?language=es", (route) => route.fulfill({ status: 503, json: { code: "x", message: "Busy" } }));
    await routeHistory(page, [card()]);
    await page.goto("/writing");
    await expect(tab(page, "A1 · 1 piece")).toBeVisible();
    await expect(startFree(page)).toBeEnabled();
    await startTopic(page).click();
    await expect(writingBox(page)).toBeVisible();
    await context.close();
  });
});

test.describe("past writing by level and skill", () => {
  test("it has a tab for each level I wrote at, the one I'm at, and free writing", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await routeLadder(page, ladder([]));
    await routeHistory(page, [...Array.from({ length: 45 }, () => card()), free({ begins: "Querida Ana", readsLike: "A2" }), free(), free()]);
    await page.goto("/writing");
    await expect(past(page).getByRole("tab")).toHaveText(["A1 · 45 pieces", "A2 · none yet", "Free writing · 3 pieces"]);
    await expect(tab(page, "A1 · 45 pieces")).toHaveAttribute("aria-selected", "true");
    await expect(past(page).getByRole("listitem")).toHaveCount(45);
    await tab(page, "A2 · none yet").click();
    await expect(past(page)).toContainText("Your A2 pieces will go here.");
    await tab(page, "Free writing · 3 pieces").click();
    await expect(past(page).getByRole("listitem")).toHaveCount(3);
    await expect(past(page).getByRole("listitem").first()).toContainText(/Querida Ana.*reads like A2.*12\/15/);
    await context.close();
  });

  test("a level lists its skills in teaching order, with names, scores, reviews and old tests", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await routeLadder(page, ladder([]));
    await routeHistory(page, [
      card({ topic: "Your best friend", points: 14, latestPoints: 18, revised: true }),
      card({ topic: "Your neighbour", points: 15, latestPoints: 15, passed: false }),
      card({ topic: "Your room", skill: A1[2], review: true }),
      card({ topic: "Meeting a new classmate", skill: A1[0], status: "ungraded", points: undefined, latestPoints: undefined, passed: undefined }),
      card({ kind: "test", skill: undefined, topic: "An old situation", passed: undefined }),
    ]);
    await page.goto("/writing");
    await expect(past(page).getByRole("heading", { level: 3 })).toHaveText([A1[0], A1[1], A1[2], "Timed test"]);
    const person = group(page, A1[1]).getByRole("listitem");
    await expect(person.first()).toContainText(/Your best friend.*first try 14.*Passed.*18\/20/);
    await expect(person.nth(1)).toContainText(/Your neighbour.*15\/20/);
    await expect(person.nth(1)).not.toContainText("Passed");
    await expect(group(page, A1[2])).toContainText("Review");
    await expect(group(page, A1[0])).toContainText("Not graded yet");
    await expect(group(page, "Timed test")).toContainText("An old situation");
    const good = await person.first().getByText("18/20").evaluate((el) => getComputedStyle(el).color);
    expect(good).not.toBe(await person.nth(1).getByText("15/20").evaluate((el) => getComputedStyle(el).color));

    const name = async () => (await group(page, A1[1]).getByRole("heading").boundingBox())!;
    const row = async () => (await person.first().boundingBox())!;
    expect((await row()).x).toBeGreaterThan((await name()).x + 50);
    await page.setViewportSize({ width: 375, height: 800 });
    expect((await row()).y).toBeGreaterThan((await name()).y + (await name()).height - 1);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await context.close();
  });

  test("a high score that isn't a pass says so, and a long skill name keeps its space", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await routeLadder(page, ladder([]));
    await routeHistory(page, [
      card({ level: "A2", skill: A2[5], points: 18, latestPoints: 18, passed: false }),
      card({ level: "A2", skill: A2[6] }),
    ]);
    await page.goto("/writing");
    await expect(group(page, A2[5]).getByRole("listitem")).toContainText(/not a pass yet.*18\/20/);
    await expect(group(page, A2[6])).not.toContainText("not a pass yet");
    const name = (await group(page, A2[5]).getByRole("heading").boundingBox())!;
    const text = await group(page, A2[5]).getByRole("heading").evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().bottom;
    });
    const section = (await group(page, A2[5]).boundingBox())!;
    expect(name.height).toBeGreaterThan(50);
    expect(section.y + section.height - text).toBeGreaterThanOrEqual(10);
    await context.close();
  });

  test("with only a draft there is no past writing", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await startPiece(page, "free");
    await page.goto("/writing");
    await expect(startFree(page)).toBeVisible();
    await expect(past(page)).toHaveCount(0);
    await context.close();
  });

  test("if the full list can't be loaded, I still see the latest pieces and am told", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [finished(t, "Hola.")] }));
    await page.route("**/api/writing/history?language=es", (route) => route.fulfill({ status: 503, json: { code: "x", message: "Busy" } }));
    await page.goto("/writing");
    await expect(past(page)).toContainText("Meeting a new classmate");
    await expect(past(page)).toContainText("Older pieces couldn't be loaded.");
    await context.close();
  });
});

test.describe("opening an old piece and coming back", () => {
  test("it opens at the top, and back returns to the same tab at that piece", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    const old = card({ id: t.id, topic: "The one I open", startedAt: "2020-01-01T00:00:00Z" });
    await routeLadder(page, ladder([]));
    await routeHistory(page, [card({ level: "A2", skill: A2[0] }), ...Array.from({ length: 30 }, () => card()), old]);
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [] }));
    await page.route(`**/api/writing/tests/${t.id}`, (route) => route.fulfill({ json: { ...finished(t, "Hola."), topic: old.topic, skill: old.skill, startedAt: old.startedAt } }));
    await page.goto("/writing");
    await expect(tab(page, "A2 · 1 piece")).toHaveAttribute("aria-selected", "true");
    await tab(page, "A1 · 31 pieces").click();
    const row = past(page).getByRole("button", { name: /The one I open/ });
    await row.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
    await row.click();
    await expect(page.getByTestId("writing-score")).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByRole("button", { name: "← Writing", exact: true }).click();
    await expect(tab(page, "A1 · 31 pieces")).toHaveAttribute("aria-selected", "true");
    await expect(past(page).getByRole("button", { name: /The one I open/ })).toBeInViewport();
    await context.close();
  });

  test("a piece that can't be opened says so and leaves the list", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const old = card({ topic: "Gone" });
    await routeHistory(page, [old]);
    await page.route(`**/api/writing/tests/${old.id}`, (route) => route.fulfill({ status: 503, json: { code: "x", message: "The server is busy, try again." } }));
    await page.goto("/writing");
    await past(page).getByRole("button", { name: /Gone/ }).click();
    await expect(past(page).getByText("The server is busy, try again.")).toBeInViewport();
    await expect(past(page).getByRole("button", { name: /Gone/ })).toBeEnabled();
    await context.close();
  });

  test("a new piece handed in shows in its own level's tab when I come back", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t: WritingPiece = { ...(await startPiece(page, "topic")), level: "A2", skill: A2[0] };
    await routeLadder(page, ladder([]));
    await routeHistory(page, [card()]);
    await page.route("**/api/writing/tests", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 201, json: t }) : route.fallback()));
    await page.route("**/api/writing/tests/*/submit", (route) => route.fulfill({ json: finished(t, answerFor(t)) }));
    await page.goto("/writing");
    await expect(tab(page, "A1 · 1 piece")).toHaveAttribute("aria-selected", "true");
    await startTopic(page).click();
    await writingBox(page).fill(answerFor(t));
    await page.getByRole("button", { name: "Submit" }).click();
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [finished(t, answerFor(t))] }));
    await results(page).click();
    await expect(tab(page, "A2 · 1 piece")).toHaveAttribute("aria-selected", "true");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await context.close();
  });
});

test.describe("the finished piece", () => {
  const show = async (page: Page, given: [number, number, number, number], found: Record<string, { advice: string }[]> = {}, comment?: string) => {
    const t = await startPiece(page, "topic");
    const piece = marked(t, given, { improve: { suggestions: {} } });
    piece.grade!.tips = [{ original: "muy bueno", better: "buenísimo", explanation: "More natural here.", part: "vocabulary" }];
    if (comment) piece.grade!.rubric[0].comment = comment;
    const state = await open(page, piece);
    await routeSuggestions(page, state, found);
    await page.goto(`/writing?piece=${t.id}`);
    await expect(page.getByTestId("writing-score")).toBeVisible();
  };

  test("my text comes right after the score, before the score for each part", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await show(page, [5, 5, 5, 5]);
    const ys = [];
    for (const l of [page.getByRole("heading", { name: "Meeting a new classmate" }), page.getByRole("region", { name: "Result" }), yourText(page), page.getByRole("list", { name: "Scores" }), results(page)]) {
      ys.push((await l.boundingBox())!.y);
    }
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    await context.close();
  });

  test("an optional tip on a full score starts closed, and no suggestions link shows", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await show(page, [5, 5, 5, 5]);
    await expect(page.getByText("buenísimo")).toHaveCount(0);
    await scores(page).nth(2).getByRole("button", { name: "See 1 optional tip" }).click();
    await expect(page.getByText("buenísimo")).toBeVisible();
    await expect(page.getByRole("button", { name: /\d suggestions?/ })).toHaveCount(0);
    await context.close();
  });

  test("the score links down to my suggestions, and revising opens right under them", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.setViewportSize({ width: 390, height: 700 });
    await show(page, [5, 4, 4, 5], { grammar: [{ advice: "Check your genders." }], vocabulary: TIPS.vocabulary });
    await expect(part(page, "Grammar")).toBeVisible();
    await page.getByRole("region", { name: "Result" }).getByRole("button", { name: "3 suggestions" }).click();
    await expect(page.getByText("Check your genders.")).toBeInViewport();
    await expect.poll(async () => {
      const row = (await scores(page).nth(1).boundingBox())!;
      const header = (await page.getByRole("banner").boundingBox())!;
      return row.y - (header.y + header.height);
    }).toBeGreaterThanOrEqual(0);
    await page.getByRole("button", { name: "Revise my writing" }).click();
    await expect(revisionBox(page)).toBeInViewport();
    await expect(page.getByText("Check your genders.")).toBeVisible();
    await expect(improveButton(page, "Grammar")).toHaveAttribute("aria-expanded", "true");
    const list = (await page.getByRole("list", { name: "Scores" }).boundingBox())!;
    const box = (await page.getByRole("region", { name: "Revise your writing" }).boundingBox())!;
    expect(box.y - (list.y + list.height)).toBeLessThan(30);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await context.close();
  });

  test("a long comment leaves the bars beside the part's name", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await show(page, [5, 5, 5, 5], {}, "You said where you are and what there is to see. ".repeat(6));
    const row = scores(page).first();
    expect((await row.boundingBox())!.height).toBeGreaterThan(70);
    const middle = async (l: Locator) => { const b = (await l.boundingBox())!; return b.y + b.height / 2; };
    expect(Math.abs((await middle(row.locator("[aria-hidden]").first())) - (await middle(row.getByText("Task", { exact: true }))))).toBeLessThanOrEqual(3);
    await context.close();
  });

  test("a topic to finish correcting still comes first", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const t = await startPiece(page, "topic");
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [correcting(t, "Tengo la perro y yo soy ido.")] }));
    await page.goto("/writing");
    await page.getByRole("button", { name: "← Writing", exact: true }).click();
    const notice = (await page.getByRole("region", { name: "Unfinished piece" }).boundingBox())!;
    expect(notice.y).toBeLessThan((await today(page).boundingBox())!.y);
    await context.close();
  });
});
