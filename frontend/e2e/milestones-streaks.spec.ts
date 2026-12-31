import { expect, test, type Page } from "@playwright/test";
import { bottomPager, cleanUp, createText, createTextWith, openReader, TALL, wordAt, type Created } from "./reader-helpers";

const HOUR = 3600;
const banner = (page: Page) => page.getByRole("banner");
const known = (page: Page) => banner(page).getByTestId("known-words");
const milestone = (page: Page) => page.getByTestId("milestone");

interface Header { knownWords: number; current: number; activeToday: boolean; calls: number; language: string | null }

async function stubHeader(page: Page, start: Partial<Header> = {}, perLanguage?: Record<string, number>): Promise<Header> {
  const h: Header = { knownWords: 10, current: 1, activeToday: true, calls: 0, language: null, ...start };
  await page.route("**/api/dashboard/header*", (route) => {
    h.calls++;
    h.language = new URL(route.request().url()).searchParams.get("language");
    const knownWords = perLanguage && h.language ? perLanguage[h.language] ?? 0 : h.knownWords;
    return route.fulfill({ json: { current: h.current, best: h.current, activeToday: h.activeToday, secondsLeftToday: HOUR, knownWords } });
  });
  return h;
}

async function moveSection(page: Page, name = "Explore") {
  await page.getByRole("navigation", { name: "Section" }).getByRole("link", { name }).click();
}

test.describe("known-word milestones", () => {
  test("reaching 100 known words shows the message once, with no picture, without blocking the page, and Keep reading closes it", async ({ page }) => {
    const h = await stubHeader(page, { knownWords: 99 });
    await page.goto("/library");
    await expect(known(page)).toHaveText("99 known");
    h.knownWords = 100;
    await moveSection(page);
    await expect(milestone(page)).toHaveAccessibleName("100 words known");
    await expect(milestone(page)).toContainText("Keep reading to reach the next one.");
    await expect(milestone(page)).not.toContainText("jar");
    await expect(milestone(page).locator("svg:not(button svg), img")).toHaveCount(0);
    await expect(milestone(page).getByRole("button", { name: "Keep reading" })).not.toBeFocused();
    const search = page.getByRole("searchbox", { name: "Search titles" });
    await search.click();
    await search.fill("still works");
    await expect(search).toHaveValue("still works");
    await expect(milestone(page)).toBeVisible();
    await milestone(page).getByRole("button", { name: "Keep reading" }).click();
    await expect(milestone(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/community/);

    h.knownWords = 99;
    await moveSection(page, "Library");
    await expect(known(page)).toHaveText("99 known");
    h.knownWords = 100;
    await moveSection(page);
    await expect(known(page)).toHaveText("100 known");
    await expect(milestone(page)).toHaveCount(0);
  });

  test("Escape closes the milestone", async ({ page }) => {
    const h = await stubHeader(page, { knownWords: 498 });
    await page.goto("/library");
    await expect(known(page)).toHaveText("498 known");
    h.knownWords = 503;
    await moveSection(page);
    await expect(milestone(page)).toHaveAccessibleName("500 words known");
    await page.keyboard.press("Escape");
    await expect(milestone(page)).toHaveCount(0);
  });

  test("Escape pressed the instant the milestone appears closes it", async ({ page }) => {
    await page.addInitScript(() => {
      new MutationObserver((records) => {
        for (const r of records) {
          for (const n of r.addedNodes) {
            if (!(n instanceof Element) || !n.matches("[data-testid=milestone]")) continue;
            (window as unknown as { sawMilestone: boolean }).sawMilestone = true;
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
          }
        }
      }).observe(document, { childList: true, subtree: true });
    });
    const h = await stubHeader(page, { knownWords: 498 });
    await page.goto("/library");
    await expect(known(page)).toHaveText("498 known");
    h.knownWords = 503;
    await moveSection(page);
    await expect.poll(() => page.evaluate(() => (window as unknown as { sawMilestone?: boolean }).sawMilestone ?? false)).toBe(true);
    await expect(milestone(page)).toHaveCount(0);
  });

  test("passing two milestones at once shows only the higher one", async ({ page }) => {
    const h = await stubHeader(page, { knownWords: 480 });
    await page.goto("/library");
    await expect(known(page)).toHaveText("480 known");
    h.knownWords = 1020;
    await moveSection(page);
    await expect(milestone(page)).toHaveAccessibleName("1,000 words known");
    await expect(milestone(page)).toHaveCount(1);
  });

  test("a milestone seen in another language still shows in this one, but not one seen in this one", async ({ page }) => {
    const h = await stubHeader(page, { knownWords: 999 });
    await page.goto("/library");
    await expect(known(page)).toHaveText("999 known");
    const language = h.language ?? "";
    await page.evaluate((lang) => {
      localStorage.setItem("polly-milestones:zz", JSON.stringify([100, 500, 1000]));
      localStorage.setItem(`polly-milestones:${lang}`, JSON.stringify([100, 500]));
    }, language);
    h.knownWords = 1000;
    await moveSection(page);
    await expect(milestone(page)).toHaveAccessibleName("1,000 words known");
    await expect.poll(() => page.evaluate((lang) => JSON.parse(localStorage.getItem(`polly-milestones:${lang}`)!), language)).toEqual([100, 500, 1000]);
  });

  test("the close button closes the milestone", async ({ page }) => {
    const h = await stubHeader(page, { knownWords: 4990 });
    await page.goto("/library");
    await expect(known(page)).toHaveText("4,990 known");
    h.knownWords = 5010;
    await moveSection(page);
    await expect(milestone(page)).toHaveAccessibleName("5,000 words known");
    await milestone(page).getByRole("button", { name: "Close" }).click();
    await expect(milestone(page)).toHaveCount(0);
  });

  test("with reduce motion on, the milestone still shows", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const h = await stubHeader(page, { knownWords: 99 });
    await page.goto("/library");
    await expect(known(page)).toHaveText("99 known");
    h.knownWords = 100;
    await moveSection(page);
    await expect(milestone(page)).toHaveAccessibleName("100 words known");
  });
});

