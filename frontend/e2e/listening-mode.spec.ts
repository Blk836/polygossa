import { expect, test, type Page } from "@playwright/test";
import { addUntimedAudio, caught, hidden, LISTEN, paused, play, playing, replayButton, revealButton, settings, shown, viewChoice } from "./listen-helpers";
import { addSyncedAudio, article, cleanUp, createText, createVideo, fakeYouTube, openReader, pager, setReaderCookie, TALL, type Created } from "./reader-helpers";
import { after, before, current, firstWordOf, markKnownCalls, nextSentence, onSentence, previousSentence, sentenceNav, sentenceWord } from "./sentence-helpers";

let created: Created | null = null;

test.use({ viewport: TALL });

test.afterEach(async ({ page }) => {
  await cleanUp(page, created);
  created = null;
});

async function openListen(page: Page, opts: { cookie?: string; path?: string; audio?: number | "untimed" } = {}) {
  await setReaderCookie(page, opts.cookie ? `${LISTEN}%26${opts.cookie}` : LISTEN);
  created = await createText(page, 300);
  if (opts.audio === "untimed") await addUntimedAudio(page, created.id);
  else await addSyncedAudio(page, created.id, opts.audio ?? 60);
  await openReader(page, `/read/${created.id}${opts.path ?? ""}`);
}

test.describe("choosing it", () => {
  test("Listen is a third View choice, blurs the sentence in focus and is remembered for the next lesson's first paint", async ({ page }) => {
    created = await createText(page, 300);
    await addSyncedAudio(page, created.id, 60);
    await openReader(page, `/read/${created.id}`);
    await settings(page).click();
    await expect(viewChoice(page, "Pages")).toHaveAttribute("aria-checked", "true");
    await viewChoice(page, "Listen").click();
    await expect(viewChoice(page, "Listen")).toHaveAttribute("aria-checked", "true");
    await expect(pager(page)).toHaveCount(0);
    await expect(sentenceNav(page)).toContainText("1 / 30");
    await hidden(current(page));
    const cookies = await page.context().cookies();
    expect(decodeURIComponent(cookies.find((c) => c.name === "lector_reader")!.value)).toContain("view=listen");

    const html = await (await page.request.get(`/read/${created.id}`)).text();
    expect(html).toContain('data-listen="hidden"');
  });

  test("switching to Listen keeps my place", async ({ page }) => {
    await setReaderCookie(page, "view%3Dsentences%26known%3D0");
    created = await createText(page, 300);
    await addSyncedAudio(page, created.id, 60);
    await openReader(page, `/read/${created.id}?page=7`);
    await settings(page).click();
    await viewChoice(page, "Listen").click();
    await expect(sentenceNav(page)).toContainText("7 / 30");
    await hidden(current(page));
  });

  test("a lesson with no audio can't be listened to, and a remembered Listen opens it readable in Sentences", async ({ page }) => {
    await setReaderCookie(page, LISTEN);
    created = await createText(page, 300);
    await openReader(page, `/read/${created.id}`);
    await onSentence(page, 1, 30);
    await expect(current(page)).not.toHaveAttribute("data-listen", "hidden");
    await sentenceWord(page, 1, 2).click();
    await expect(page.getByTestId("meanings")).toBeVisible();
    await page.keyboard.press("Escape");
    await settings(page).click();
    await expect(viewChoice(page, "Listen")).toBeDisabled();
    await expect(page.getByText("This lesson has no audio to listen to")).toBeVisible();
    await expect(viewChoice(page, "Sentences")).toHaveAttribute("aria-checked", "true");
    const cookies = await page.context().cookies();
    expect(decodeURIComponent(cookies.find((c) => c.name === "lector_reader")!.value)).toContain("view=listen");
  });

  test("a lesson whose audio isn't matched to its words can't be listened to", async ({ page }) => {
    await openListen(page, { audio: "untimed" });
    await expect(current(page)).not.toHaveAttribute("data-listen", "hidden");
    await settings(page).click();
    await expect(viewChoice(page, "Listen")).toBeDisabled();
    await expect(page.getByText("This lesson's audio isn't matched to its text yet")).toBeVisible();
  });
});

