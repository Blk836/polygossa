import { expect, test, type Page } from "@playwright/test";

const bar = (page: Page) => page.getByRole("progressbar", { name: "Import progress" });
const percent = async (page: Page) => Number(await bar(page).getAttribute("aria-valuenow"));
const importButton = (page: Page) => page.getByRole("button", { name: /^Import and start/ });

async function holdImport(page: Page, path: string) {
  let finish = (_: { status: number; json: unknown }) => {};
  const result = new Promise<{ status: number; json: unknown }>((resolve) => (finish = resolve));
  await page.route(`**/api/texts${path}`, async (route) =>
    route.request().method() === "POST" ? route.fulfill(await result) : route.fallback());
  return (status: number, json: unknown) => finish({ status, json });
}

async function progress(page: Page) {
  const now: { step: string | null; broken: boolean; polls: number } = { step: "READING", broken: false, polls: 0 };
  await page.route("**/api/texts/import-progress/*", (route) => {
    now.polls++;
    return now.broken ? route.fulfill({ status: 502, json: { code: "backend_unavailable", message: "no" } })
      : route.fulfill({ json: { step: now.step, videoSeconds: 600 } });
  });
  return now;
}

async function startVideo(page: Page) {
  await page.goto("/import?mode=youtube");
  await page.getByRole("textbox", { name: "YouTube link" }).fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await importButton(page).click();
}

test("a video's import names each step, only moves forward, and opens the lesson", async ({ page }) => {
  const created = await page.request.post("/api/texts", {
    data: { title: "Progress lesson", language: "fr", content: "Bonjour.", isPublic: false },
  });
  const { id } = await created.json();
  const finish = await holdImport(page, "/import-youtube");
  const now = await progress(page);
  await startVideo(page);
  let last = 0;
  for (const [step, label] of [["READING", "Reading the video"], ["UPDATING_DOWNLOADER", "Updating the YouTube downloader"],
    ["DOWNLOADING", "Downloading the audio"], ["TRANSCRIBING", "Transcribing the audio"], ["PREPARING", "Preparing your lesson"]]) {
    now.step = step;
    await expect(page.getByRole("status").filter({ hasText: label })).toBeVisible();
    await expect(bar(page)).toHaveAttribute("aria-valuetext", label);
    const value = await percent(page);
    expect(value).toBeGreaterThanOrEqual(last);
    expect(value).toBeLessThan(100);
    last = value;
  }
  await expect(page.getByText("Still working")).toHaveCount(0);
  finish(201, { id });
  await expect(page).toHaveURL(new RegExp(`/read/${id}`));
  await page.request.delete(`/api/texts/${id}`);
});

test("a failed import removes the bar, says why and can be tried again", async ({ page }) => {
  const finish = await holdImport(page, "/import-youtube");
  await progress(page);
  await startVideo(page);
  await expect(bar(page)).toBeVisible();
  finish(422, { code: "no_captions", message: "No French captions found" });
  await expect(page.getByText("No French captions found")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await expect(importButton(page)).toBeEnabled();
});

test("when progress can't be read the bar stays put and the import still finishes", async ({ page }) => {
  const finish = await holdImport(page, "/import-youtube");
  const now = await progress(page);
  now.step = "DOWNLOADING";
  await startVideo(page);
  await expect(bar(page)).toHaveAttribute("aria-valuetext", "Downloading the audio");
  now.broken = true;
  const polls = now.polls;
  await expect.poll(() => now.polls).toBeGreaterThan(polls + 1);
  const stuck = await percent(page);
  await expect.poll(() => now.polls).toBeGreaterThan(polls + 3);
  expect(await percent(page)).toBe(stuck);
  finish(422, { code: "x", message: "It did finish" });
  await expect(page.getByText("It did finish")).toBeVisible();
});

test("a slow text import shows a bar without a percentage, still under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const finish = await holdImport(page, "");
  await page.goto("/import");
  await page.getByRole("textbox", { name: "Title" }).fill("Slow");
  await page.getByRole("textbox", { name: "Text", exact: true }).fill("Bonjour.");
  await importButton(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Importing" })).toBeVisible();
  await expect(bar(page)).toBeVisible();
  expect(await bar(page).getAttribute("aria-valuenow")).toBeNull();
  const fill = bar(page).locator("div");
  await expect(fill).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(fill).toHaveCSS("animation-name", "import-slide");
  finish(422, { code: "x", message: "Done waiting" });
  await expect(page.getByText("Done waiting")).toBeVisible();
});