test.describe("streaks", () => {
  test("keeping a streak shows a message with no picture that goes away by itself", async ({ page }) => {
    const h = await stubHeader(page, { current: 6, activeToday: false });
    await page.goto("/library");
    await expect(banner(page).getByTestId("streak-flame")).toHaveAttribute("data-state", "fading");
    Object.assign(h, { current: 7, activeToday: true });
    await moveSection(page);
    const toast = page.getByRole("status").filter({ hasText: "7-day streak kept" });
    await expect(toast).toContainText("Come back tomorrow to make it 8.");
    await expect(toast.locator("svg:not(button svg), img")).toHaveCount(0);
    await expect(toast).toHaveCount(0, { timeout: 15_000 });
    await moveSection(page, "Library");
    await expect(page.getByText("7-day streak kept")).toHaveCount(0);
  });

  test("the streak message can be closed", async ({ page }) => {
    const h = await stubHeader(page, { current: 2, activeToday: false });
    await page.goto("/library");
    await expect(banner(page).getByTestId("streak-flame")).toHaveAttribute("data-state", "fading");
    Object.assign(h, { current: 3, activeToday: true });
    await moveSection(page);
    const toast = page.getByRole("status").filter({ hasText: "3-day streak kept" });
    await toast.getByRole("button", { name: "Close" }).click();
    await expect(toast).toHaveCount(0);
  });

  test("starting a streak says it started", async ({ page }) => {
    const h = await stubHeader(page, { current: 0, activeToday: false });
    await page.goto("/library");
    await expect(banner(page).getByTestId("streak-flame")).toHaveAttribute("data-state", "out");
    Object.assign(h, { current: 1, activeToday: true });
    await moveSection(page);
    await expect(page.getByRole("status").filter({ hasText: "Streak started" })).toBeVisible();
    await expect(page.getByText(/streak kept/)).toHaveCount(0);
  });
});

test.describe("marking a word known", () => {
  let created: Created | null = null;
  test.afterEach(async ({ page }) => cleanUp(page, created));
  test.use({ viewport: TALL });

  async function knownOnSave(page: Page, h: Header) {
    await page.route("**/api/vocabulary", async (route) => {
      if (route.request().method() === "POST" && route.request().postDataJSON().status === "known") h.knownWords++;
      await route.fallback();
    });
  }

  async function recordMovement(page: Page) {
    await page.addInitScript(() => {
      const w = window as unknown as { moved: string[] };
      w.moved = [];
      document.addEventListener("animationstart", (e) => w.moved.push(e.animationName), true);
      new MutationObserver((records) => {
        for (const r of records) for (const n of r.addedNodes) if (n instanceof Element && n.matches("[data-testid=polly-flight]")) w.moved.push("flight");
      }).observe(document, { childList: true, subtree: true });
    });
    return () => page.evaluate(() => (window as unknown as { moved: string[] }).moved);
  }

  test("from the popup raises the count by one, with nothing flying or wobbling", async ({ page }) => {
    const h = await stubHeader(page);
    await knownOnSave(page, h);
    const moved = await recordMovement(page);
    created = await createTextWith(page, (w) => `${w(0)} ${w(1)} ${w(2)}.`);
    await openReader(page, `/read/${created.id}`);
    await wordAt(page, 1).click();
    await expect(known(page)).toHaveText("10 known");
    const before = (await moved()).length;
    await page.getByRole("button", { name: "Known", exact: true }).click();
    await expect(known(page)).toHaveText("11 known");
    await page.waitForTimeout(500);
    await expect(known(page)).toHaveText("11 known");
    expect((await moved()).slice(before).filter((m) => m === "flight" || m.includes("wobble"))).toEqual([]);
  });

  test("with the K key raises the count by one, with nothing flying", async ({ page }) => {
    const h = await stubHeader(page);
    await knownOnSave(page, h);
    const moved = await recordMovement(page);
    created = await createTextWith(page, (w) => `${w(0)} ${w(1)} ${w(2)}.`);
    await openReader(page, `/read/${created.id}`);
    await wordAt(page, 2).click();
    await expect(page.getByRole("button", { name: "Known", exact: true })).toBeVisible();
    await page.keyboard.press("k");
    await expect(known(page)).toHaveText("11 known");
    expect(await moved()).not.toContain("flight");
  });

  test("turning a page that marks many words known raises the count", async ({ page }) => {
    const h = await stubHeader(page);
    await page.route("**/mark-known", async (route) => {
      h.knownWords += 40;
      await route.fallback();
    });
    created = await createText(page);
    await openReader(page, `/read/${created.id}`);
    await expect(known(page)).toHaveText("10 known");
    await bottomPager(page).getByRole("button", { name: "Next page" }).click();
    await expect(known(page)).toHaveText("50 known");
  });
});
