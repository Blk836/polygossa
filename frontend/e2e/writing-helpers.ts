import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import type { WritingCorrection, WritingFix, WritingPiece } from "../lib/writing-types";

export async function writingLearner(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } });
  const email = `writing-${Date.now()}-${Math.random().toString(36).slice(2)}@test.co`;
  const signup = await context.request.post("/api/auth/signup", { data: { email, password: "password123", displayName: "Writer" } });
  expect(signup.ok(), await signup.text()).toBe(true);
  expect((await context.request.patch("/api/me", { data: { targetLanguage: "es", tours: false } })).ok()).toBe(true);
  return { context, page: await context.newPage() };
}

export async function startPiece(page: Page, kind: "free" | "topic"): Promise<WritingPiece> {
  const res = await page.request.post("/api/writing/tests", { data: { language: "es", kind } });
  expect(res.ok(), await res.text()).toBe(true);
  return (await res.json()) as WritingPiece;
}

export const answerFor = (t: WritingPiece) => Array.from({ length: t.minWords + 5 }, (_, i) => (i % 2 ? "gato" : "perro")).join(" ");

const RUBRIC = (["grammar", "vocabulary", "coherence"] as const).map((criterion) => ({ criterion, score: 4, comment: "Good." }));

export const MISTAKES: WritingCorrection[] = [
  { original: "la perro", corrected: "el perro", explanation: "Perro is masculine." },
  { original: "yo soy ido", corrected: "yo he ido", explanation: "Use haber for the perfect." },
];

export function correcting(t: WritingPiece, content: string, fixes: WritingFix[] = MISTAKES.map(() => ({ fixed: false, attempts: 0 }))): WritingPiece {
  return {
    ...t,
    status: "correcting",
    content,
    wordCount: content.split(" ").length,
    submittedAt: new Date().toISOString(),
    correctionsLeft: fixes.filter((f) => !f.fixed).length,
    fixes,
    points: 12,
    outOf: 15,
    grade: {
      score: 58,
      level: "A2",
      summary: "Watch your genders.",
      rubric: RUBRIC,
      corrections: MISTAKES.map((m, i) => ({ ...m, corrected: fixes[i].fixed || fixes[i].attempts ? m.corrected : null })),
      correctedText: null,
      tips: [{ original: "muy bueno", better: "buenísimo", explanation: "More natural here." }],
    },
  };
}

export function finished(t: WritingPiece, content: string): WritingPiece {
  return {
    ...t,
    status: "finished",
    content,
    wordCount: content.split(" ").length,
    submittedAt: new Date().toISOString(),
    correctionsLeft: 0,
    points: 12,
    outOf: 15,
    fixes: MISTAKES.map((m) => ({ fixed: true, attempts: 0, rewrite: m.corrected! })),
    grade: { score: 58, level: "A2", summary: "Watch your genders.", rubric: RUBRIC, corrections: MISTAKES, correctedText: "El perro y yo he ido.", tips: [] },
  };
}

export function holdSubmit(page: Page, answers: ((t: WritingPiece) => { status: number; json: unknown } | null)[], t: WritingPiece) {
  const state = { calls: 0, release: () => {} };
  const released = new Promise<void>((resolve) => (state.release = resolve));
  void page.route("**/api/writing/tests/*/submit", async (route) => {
    const answer = answers[Math.min(state.calls, answers.length - 1)];
    state.calls += 1;
    await released;
    const reply = answer(t);
    if (reply) await route.fulfill({ status: reply.status, json: reply.json });
    else await route.fallback();
  });
  return state;
}

export const ok = (content: string) => (t: WritingPiece) => ({ status: 200, json: finished(t, content) });
export const failure = () => ({ status: 503, json: { code: "unavailable", message: "The server is busy, try again." } });

export const writingBox = (page: Page) => page.getByRole("textbox", { name: "Your writing" });
export const submitButton = (page: Page) => page.getByRole("button", { name: "Submit" });
export const resultsOutline = (page: Page) => page.getByRole("status", { name: "Loading results" });
export const results = (page: Page) => page.getByRole("button", { name: "Write another" });
export const startFree = (page: Page) => page.getByRole("button", { name: /free writing/i });
export const startTopic = (page: Page) => page.getByRole("button", { name: /topic/i });
export const showSkills = (page: Page) => page.getByRole("button", { name: "Show skills" }).click();
export const subTab = (page: Page, name: string) => page.getByRole("navigation", { name: "Section" }).getByRole("link", { name, exact: true });

export async function top(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  expect(box, "element has a box").not.toBeNull();
  return Math.round(box!.y);
}

export async function contrast(locator: Locator): Promise<number> {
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
