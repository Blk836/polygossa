import type { Page } from "@playwright/test";

export const mistake = (page: Page, original: string) =>
  page.getByRole("region", { name: "Your corrections" }).getByRole("button", { name: original, exact: true });
export const fixBox = (page: Page) => page.getByRole("group", { name: /^Fix “/ });
export const rewrite = (page: Page, original: string) => page.getByRole("textbox", { name: `Rewrite “${original}”` });

export async function openMistake(page: Page, original: string) {
  await mistake(page, original).click();
  return rewrite(page, original);
}
