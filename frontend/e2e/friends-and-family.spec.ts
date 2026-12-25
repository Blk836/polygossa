import { expect, test, type Page } from "@playwright/test";

const SELLING = /upgrade|\bpro\b|subscription|pricing|see plans|free plan|no credit card/i;

async function noSelling(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("main")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await page.locator("body").innerText()).not.toMatch(SELLING);
}

test("the home address opens the app's home page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/community$/);
  await expect(page.getByRole("heading", { name: "Learn a language" })).toHaveCount(0);
});

for (const path of ["/terms", "/privacy", "/settings/subscription", "/settings/privacy", "/classes", "/forum", "/forum/new"]) {
  test(`${path} is not found`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
  });
}

test("Settings has no Subscription or Privacy section, and no language you're learning", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Appearance" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Subscription" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Privacy" })).toHaveCount(0);
  await expect(page.getByText("Main language you're learning")).toHaveCount(0);
  await expect(page.getByText("Download my data")).toHaveCount(0);
  await expect(page.getByText("Delete account")).toHaveCount(0);
});

test("the navigation has no Forum or Classes, and the top bar no language switch", async ({ page }) => {
  await page.goto("/library");
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("link", { name: "Progress" })).toBeVisible();
  await expect(banner.getByRole("link", { name: "Forum" })).toHaveCount(0);
  await expect(banner.getByRole("button", { name: /Change language/ })).toHaveCount(0);
  await banner.getByRole("button", { name: /account/i }).click();
  await expect(page.getByRole("menuitem", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Classes" })).toHaveCount(0);
});

for (const path of ["/review", "/writing", "/vocabulary", "/dashboard", "/settings", "/settings/anki", "/import"]) {
  test(`${path} says nothing about plans or upgrading`, async ({ page }) => {
    await noSelling(page, path);
  });
}

test("sign-up and sign-in offer email and password only, with no legal links", async ({ browser }) => {
  for (const path of ["/signup", "/login"]) {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    await context.route("**/api/auth/dev-login", (route) => route.fulfill({ status: 404, body: "" }));
    const page = await context.newPage();
    await page.goto(path);
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Terms|Privacy/ })).toHaveCount(0);
    expect(await page.locator("body").innerText()).not.toMatch(SELLING);
    await context.close();
  }
});

test("onboarding starts French without asking for a language", async ({ page }) => {
  await page.goto("/library");
  const me = await (await page.request.get("/api/me")).json();
  await page.route("**/api/me", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ json: { ...me, targetLanguage: "fr" } })
      : route.fulfill({ json: { ...me, targetLanguage: null } }),
  );
  await page.goto("/onboarding");
  await expect(page.getByRole("button", { name: /Spanish|German|Portuguese|English/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /which language/i })).toHaveCount(0);
});
