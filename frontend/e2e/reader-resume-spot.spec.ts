import { expect, test, type Page } from "@playwright/test";
import { addSyncedAudio, cleanUp, createText, createVideo, openReader, pager, player, TALL, wordAt, type Created } from "./reader-helpers";

test.use({ viewport: TALL });

let created: Created | null = null;

test.afterEach(async ({ page }) => {
  await cleanUp(page, created);
  created = null;
});

const YOUTUBE = `
window.__yt = { calls: [], state: -1, time: 0 };
window.YT = { Player: class {
  constructor(el, o) {
    this.o = o;
    el.replaceWith(document.createElement("iframe"));
    setTimeout(() => o.events.onReady({ target: this }));
    setInterval(() => { if (window.__yt.state === 1) window.__yt.time += 0.25; }, 250);
  }
  set(s) { window.__yt.state = s; this.o.events.onStateChange?.({ data: s, target: this }); }
  playVideo() { window.__yt.calls.push("play"); this.set(1); }
  pauseVideo() { window.__yt.calls.push("pause"); this.set(2); }
  seekTo(s) { window.__yt.calls.push("seek:" + Math.round(s * 1000)); window.__yt.time = s; }
  getCurrentTime() { return window.__yt.time; }
  getDuration() { return 3600; }
  setPlaybackRate() {}
  destroy() {}
} };
window.onYouTubeIframeAPIReady?.();
`;

type Win = { __yt: { calls: string[]; time: number } };

const youtube = (page: Page) =>
  page.route("https://www.youtube.com/iframe_api", (route) => route.fulfill({ contentType: "text/javascript", body: YOUTUBE }));
const seekMs = async (page: Page) => Number(await player(page).getByRole("slider", { name: "Seek" }).inputValue());
const playButton = (page: Page) => player(page).getByRole("button", { name: "Play", exact: true });
const pauseButton = (page: Page) => player(page).getByRole("button", { name: "Pause" });
const ytCalls = (page: Page) => page.evaluate(() => (window as unknown as Win).__yt.calls);
const saved = async (page: Page, id: number) => (await (await page.request.get(`/api/texts/${id}`)).json()).text.progress;

async function leaveAt(page: Page, id: number, word: number, mediaMs: number) {
  const res = await page.request.post(`/api/texts/${id}/progress`, { data: { position: 2 * word, mediaMs } });
  expect(res.ok(), await res.text()).toBe(true);
}

async function reopen(page: Page, id: number) {
  await page.goto("/library");
  await openReader(page, `/read/${id}`);
}

