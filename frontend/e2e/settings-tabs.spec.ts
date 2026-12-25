import { expect, test, type Page } from "@playwright/test";
import type { Me } from "../lib/types";

const strip = (page: Page) => page.getByRole("navigation", { name: "Settings pages" });
const topNav = (page: Page) => page.getByRole("banner").getByRole("navigation", { name: "Main" });

test("/settings shows the strip with Profile current and no main tab marked", async ({ page }) => {
  await page.goto("/settings");
  await expect(strip(page).getByRole("link")).toHaveText(["Profile", "Appearance", "Anki"]);
  await expect(strip(page).locator("[aria-current=page]")).toHaveText("Profile");
  await expect(topNav(page).locator("[aria-current=page]")).toHaveCount(0);
});

for (const [tab, url, shown, hidden] of [
  ["Profile", "/settings", (p: Page) => p.getByLabel("Name"), (p: Page) => p.getByRole("radiogroup", { name: "Theme" })],
  ["Appearance", "/settings/appearance", (p: Page) => p.getByRole("radiogroup", { name: "Theme" }), (p: Page) => p.getByLabel("Name")],
  ["Anki", "/settings/anki", (p: Page) => p.getByRole("button", { name: "Connect to Anki" }), (p: Page) => p.getByLabel("Name")],
] as const) {
  test(`the ${tab} sub-tab opens ${url}`, async ({ page }) => {
    await page.goto(tab === "Profile" ? "/settings/appearance" : "/settings");
    await strip(page).getByRole("link", { name: tab }).click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(strip(page).locator("[aria-current=page]")).toHaveText(tab);
    await expect(shown(page).first()).toBeVisible();
    await expect(hidden(page)).toHaveCount(0);
  });
}

test("saving the profile updates the account menu", async ({ page }) => {
  await page.goto("/settings");
  const before = (await (await page.request.get("/api/me")).json()) as Me;
  const name = `Tab tester ${Date.now()}`;
  try {
    await page.getByLabel("Name").fill(name);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Account" }).click();
    await expect(page.getByRole("menu", { name: "Account" })).toContainText(name);
  } finally {
    await page.request.patch("/api/me", { data: { displayName: before.displayName } });
  }
});

test("a failed profile save shows the error, not Saved", async ({ page }) => {
  await page.route("**/api/me", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 400, json: { code: "bad_request", message: "Name is not allowed." } })
      : route.fallback(),
  );
  await page.goto("/settings");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Name is not allowed.");
  await expect(page.getByText("Saved", { exact: true })).toHaveCount(0);
});

for (const [hash, url, tab] of [
  ["#appearance", "/settings/appearance", "Appearance"],
] as const) {
  test(`/settings${hash} lands on ${url}`, async ({ page }) => {
    await page.goto(`/settings${hash}`);
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(strip(page).locator("[aria-current=page]")).toHaveText(tab);
  });
}

test.describe("phones", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the strip fits and the page doesn't scroll sideways", async ({ page }) => {
    await page.goto("/settings/appearance");
    await expect(strip(page).locator("[aria-current=page]")).toHaveText("Appearance");
    await expect(strip(page).locator("[aria-current=page]")).toBeInViewport();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
