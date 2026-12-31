import { expect, test } from "@playwright/test";
import { contrast, correcting, showSkills, writingLearner, startFree, startPiece, startTopic } from "./writing-helpers";
import { fixBox, openMistake } from "./writing-inline-helpers";

test.describe("writing polish", () => {
  test("after the answer is shown, a wrong copy says which word differs", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [correcting(piece, "Tengo la perro y yo soy ido.", [
      { fixed: true, attempts: 0, rewrite: "el perro" },
      { fixed: false, attempts: 2, rewrite: "yo he io", checked: "yo he io", marks: [{ start: 6, end: 8 }] },
    ])] }));
    await page.goto("/writing");
    await openMistake(page, "yo soy ido");
    await expect(fixBox(page)).toContainText("yo soy ido → yo he ido");
    await expect(fixBox(page).locator("mark")).toHaveText(["io"]);
    await context.close();
  });

  test("today's topic is the main card and free writing a slim row under it", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing");
    const topic = page.getByRole("region", { name: "Today's topic" });
    const free = page.getByRole("region", { name: "Free writing" });
    const t = (await topic.boundingBox())!;
    const f = (await free.boundingBox())!;
    expect(f.y).toBeGreaterThan(t.y + t.height - 1);
    expect(Math.abs(f.width - t.width)).toBeLessThan(2);
    expect(f.height).toBeLessThan(120);

    const bar = topic.getByRole("progressbar", { name: "Skills done at A1" });
    await expect(bar).toHaveAttribute("aria-valuenow", "0");
    await expect(bar).toHaveAttribute("aria-valuemax", "8");
    await showSkills(page);
    await expect(topic.getByRole("list", { name: "Skills at this level" }).getByRole("listitem")).toHaveCount(8);

    const get = startTopic(page);
    const all = topic.getByRole("link", { name: "See all topics" });
    const g = (await get.boundingBox())!;
    const a = (await all.boundingBox())!;
    expect(Math.abs(g.y + g.height / 2 - (a.y + a.height / 2))).toBeLessThan(4);
    expect(a.x).toBeGreaterThan(g.x);
    expect(await contrast(all)).toBeGreaterThanOrEqual(4.5);
    await expect(startFree(page)).toBeVisible();
    await context.close();
  });

  test("See all topics stays readable in the light theme", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/writing");
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    expect(await contrast(page.getByRole("link", { name: "See all topics" }))).toBeGreaterThanOrEqual(4.5);
    await context.close();
  });

  test("All topics shows each skill's passes as dots", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.goto("/writing/topics");
    const heading = page.getByRole("tabpanel").getByRole("heading", { name: "Introduce yourself · 0 of 2" });
    await expect(heading.getByTestId("pass-dots").locator("span")).toHaveCount(2);
    await context.close();
  });
});
