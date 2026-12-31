import { expect, test, type Locator, type Page } from "@playwright/test";
import { cleanUp, createTextWith, openReader, wordAt, type Created } from "./reader-helpers";
import { map, openInFrench } from "./vocab-map-helpers";

const HOUR = 3600;
const known = (page: Page) => page.getByRole("banner").getByTestId("known-words");

function rgb(colour: string): [number, number, number] {
  const [r, g, b] = colour.match(/\d+(\.\d+)?/g)!.map(Number);
  return [r, g, b];
}

function hue(colour: string): number {
  const [r, g, b] = rgb(colour).map((c) => c / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

function luminance(colour: string): number {
  const [r, g, b] = rgb(colour).map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

async function expectHoney(element: Locator, property: "backgroundColor" | "fill" = "backgroundColor") {
  const colour = await element.evaluate((el, p) => getComputedStyle(el)[p], property);
  expect(hue(colour), colour).toBeGreaterThanOrEqual(30);
  expect(hue(colour), colour).toBeLessThanOrEqual(50);
}

async function stubHeader(page: Page, knownWords: { value: number }) {
  await page.route("**/api/dashboard/header*", (route) =>
    route.fulfill({ json: { current: 1, best: 1, activeToday: true, secondsLeftToday: HOUR, knownWords: knownWords.value } }));
}

const tiles = (page: Page) => page.getByRole("banner").getByRole("link", { name: "Polygossa home" }).getByTestId("letter-tiles");

test("the tab icon is the letter tiles", async ({ page }) => {
  await page.goto("/library");
  const href = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect(href).toMatch(/^\/mark\.svg/);
  const res = await page.request.get(href!);
  expect(res.headers()["content-type"]).toContain("image/svg+xml");
  const svg = await res.text();
  expect(svg.match(/<rect /g)).toHaveLength(4);
  expect([...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1])).toEqual(["P", "O", "L", "Y"]);
  await expect(page.locator('link[href^="/favicon.ico"]')).toHaveCount(0);
});

test("the top bar shows four letter tiles just before the brand name, silent to screen readers", async ({ page }) => {
  await page.goto("/library");
  const home = page.getByRole("banner").getByRole("link", { name: "Polygossa home" });
  await expect(home).toHaveText("Polygossa.");
  const mark = tiles(page);
  await expect(mark).toBeVisible();
  await expect(mark).toHaveAttribute("aria-hidden", "true");
  await expect(home.getByRole("img")).toHaveCount(0);
  const tile = mark.locator("[data-letter]");
  await expect(tile).toHaveCount(4);
  expect(await tile.evaluateAll((els) => els.map((e) => e.getAttribute("data-letter")))).toEqual(["P", "O", "L", "Y"]);
  const shown = await tile.evaluateAll((els) => els.map((e) => getComputedStyle(e, "::before").content));
  expect(shown).toEqual(['"P"', '"O"', '"L"', '"Y"']);
  const boxes = await Promise.all((await tile.all()).map(async (t) => (await t.boundingBox())!));
  expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(1);
  expect(boxes[1].x).toBeGreaterThan(boxes[0].x);
  expect(Math.abs(boxes[0].x - boxes[2].x)).toBeLessThan(1);
  expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
  await expectHoney(tile.first());
  const card = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.background = "var(--card)";
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });
  for (const t of (await tile.all()).slice(1)) {
    expect(await t.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(card);
  }
  for (const t of await tile.all()) {
    expect(await t.evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth))).toBeGreaterThan(0);
  }
  const gap = await mark.evaluate((el) => {
    const text = [...el.parentElement!.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!;
    const range = document.createRange();
    range.selectNodeContents(text);
    return range.getBoundingClientRect().left - el.getBoundingClientRect().right;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan(16);
  const offset = await mark.evaluate((el) => {
    const text = [...el.parentElement!.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!;
    const range = document.createRange();
    range.selectNodeContents(text);
    const [t, m] = [range.getBoundingClientRect(), el.getBoundingClientRect()];
    return Math.abs((t.top + t.bottom) / 2 - (m.top + m.bottom) / 2);
  });
  expect(offset).toBeLessThan(3);
  const letterSize = await tile.first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(letterSize).toBeGreaterThanOrEqual(10);
});

test.describe("in the dark theme", () => {
  test.use({ colorScheme: "dark" });

  test("the tiles' outline and letters stand out from the page and the honey tile", async ({ page }) => {
    await page.goto("/library");
    const tile = tiles(page).locator("[data-letter]");
    await expect(tile).toHaveCount(4);
    const page_ = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const [honey, plain] = [tile.first(), tile.nth(1)];
    expect(contrast(await honey.evaluate((el) => getComputedStyle(el, "::before").color), await honey.evaluate((el) => getComputedStyle(el).backgroundColor))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(await plain.evaluate((el) => getComputedStyle(el, "::before").color), await plain.evaluate((el) => getComputedStyle(el).backgroundColor))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(await plain.evaluate((el) => getComputedStyle(el).borderTopColor), page_)).toBeGreaterThanOrEqual(3);
  });
});

test("the Known badge on the Words list is honey", async ({ page }) => {
  await page.goto("/vocabulary");
  const me = await (await page.request.get("/api/me")).json();
  const term = `miel${Date.now()}`;
  const res = await page.request.post("/api/vocabulary", { data: { language: me.targetLanguage ?? "es", term, status: "known" } });
  expect(res.ok(), await res.text()).toBe(true);
  const { id } = await res.json();
  try {
    await page.goto("/vocabulary?status=known");
    const row = page.locator("li").filter({ hasText: term });
    await expectHoney(row.getByRole("combobox", { name: "Status" }));
  } finally {
    await page.request.delete(`/api/vocabulary/${id}`);
  }
});

test.describe("in the reader", () => {
  let created: Created | null = null;
  test.afterEach(async ({ page }) => cleanUp(page, created));

  test("the Known button in the word popup is honey once picked", async ({ page }) => {
    created = await createTextWith(page, (w) => `${w(0)} ${w(1)}.`);
    await openReader(page, `/read/${created.id}`);
    await wordAt(page, 0).click();
    const knownButton = page.getByRole("button", { name: "Known", exact: true });
    await knownButton.click();
    await expect(knownButton).toHaveClass(/bg-known/);
    await expectHoney(knownButton);
  });
});

test("the vocabulary map's key shows known as deep honey and learning paler", async ({ page }) => {
  await openInFrench(page);
  const swatch = (name: string) => map(page).getByTestId("map-legend").locator("span").filter({ hasText: name }).locator("i");
  await expectHoney(swatch("Known"));
  const colour = (name: string) => swatch(name).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(luminance(await colour("Known"))).toBeLessThan(luminance(await colour("Learning")));
});

test("the known count is plain text that still links to the Words list and reads as before", async ({ page }) => {
  await stubHeader(page, { value: 1234 });
  await page.goto("/library");
  await expect(known(page)).toHaveText("1,234 known");
  await expect(known(page)).toHaveAccessibleName("1,234 known words");
  await expect(known(page)).toHaveAttribute("href", "/vocabulary");
  await expect(known(page).locator("svg, img")).toHaveCount(0);
  await expect(page.getByTestId("honey-jar")).toHaveCount(0);
  await known(page).click();
  await page.waitForURL("**/vocabulary");
});

test("the known count goes up with nothing wobbling", async ({ page }) => {
  const count = { value: 10 };
  await stubHeader(page, count);
  await page.goto("/library");
  await expect(known(page)).toHaveText("10 known");
  count.value = 11;
  await page.getByRole("navigation", { name: "Section" }).getByRole("link", { name: "Explore" }).click();
  await expect(known(page)).toHaveText("11 known");
  const moving = await known(page).evaluate((el) => [el, ...el.querySelectorAll("*")].filter((e) => getComputedStyle(e).animationName !== "none").length);
  expect(moving).toBe(0);
});

async function emptyWords(page: Page) {
  await page.route("**/api/vocabulary?*", (route) =>
    route.request().method() === "GET" ? route.fulfill({ json: { items: [], total: 0, page: 0, size: 50 } }) : route.continue());
}

test("an empty list shows its unchanged message with no picture", async ({ page }) => {
  await emptyWords(page);
  await page.goto("/vocabulary");
  const empty = page.getByTestId("empty").filter({ hasText: "No words here yet" });
  await expect(empty).toContainText("Words you click while reading appear here.");
  await expect(empty.locator("svg, img")).toHaveCount(0);
});

async function nothingDue(page: Page) {
  await page.route("**/api/review/queue*", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/review/stats*", (route) => route.fulfill({
    json: { dueWords: 0, reviewedToday: 3, dailyGoal: 20, goalMet: false, streak: 1, history: [], wordsInAnki: 0 },
  }));
}

test("finishing review says all caught up, with no picture", async ({ page }) => {
  await nothingDue(page);
  await page.goto("/review");
  const empty = page.getByTestId("empty").filter({ hasText: "All caught up!" });
  await expect(empty).toBeVisible();
  await expect(empty.locator("svg, img")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test("the all-caught-up buttons stay on screen", async ({ page }) => {
    await nothingDue(page);
    await page.goto("/review");
    const empty = page.getByTestId("empty").filter({ hasText: "All caught up!" });
    for (const button of [empty.getByRole("button", { name: "Practise ahead" }), empty.getByRole("link", { name: "Read something new" })]) {
      await button.scrollIntoViewIfNeeded();
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
    }
  });
});
