import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { accountButton, cropDialog, me, pick, signUp, stripes, uploadPhoto, type Person } from "./photo-helpers";

test.describe.configure({ mode: "serial" });

const tag = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const ANA = `Ana ${tag}`;
const BEN = `Ben ${tag}`;
let ana: Person, ben: Person, viewer: Person;
let anaPhoto: string;
const made = { texts: [] as [APIRequestContext, number][], playlist: 0 };

async function post<T>(request: APIRequestContext, url: string, data: unknown, method: "post" | "put" | "patch" = "post"): Promise<T> {
  const res = await request[method](url, { data });
  expect(res.ok(), `${method} ${url}: ${res.status()}`).toBe(true);
  return (await res.json().catch(() => null)) as T;
}

async function sharedText(person: Person, title: string): Promise<number> {
  const { id } = await post<{ id: number }>(person.context.request, "/api/texts", { title, language: "fr", content: "Bonjour les amis.", isPublic: true });
  made.texts.push([person.context.request, id]);
  return id;
}

async function expectPhotos(scope: Locator, { ana = true, ben = true } = {}) {
  if (ana) {
    const named = scope.locator("span", { hasText: ANA }).filter({ has: scope.page().getByTestId("avatar") }).last();
    await expect(named.getByTestId("avatar").locator("img")).toHaveAttribute("src", anaPhoto);
  }
  if (ben) {
    const named = scope.locator("span", { hasText: BEN }).filter({ has: scope.page().getByTestId("avatar") }).last();
    await expect(named.getByTestId("avatar")).toHaveText("B");
    await expect(named.getByTestId("avatar")).toHaveAttribute("data-photo", "no");
  }
}

test.beforeAll(async ({ browser }) => {
  [ana, ben, viewer] = await Promise.all([signUp(browser, ANA), signUp(browser, BEN), signUp(browser, `Viewer ${tag}`)]);
  await ana.page.goto("/settings");
  await uploadPhoto(ana.page, await stripes(ana.page, 300, 300));
  anaPhoto = (await me(ana.page)).photoUrl!;
});

test.afterAll(async () => {
  if (made.playlist) await ana.context.request.delete(`/api/playlists/${made.playlist}`);
  for (const [request, id] of made.texts) await request.delete(`/api/texts/${id}`);
  await Promise.all([ana, ben, viewer].map((p) => p.context.close()));
});

test("my own photo shows on the account button and in the open account menu", async () => {
  const { page } = ana;
  await page.goto("/library");
  await expect(accountButton(page).locator("img")).toHaveAttribute("src", anaPhoto);
  await accountButton(page).click();
  await expect(page.getByRole("menu", { name: "Account" }).getByTestId("avatar").locator("img")).toHaveAttribute("src", anaPhoto);
});

test("Explore cards and the reader show the sharer's photo", async () => {
  const anaTitle = `Photo text ${tag} A`;
  const anaText = await sharedText(ana, anaTitle);
  await sharedText(ben, `Photo text ${tag} B`);

  const { page } = viewer;
  await page.goto("/community");
  await page.getByRole("searchbox", { name: "Search titles" }).fill(`Photo text ${tag}`);
  await expect(page.getByRole("link", { name: anaTitle }).first()).toBeVisible();
  await expectPhotos(page.getByRole("main"));

  await page.goto(`/read/${anaText}`);
  await expectPhotos(page.getByRole("main"), { ben: false });
});

test("a shared playlist's card, pane and page show its owner's photo", async () => {
  const title = `Photo list ${tag}`;
  const { id } = await post<{ id: number }>(ana.context.request, "/api/playlists", { title, language: "fr" });
  made.playlist = id;
  await post(ana.context.request, `/api/playlists/${id}/items/${await sharedText(ana, `Photo episode ${tag}`)}`, {}, "put");
  await post(ana.context.request, `/api/playlists/${id}`, { isPublic: true }, "patch");

  const { page } = viewer;
  await page.goto("/community");
  await page.getByRole("searchbox", { name: "Search titles" }).fill(title);
  await page.getByRole("searchbox", { name: "Search titles" }).press("Enter");
  const card = page.getByTestId("playlist-card").filter({ hasText: title });
  await expectPhotos(card, { ben: false });
  await card.getByRole("button", { name: title }).click();
  await expectPhotos(page.getByRole("dialog", { name: title }), { ben: false });

  await page.goto(`/playlists/${id}`);
  await expectPhotos(page.getByRole("main"), { ben: false });
});

test("when Ana changes her photo, others see the new one, not a cached copy", async () => {
  await ana.page.goto("/settings");
  await pick(ana.page, await stripes(ana.page, 300, 300, "image/jpeg"), "new.jpg");
  await cropDialog(ana.page).getByRole("button", { name: "Save photo" }).click();
  await expect(cropDialog(ana.page)).toBeHidden();
  const newer = (await me(ana.page)).photoUrl!;
  expect(newer).not.toBe(anaPhoto);
  anaPhoto = newer;

  const page: Page = viewer.page;
  await page.goto(`/read/${made.texts[0][1]}`);
  await expectPhotos(page.getByRole("main"), { ben: false });
});
