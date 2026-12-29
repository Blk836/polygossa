import { expect, test, type Locator } from "@playwright/test";
import { correcting, writingLearner, startFree, startPiece, startTopic } from "./writing-helpers";
import { fixBox, openMistake } from "./writing-inline-helpers";

async function contrast(locator: Locator): Promise<number> {
  return locator.evaluate((el) => {
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 4).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    let bg: number[] = [];
    for (let n: Element | null = el; n; n = n.parentElement) {
      const c = rgb(getComputedStyle(n).backgroundColor);
      if (c.length === 3 || (c.length === 4 && c[3] > 0.5)) {
        bg = c;
        break;
      }
    }
    const fg = lum(rgb(getComputedStyle(el).color));
    const back = lum(bg.length ? bg : [255, 255, 255]);
    return (Math.max(fg, back) + 0.05) / (Math.min(fg, back) + 0.05);
  });
}

test.describe("writing polish", () => {
  test("after the answer is shown, a wrong copy says which word differs", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await startPiece(page, "topic");
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [correcting(piece, "Tengo la perro y yo soy ido.", [
      { fixed: true, attempts: 0, rewrite: "el perro" },
      { fixed: false, attempts: 3, rewrite: "yo he io", hint: "“io” should be “ido”.", answer: "yo he ido" },
    ])] }));
    await page.goto("/writing");
    await openMistake(page, "yo soy ido");
    await expect(fixBox(page)).toContainText("The correction is “yo he ido”. Type it to finish.");
    await expect(fixBox(page)).toContainText("Not quite. “io” should be “ido”.");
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
    await expect(topic.getByRole("list", { name: "Skills at this level" }).getByRole("listitem")).toHaveCount(8);

    const get = startTopic(page);
    const all = topic.getByRole("link", { name: "See all topics" });
    const g = (await get.boundingBox())!;
    const a = (await all.boundingBox())!;
    expect(Math.abs(g.y - a.y)).toBeLessThan(4);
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
