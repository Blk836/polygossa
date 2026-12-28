import type { Page } from "@playwright/test";
import type { WritingImprove, WritingPiece } from "../lib/writing-types";
import { answerFor, finished } from "./writing-helpers";

export const revisionBox = (page: Page) => page.getByRole("textbox", { name: "Your revision" });
export const handIn = (page: Page) => page.getByRole("button", { name: "Hand in revision" });
export const part = (page: Page, name: string) => page.getByRole("group", { name: `Suggestions for ${name}` });
export const improveButton = (page: Page, name: string) => page.getByRole("button", { name: `Improve this: ${name}` });
export const revision = (page: Page) => page.getByRole("region", { name: "Your revision" });
export const scores = (page: Page) => page.getByRole("list", { name: "Scores" }).getByRole("listitem");
export const yourText = (page: Page) => page.getByRole("region", { name: "Your text" });
export const firstTry = async (page: Page) => {
  await page.getByText(/^Your first try: /).click();
  return page.getByRole("region", { name: "Your first try" });
};
export const strengthen = (page: Page) => page.getByRole("region", { name: "Strengthen your writing" });

export const rubric = (task: number, grammar: number, vocabulary: number, coherence: number) =>
  Object.entries({ task, grammar, vocabulary, coherence }).map(([criterion, score]) => ({ criterion, score, comment: `About ${criterion}.` })) as NonNullable<WritingPiece["grade"]>["rubric"];

export const TIPS = {
  vocabulary: [{ quote: "perro gato", advice: "Say what the dog eats." }, { advice: "Try “normalmente”." }],
  grammar: [{ advice: "Two of your mistakes were genders." }, { advice: "Check each verb." }],
};

export function marked(t: WritingPiece, scores: [number, number, number, number], extra: Partial<WritingPiece>): WritingPiece {
  const base = finished(t, answerFor(t));
  return {
    ...base, points: scores.reduce((a, b) => a + b), outOf: 20, passed: true, passReasons: [], improve: { suggestions: {} }, ...extra,
    grade: { ...base.grade!, rubric: rubric(...scores), correctedText: answerFor(t) },
  };
}

export async function open(page: Page, piece: WritingPiece) {
  const state = { piece, suggestionCalls: 0, drafts: [] as string[], handedIn: [] as string[] };
  await page.route("**/api/writing/tests?language=es", (route) => route.fulfill({ json: [state.piece] }));
  await page.route(`**/api/writing/tests/${piece.id}`, (route) => route.fulfill({ json: state.piece }));
  await page.route(`**/api/writing/tests/${piece.id}/audio`, (route) => route.fulfill({ status: 503, json: { code: "x", message: "No audio" } }));
  await page.route(`**/api/writing/tests/${piece.id}/revision/draft`, (route) => {
    const draft = (route.request().postDataJSON() as { content: string }).content;
    state.drafts.push(draft);
    state.piece = { ...state.piece, improve: { ...state.piece.improve!, draft } };
    return route.fulfill({ json: state.piece });
  });
  return state;
}

export type State = Awaited<ReturnType<typeof open>>;

export const routeSuggestions = (page: Page, state: State, found: WritingImprove["suggestions"]) =>
  page.route("**/suggestions", (route) => {
    state.suggestionCalls += 1;
    const latest = state.piece.improve!.revision?.grade ?? state.piece.grade!;
    const none = Object.fromEntries(latest.rubric.filter((r) => r.score < 5).map((r) => [r.criterion, []]));
    state.piece = { ...state.piece, improve: { ...state.piece.improve!, suggestions: { ...none, ...found } } };
    return route.fulfill({ json: state.piece });
  });

export const routeRevision = (page: Page, state: State, latest: Partial<NonNullable<WritingImprove["revision"]>>) =>
  page.route("**/revision", (route) => {
    const { content } = route.request().postDataJSON() as { content: string };
    state.handedIn.push(content);
    state.piece = {
      ...state.piece, status: "finished",
      improve: { suggestions: state.piece.improve!.suggestions, revision: { content, wordCount: 60, at: new Date().toISOString(), ...latest } },
    };
    return route.fulfill({ json: state.piece });
  });

export const missed = (t: WritingPiece) => marked(t, [5, 2, 4, 4], {
  status: "strengthening", passed: false, passReasons: ["grammar needs at least 4 / 5"],
  improve: { required: ["grammar"], suggestions: {} },
});