test.describe("hidden until revealed", () => {
  test("the sentence in focus and the next are blurred, and give nothing away", async ({ page }) => {
    await openListen(page, { path: "?page=5", cookie: "known%3D0" });
    await hidden(current(page));
    await hidden(after(page));
    await hidden(before(page));
    await expect(current(page).locator(".listen-blur")).toHaveAttribute("aria-hidden", "true");
    await expect(current(page).locator(".listen-blur")).toHaveAttribute("inert", "");
    await expect(current(page).locator("[data-i]")).toHaveCount(0);
    await expect(article(page).locator(".w-new")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tap to see the translation" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Sentence translations with Pro" })).toHaveCount(0);
    const text = await page.locator("main").innerText();
    expect(text).not.toContain(created!.word(firstWordOf(5) + 1));
  });

  for (const [how, act] of [
    ["clicking Reveal", (page: Page) => revealButton(page).click()],
    ["pressing Enter", (page: Page) => page.keyboard.press("Enter")],
    ["tapping the blurred sentence", (page: Page) => current(page).click()],
  ] as const) {
    test(`${how} reveals the sentence in focus, and its words click as in the sentence view`, async ({ page }) => {
      await openListen(page, { cookie: "known%3D0" });
      await hidden(current(page));
      await act(page);
      await shown(current(page));
      await expect(sentenceWord(page, 1, 2)).toHaveClass(/w-new/);
      await sentenceWord(page, 1, 2).click();
      await expect(page.getByTestId("meanings")).toBeVisible();
    });
  }

  test("revealing doesn't reveal the next sentence, and going back shows a revealed one readable", async ({ page }) => {
    await openListen(page, { cookie: "known%3D0" });
    await revealButton(page).click();
    await nextSentence(page).click();
    await expect(sentenceNav(page)).toContainText("2 / 30");
    await hidden(current(page));
    await shown(before(page));
    await previousSentence(page).click();
    await expect(sentenceNav(page)).toContainText("1 / 30");
    await shown(current(page));
  });

  test("reveals last for one visit: reopening the lesson starts blurred", async ({ page }) => {
    await openListen(page, { cookie: "known%3D0" });
    await revealButton(page).click();
    await nextSentence(page).click();
    await revealButton(page).click();
    await shown(current(page));
    await openReader(page, `/read/${created!.id}`);
    await expect(sentenceNav(page)).toContainText("2 / 30");
    await hidden(current(page));
  });

  test("with reduced motion, revealing doesn't animate", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openListen(page, { cookie: "known%3D0" });
    await revealButton(page).click();
    await expect.poll(() => current(page).locator(".listen-in").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
  });

  test("without reduced motion, revealing fades the sentence in", async ({ page }) => {
    await openListen(page, { cookie: "known%3D0" });
    await revealButton(page).click();
    await expect.poll(() => current(page).locator(".listen-in").evaluate((e) => getComputedStyle(e).animationName)).toBe("listen-in");
  });
});

test.describe("playing and pausing", () => {
  test("playback stops at the end of every sentence and asks; revealing mid-sentence doesn't stop it", async ({ page }) => {
    await openListen(page, { cookie: "known%3D0" });
    await expect(page.getByRole("checkbox", { name: "Pause after each sentence" })).toHaveCount(0);
    await play(page);
    await playing(page);
    await expect(caught(page)).toHaveCount(0);
    await revealButton(page).click();
    await playing(page);
    await paused(page);
    await expect(sentenceNav(page)).toContainText("1 / 30");
    await shown(current(page));
    await expect(replayButton(page)).toBeVisible();
  });

  test("a sentence not yet revealed stops at its end and asks whether I caught it", async ({ page }) => {
    await openListen(page, { cookie: "known%3D0" });
    await play(page);
    await paused(page);
    await expect(sentenceNav(page)).toContainText("1 / 30");
    await hidden(current(page));
    await expect(caught(page)).toBeVisible();
    await expect(replayButton(page)).toBeVisible();
    await expect(revealButton(page)).toBeVisible();
  });

  test("Replay plays the sentence again, keeps it blurred, and stops at its end again", async ({ page }) => {
    await openListen(page, { cookie: "known%3D0" });
    await play(page);
    await paused(page);
    await replayButton(page).click();
    await playing(page);
    await hidden(current(page));
    await paused(page);
    await expect(sentenceNav(page)).toContainText("1 / 30");
    await page.keyboard.press("r");
    await playing(page);
  });

  for (const [how, act] of [
    ["Space", (page: Page) => page.keyboard.press(" ")],
    ["the right arrow", (page: Page) => page.keyboard.press("ArrowRight")],
    ["Next sentence", (page: Page) => nextSentence(page).click()],
  ] as const) {
    test(`after the pause, ${how} carries on with the next sentence, blurred and playing`, async ({ page }) => {
      await openListen(page, { cookie: "known%3D0" });
      await play(page);
      await paused(page);
      await act(page);
      await expect(sentenceNav(page)).toContainText("2 / 30");
      await hidden(current(page));
      await playing(page);
    });
  }

  test("moving back plays the earlier sentence from its start", async ({ page }) => {
    await openListen(page, { path: "?page=5", cookie: "known%3D0" });
    await page.keyboard.press("ArrowLeft");
    await expect(sentenceNav(page)).toContainText("4 / 30");
    await playing(page);
    await paused(page);
    await expect(sentenceNav(page)).toContainText("4 / 30");
  });
});