test.describe("videos", () => {
  test("a video lesson reopens at the second I left it, on its page, with its word lit", async ({ page }) => {
    await youtube(page);
    created = await createVideo(page);
    await leaveAt(page, created.id, 603, 181_500);
    await openReader(page, `/read/${created.id}`);
    await expect(pager(page)).toContainText("Page 3 of 4");
    await expect(player(page)).toContainText("60:00");
    await expect.poll(() => seekMs(page)).toBe(181_500);
    await expect(wordAt(page, 603)).toHaveClass(/w-speaking/);
    expect(await ytCalls(page)).not.toContain("play");
    await playButton(page).click();
    await expect(pauseButton(page)).toBeVisible();
    expect((await ytCalls(page)).find((c) => c.startsWith("seek:"))).toBe("seek:181500");
  });

  test("pausing and leaving keeps the second, not the top of the page", async ({ page }) => {
    await youtube(page);
    created = await createVideo(page);
    await openReader(page, `/read/${created.id}?page=2`);
    await expect(player(page)).toContainText("60:00");
    await playButton(page).click();
    await expect.poll(() => seekMs(page)).toBeGreaterThan(76_000);
    await pauseButton(page).click();
    const at = await seekMs(page);
    await expect.poll(async () => Math.abs(((await saved(page, created!.id))?.mediaMs ?? 0) - at)).toBeLessThan(300);
    await reopen(page, created.id);
    await expect(pager(page)).toContainText("Page 2 of 4");
    await expect.poll(async () => Math.abs((await seekMs(page)) - at)).toBeLessThan(300);
  });

  test("closing the tab while it plays still keeps my spot", async ({ page, context }) => {
    await youtube(page);
    created = await createVideo(page);
    await openReader(page, `/read/${created.id}?page=3`);
    await expect(player(page)).toContainText("60:00");
    await playButton(page).click();
    await expect.poll(() => seekMs(page)).toBeGreaterThan(151_000);
    const playedTo = await page.evaluate(() => (window as unknown as Win).__yt.time * 1000);
    await page.close({ runBeforeUnload: true });
    const again = await context.newPage();
    await expect.poll(async () => (await saved(again, created!.id))?.mediaMs ?? 0).toBeGreaterThanOrEqual(playedTo - 5000);
    await youtube(again);
    await openReader(again, `/read/${created.id}`);
    await expect(pager(again)).toContainText("Page 3 of 4");
    await expect.poll(() => seekMs(again)).toBeGreaterThanOrEqual(playedTo - 5000);
    await cleanUp(again, created);
    created = null;
  });

  test("a lesson I watched to the end starts again from the beginning", async ({ page }) => {
    await youtube(page);
    created = await createVideo(page);
    await leaveAt(page, created.id, 999, 3_599_500);
    await openReader(page, `/read/${created.id}`);
    await expect(player(page)).toContainText("60:00");
    await expect(pager(page)).toContainText("Page 1 of 4");
    expect(await seekMs(page)).toBe(0);
  });

  test("a link to a page opens that page, cued to its top", async ({ page }) => {
    await youtube(page);
    created = await createVideo(page);
    await leaveAt(page, created.id, 603, 181_500);
    await openReader(page, `/read/${created.id}?page=2`);
    await expect(pager(page)).toContainText("Page 2 of 4");
    await expect(player(page)).toContainText("60:00");
    await expect.poll(() => seekMs(page)).toBe(75_000);
  });

  test("when the video can't load the text still opens on the saved page", async ({ page }) => {
    await page.route("https://www.youtube.com/iframe_api", (route) => route.abort());
    created = await createVideo(page);
    await leaveAt(page, created.id, 603, 181_500);
    await openReader(page, `/read/${created.id}`);
    await expect(pager(page)).toContainText("Page 3 of 4");
    await expect(wordAt(page, 603)).toBeVisible();
  });

  test("when saving fails nothing complains and the last saved spot is kept", async ({ page }) => {
    await youtube(page);
    created = await createVideo(page);
    await leaveAt(page, created.id, 603, 181_500);
    await page.route("**/api/texts/*/progress", (route) => route.abort());
    await openReader(page, `/read/${created.id}`);
    await expect.poll(() => seekMs(page)).toBe(181_500);
    await playButton(page).click();
    await expect.poll(() => seekMs(page)).toBeGreaterThan(182_000);
    await pauseButton(page).click();
    await expect(page.locator("p[role=alert]")).toHaveCount(0);
    await page.unroute("**/api/texts/*/progress");
    expect((await saved(page, created.id)).mediaMs).toBe(181_500);
  });
});

test("an audio lesson reopens at the second I left it", async ({ page }) => {
  created = await createText(page);
  await addSyncedAudio(page, created.id);
  await leaveAt(page, created.id, 603, 40_000);
  await openReader(page, `/read/${created.id}`);
  await expect(player(page)).toContainText("1:00");
  await expect.poll(() => seekMs(page)).toBe(40_000);
  await expect(pager(page)).toContainText("Page 3 of 4");
});

test("an audio lesson left at its last second starts again from the beginning", async ({ page }) => {
  created = await createText(page);
  await addSyncedAudio(page, created.id);
  await leaveAt(page, created.id, 999, 59_950);
  await openReader(page, `/read/${created.id}`);
  await expect(player(page)).toContainText("1:00");
  await expect(pager(page)).toContainText("Page 1 of 4");
  expect(await seekMs(page)).toBe(0);
});

test("a text lesson reopens on the page of the word I last clicked", async ({ page }) => {
  created = await createText(page);
  await openReader(page, `/read/${created.id}?page=4`);
  await expect.poll(async () => (await saved(page, created!.id))?.position).toBe(1500);
  await wordAt(page, 800).click();
  await expect.poll(async () => (await saved(page, created!.id))?.position).toBe(1600);
  await reopen(page, created.id);
  await expect(pager(page)).toContainText("Page 4 of 4");
});
