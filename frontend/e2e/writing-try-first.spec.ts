import { expect, test, type Page } from "@playwright/test";
import type { WritingCorrection, WritingFix, WritingPiece } from "../lib/writing-types";
import { correcting, startPiece, writingLearner } from "./writing-helpers";
import { fixBox, mistake, rewrite } from "./writing-inline-helpers";

const CONTENT = "Hay plusiers gatos y la perro duerme.";
const TWO: WritingCorrection[] = [
  { original: "plusiers", kind: "Spelling" },
  { original: "la perro" },
];
const none = (): WritingFix[] => [{ fixed: false, attempts: 0 }, { fixed: false, attempts: 0 }];

function shape(piece: WritingPiece, fixes: WritingFix[], corrections: WritingCorrection[]): WritingPiece {
  const base = correcting(piece, CONTENT, fixes);
  return { ...base, correctionsLeft: fixes.filter((f) => !f.fixed).length, grade: { ...base.grade!, corrections } };
}

async function open(page: Page) {
  const piece = await startPiece(page, "topic");
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [shape(piece, none(), TWO)] }));
  await page.goto("/writing");
  await expect(page.getByText("Corrections to do: 2")).toBeVisible();
  return piece;
}

test.describe("trying before being helped", () => {
  test("a mistake first shows only its kind", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    await open(page);
    await expect(mistake(page, "plusiers")).toHaveAttribute("title", "Spelling");
    await expect(mistake(page, "la perro")).toHaveAttribute("title", "Something's wrong here");
    await mistake(page, "plusiers").click();
    await expect(fixBox(page)).toContainText("Spelling");
    await expect(fixBox(page).locator("mark")).toHaveCount(0);
    await context.close();
  });

  test("a wrong Check brings the explanation, the whole word and what is missing", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await open(page);
    const tried: WritingFix = { fixed: false, attempts: 1, rewrite: "plusier", checked: "plusier", hint: "One more letter.",
      marks: [{ start: 0, end: 7, missingLetter: true }] };
    await page.route("**/api/writing/tests/*/fixes", (route) => route.fulfill({
      json: shape(piece, [tried, none()[1]], [{ ...TWO[0], explanation: "The u is missing." }, TWO[1]]),
    }));
    await mistake(page, "plusiers").click();
    await rewrite(page, "plusiers").fill("plusier");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(fixBox(page)).toContainText("The u is missing.");
    await expect(fixBox(page)).toContainText("A letter is missing");
    await expect(fixBox(page).locator("mark")).toHaveText(["plusier"]);
    await rewrite(page, "plusiers").fill("plusieurs");
    await expect(fixBox(page).getByText("A letter is missing")).toHaveCount(0);
    await context.close();
  });

  test("a right first try shows its explanation under the text", async ({ browser }) => {
    const { context, page } = await writingLearner(browser);
    const piece = await open(page);
    await page.route("**/api/writing/tests/*/fixes", (route) => route.fulfill({
      json: shape(piece, [{ fixed: true, attempts: 0, rewrite: "plusieurs" }, none()[1]],
        [{ ...TWO[0], corrected: "plusieurs", explanation: "Plusieurs has a u before the r." }, TWO[1]]),
    }));
    await mistake(page, "plusiers").click();
    await rewrite(page, "plusiers").fill("plusieurs");
    await expect(page.getByRole("status").filter({ hasText: "Plusieurs has a u before the r." })).toBeVisible();
    await expect(rewrite(page, "la perro")).toBeFocused();
    await context.close();
  });
});