test.describe("known words: only what I revealed", () => {
  const range = (n: number) => ({ fromToken: 2 * firstWordOf(n), toToken: 2 * firstWordOf(n + 1) - 1 });

  test("moving on from a revealed sentence marks its blue words known", async ({ page }) => {
    const calls = markKnownCalls(page);
    await openListen(page);
    await revealButton(page).click();
    await nextSentence(page).click();
    await expect.poll(() => calls).toContainEqual(range(1));
    await previousSentence(page).click();
    await expect(sentenceWord(page, 1, 1)).toHaveClass(/w-known/);
  });

  test("moving on from a sentence I never revealed marks nothing, by hand or after the pause", async ({ page }) => {
    const calls = markKnownCalls(page);
    await openListen(page);
    await nextSentence(page).click();
    await expect(sentenceNav(page)).toContainText("2 / 30");
    await playing(page);
    await paused(page);
    await page.keyboard.press(" ");
    await expect(sentenceNav(page)).toContainText("3 / 30");
    await page.waitForTimeout(300);
    expect(calls).toHaveLength(0);
    await previousSentence(page).click();
    await previousSentence(page).click();
    await revealButton(page).click();
    await expect(sentenceWord(page, 1, 1)).toHaveClass(/w-new/);
  });

  test("with the setting off, moving on from a revealed sentence marks nothing", async ({ page }) => {
    const calls = markKnownCalls(page);
    await openListen(page, { cookie: "known%3D0" });
    await revealButton(page).click();
    await nextSentence(page).click();
    await expect(sentenceNav(page)).toContainText("2 / 30");
    await page.waitForTimeout(300);
    expect(calls).toHaveLength(0);
  });

  test("the last sentence shows the usual finish prompt", async ({ page }) => {
    await openListen(page, { path: "?page=30", cookie: "known%3D0" });
    await expect(page.locator('[data-finish="prompt"]')).toContainText("Finished reading?");
    await expect(page.locator('[data-finish="prompt"]')).toContainText("will be marked as known");
    await expect(page.getByRole("button", { name: "Finish lesson" })).toBeVisible();
  });
});

test("a video lesson in Listen blurs the transcript and turns off the video's own captions", async ({ page }) => {
  await fakeYouTube(page);
  await setReaderCookie(page, `${LISTEN}%26known%3D0`);
  created = await createVideo(page, 300);
  await openReader(page, `/read/${created.id}`);
  await hidden(current(page));
  await expect.poll(() => page.evaluate(() => (window as unknown as { __unloaded?: string[] }).__unloaded ?? [])).toContain("captions");
});

test("switching to Sentences shows everything and stops pausing after each sentence", async ({ page }) => {
  await openListen(page, { path: "?page=5", cookie: "known%3D0" });
  await hidden(current(page));
  await settings(page).click();
  await viewChoice(page, "Sentences").click();
  await page.keyboard.press("Escape");
  await expect(sentenceNav(page)).toContainText("5 / 30");
  await expect(current(page)).not.toHaveAttribute("data-listen", "hidden");
  await expect(sentenceWord(page, 5, 1)).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Pause after each sentence" })).not.toBeChecked();
});
