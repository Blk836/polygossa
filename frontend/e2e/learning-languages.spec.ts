import { expect, test, type Locator, type Page } from "@playwright/test";

const FIVE = ["English", "Spanish", "French", "German", "Portuguese"];
const FIVE_NATIVE = ["English", "Español", "Français", "Deutsch", "Português"];

const optionNames = (select: Locator) =>
  select.locator("option").evaluateAll((os) => os.map((o) => o.textContent ?? "").filter((t) => t !== "—"));

async function expectFive(page: Page, path: string, select: (page: Page) => Locator) {
  await page.goto(path);
  await expect(select(page)).toBeVisible();
  expect(await optionNames(select(page))).toEqual(FIVE);
}

test("the top-bar switcher offers the five languages", async ({ page }) => {
  await page.goto("/library");
  await page.getByRole("banner").getByRole("button", { name: /Change language/ }).click();
  const items = page.getByRole("menu", { name: "Language" }).getByRole("menuitemradio");
  await expect(items).toHaveCount(5);
  for (const [i, name] of FIVE_NATIVE.entries()) await expect(items.nth(i)).toContainText(name);
});

test("onboarding offers the five languages", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "What are you learning?" })).toBeVisible();
  const choices = page.getByRole("main").getByRole("button", { pressed: false });
  await expect(choices).toHaveCount(5);
  for (const name of FIVE_NATIVE) await expect(page.getByRole("button", { name: new RegExp(name) })).toBeVisible();
  for (const name of ["日本語", "中文", "한국어"]) await expect(page.getByRole("button", { name: new RegExp(name) })).toHaveCount(0);
});

test("the import form offers the five languages", async ({ page }) => {
  await expectFive(page, "/import", (p) => p.getByRole("main").getByLabel("Language"));
});

test("Settings offers the five as a learning language, and all native languages", async ({ page }) => {
  await expectFive(page, "/settings", (p) => p.getByLabel("Main language you're learning"));
  const native = await page.locator("select").nth(1).locator("option").allTextContents();
  expect(native).toEqual(expect.arrayContaining(["日本語", "中文", "한국어"]));
  expect(native.some((n) => n.includes("Italiano") || n.includes("Italian"))).toBe(false);
});

test("a new class offers the five languages", async ({ page }) => {
  await expectFive(page, "/classes", (p) => p.getByRole("main").getByLabel("Language"));
});

test("a new playlist offers the five languages", async ({ page }) => {
  await expectFive(page, "/playlists", (p) => p.getByRole("main").getByLabel("Language"));
});
