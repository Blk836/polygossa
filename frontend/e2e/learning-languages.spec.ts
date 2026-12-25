import { expect, test, type Locator, type Page } from "@playwright/test";

const optionNames = (select: Locator) =>
  select.locator("option").evaluateAll((os) => os.map((o) => o.textContent ?? "").filter((t) => t !== "—"));

async function expectFrenchOnly(page: Page, path: string, select: (page: Page) => Locator) {
  await page.goto(path);
  await expect(select(page)).toBeVisible();
  expect(await optionNames(select(page))).toEqual(["French"]);
}

test("the import form offers French only", async ({ page }) => {
  await expectFrenchOnly(page, "/import", (p) => p.getByRole("main").getByLabel("Language"));
});

test("a new playlist is French, with no language to pick", async ({ page }) => {
  await page.goto("/playlists");
  await expect(page.getByRole("main").getByLabel("Playlist name")).toBeVisible();
  await expect(page.getByRole("main").getByLabel("Language")).toHaveCount(0);
});

test("Settings still offers every native language", async ({ page }) => {
  await page.goto("/settings");
  const native = await page.getByLabel("Your native language").locator("option").allTextContents();
  expect(native).toEqual(expect.arrayContaining(["English", "日本語", "中文", "한국어"]));
  expect(native.some((n) => n.includes("Italiano") || n.includes("Italian"))).toBe(false);
});
