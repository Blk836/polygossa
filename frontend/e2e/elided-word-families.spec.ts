import { expect, test, type Page } from "@playwright/test";
import { article, cleanUp, letters, openReader, type Created } from "./reader-helpers";

let created: Created | null = null;

test.afterEach(async ({ page }) => {
  await cleanUp(page, created);
  created = null;
});

const popup = (page: Page) => page.locator("[data-word-popup]");
const word = (page: Page, text: string) => article(page).locator("span.w").filter({ hasText: new RegExp(`^${text}$`) }).first();

async function frenchText(page: Page, content: (base: string) => string): Promise<Created & { base: string }> {
  await page.goto("/library");
  const prefix = `z${letters(Math.floor(Math.random() * 26 ** 4))}x`;
  const base = `${prefix}écriture`;
  const res = await page.request.post("/api/texts", {
    data: { title: `Elision check ${prefix}`, language: "fr", content: content(base), isPublic: false, category: "other" },
  });
  expect(res.ok(), await res.text()).toBe(true);
  return { id: (await res.json()).id, language: "fr", prefix, word: () => base, base };
}

async function save(page: Page, term: string, status: "learning" | "known") {
  const res = await page.request.post("/api/vocabulary", { data: { language: "fr", term, displayTerm: term, status } });
  expect(res.ok(), await res.text()).toBe(true);
}

test("an elided form shows its base word's colour", async ({ page }) => {
  const c = (created = await frenchText(page, (b) => `Un atelier d'${b}. L'${b} et ${b}.`));
  await save(page, c.base, "learning");
  await openReader(page, `/read/${c.id}`);

  for (const form of [`d'${c.base}`, `L'${c.base}`, c.base]) await expect(word(page, form)).toHaveClass(/\bw-learning\b/);
});

test("clicking an elided form shows and saves the base word, looked up in its sentence", async ({ page }) => {
  const c = (created = await frenchText(page, (b) => `Un atelier d'${b}. L'${b} et ${b}.`));
  await openReader(page, `/read/${c.id}`);
  const looked = page.waitForRequest((r) => r.url().includes("/api/dictionary?"));

  await word(page, `d'${c.base}`).click();

  await expect(popup(page).getByText(c.base, { exact: true }).first()).toBeVisible();
  const params = new URL((await looked).url()).searchParams;
  expect(params.get("term")).toBe(c.base);
  expect(params.get("before")).toBe("Un atelier d'");
  for (const form of [`d'${c.base}`, `L'${c.base}`, c.base]) await expect(word(page, form)).toHaveClass(/\bw-learning\b/);
  const saved = await (await page.request.get(`/api/vocabulary?language=fr&q=${c.prefix}`)).json();
  expect(saved.items.map((e: { term: string; displayTerm: string }) => `${e.term}|${e.displayTerm}`)).toEqual([`${c.base}|${c.base}`]);
});

test("a reflexive form keeps its own colour", async ({ page }) => {
  const c = (created = await frenchText(page, (b) => `Je m'${b} et ${b}.`));
  await save(page, c.base, "known");
  await openReader(page, `/read/${c.id}`);

  await expect(word(page, c.base)).toHaveClass(/\bw-known\b/);
  await expect(word(page, `m'${c.base}`)).toHaveClass(/\bw-new\b/);
});
