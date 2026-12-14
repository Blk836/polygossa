import { expect, type Page } from "@playwright/test";
import { player, silentWav } from "./reader-helpers";
import { current } from "./sentence-helpers";

export const LISTEN = "view%3Dlisten";

export async function addUntimedAudio(page: Page, id: number) {
  const upload = await page.request.post(`/api/texts/${id}/audio`, {
    multipart: { file: { name: "silence.wav", mimeType: "audio/wav", buffer: silentWav(60) } },
  });
  expect(upload.ok(), await upload.text()).toBe(true);
}

export const settings = (page: Page) => page.getByRole("button", { name: "Reader settings" });
export const viewChoice = (page: Page, name: string) => page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name });
export const revealButton = (page: Page) => page.getByRole("button", { name: "Reveal" });
export const replayButton = (page: Page) => page.getByRole("button", { name: "Replay", exact: true });
export const caught = (page: Page) => page.getByText("Did you catch it?");
export const playing = (page: Page) => expect(player(page).getByRole("button", { name: "Pause" })).toBeVisible();
export async function play(page: Page) {
  await player(page).getByRole("button", { name: "Play", exact: true }).click();
  await playing(page);
}
export const paused = (page: Page) => expect(player(page).getByRole("button", { name: "Play", exact: true })).toBeVisible({ timeout: 10_000 });

export async function hidden(where: ReturnType<typeof current>) {
  await expect(where).toHaveAttribute("data-listen", "hidden");
  await expect(where.locator(".listen-blur")).toHaveCount(1);
  const blur = await where.locator(".listen-blur").evaluate((e) => getComputedStyle(e).filter);
  expect(blur).toMatch(/blur\((\d+)px\)/);
  expect(Number(/blur\((\d+)px\)/.exec(blur)![1])).toBeGreaterThanOrEqual(8);
}

export const shown = (where: ReturnType<typeof current>) => expect(where).toHaveAttribute("data-listen", "shown");
