import { expect, test, type Locator, type Page } from "@playwright/test";
import type { WritingFix } from "../lib/writing-types";
import { correcting, finished, startPiece, writingLearner } from "./writing-helpers";
import { fixBox, openMistake, rewrite } from "./writing-inline-helpers";
import { revisionBox } from "./writing-improve-helpers";

const untouched: WritingFix = { fixed: false, attempts: 0 };

test("a revision starts from my own accepted wording", async ({ browser }) => {
  const { context, page } = await writingLearner(browser);
  const t = await startPiece(page, "free");
  const done = finished(t, "Tengo la perro y yo soy ido.");
  const mine = "Tengo un perro y yo he ido.";
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [{ ...done, improve: { suggestions: {}, start: mine } }] }));
  await page.goto("/writing");
  await page.getByRole("region", { name: "Past writing" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Revise my writing" }).click();
  await expect(revisionBox(page)).toHaveValue(mine);
  await context.close();
});

async function whole(page: Page, locator: Locator, bars: number) {
  const box = (await locator.boundingBox())!;
  const top = (await page.getByRole("banner").boundingBox())!;
  return box.y >= top.y + top.height && box.y + box.height <= page.viewportSize()!.height - bars;
}

for (const { width, height, bars } of [{ width: 1280, height: 720, bars: 0 }, { width: 390, height: 800, bars: 65 }]) {
  test(`after a fix, its explanation and the next box are both on screen (${width} wide)`, async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await page.setViewportSize({ width, height });
    const t = await startPiece(page, "topic");
    const text = `Tengo la perro. Luego yo soy ido. ${"Después cenamos juntos en la cocina. ".repeat(width > 768 ? 8 : 3)}`;
    await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [correcting(t, text, [untouched, untouched])] }));
    await page.route(/\/api\/writing\/tests\/\d+\/fixes/, (route) =>
      route.fulfill({ json: correcting(t, text, [{ fixed: true, attempts: 0, rewrite: "el perro" }, untouched]) }));
    await page.goto("/writing");
    await (await openMistake(page, "la perro")).fill("el perro");
    await expect(rewrite(page, "yo soy ido")).toBeFocused();
    const said = page.getByRole("status").filter({ hasText: "Perro is masculine." });
    await expect.poll(() => whole(page, said, bars)).toBe(true);
    await expect.poll(() => whole(page, fixBox(page), bars)).toBe(true);
    await context.close();
  });
}
