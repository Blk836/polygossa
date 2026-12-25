import { describe, expect, it } from "vitest";
import { activeGroup, activeSection, dueBadge, HOME, NAV_GROUPS, navGroups, sectionTourName, SETTINGS_SECTIONS, settingsHashRedirect, settingsSection, tabName } from "./nav";

describe("nav groups", () => {
  it("has three top-level tabs: Library, Practice, Progress", () => {
    expect(NAV_GROUPS.map((g) => [g.label, g.href])).toEqual([
      ["Library", "/community"],
      ["Practice", "/review"],
      ["Progress", "/dashboard"],
    ]);
  });

  it("opens Explore: HOME is where the Library tab, the logo and sign-in land", () => {
    expect(HOME).toBe("/community");
    expect(NAV_GROUPS[0].href).toBe(HOME);
  });

  it("groups Explore and My library, and Review, Words and Write", () => {
    expect(NAV_GROUPS.map((g) => g.sections.map((s) => [s.label, s.href]))).toEqual([
      [
        ["Explore", "/community"],
        ["My library", "/library"],
      ],
      [
        ["Review", "/review"],
        ["Words", "/vocabulary"],
        ["Write", "/writing"],
      ],
      [],
    ]);
  });
});

describe("navGroups", () => {
  it("is the full menu while the app's flashcards are on", () => {
    expect(navGroups(true)).toEqual(NAV_GROUPS);
  });

  it("drops Review, and Practice opens Words, when you review in Anki", () => {
    const practice = navGroups(false).find((g) => g.key === "practice")!;
    expect(practice.href).toBe("/vocabulary");
    expect(practice.sections.map((s) => s.label)).toEqual(["Words", "Write"]);
    expect(navGroups(false).filter((g) => g.key !== "practice")).toEqual(NAV_GROUPS.filter((g) => g.key !== "practice"));
  });
});

describe("activeGroup", () => {
  it.each([
    ["/library", "Library"],
    ["/community", "Library"],
    ["/playlists", "Library"],
    ["/playlists/12", "Library"],
    ["/import", "Library"],
    ["/read/5", "Library"],
    ["/review", "Practice"],
    ["/vocabulary", "Practice"],
    ["/writing", "Practice"],
    ["/dashboard", "Progress"],
  ])("%s belongs to %s", (path, label) => {
    expect(activeGroup(path)?.label).toBe(label);
  });

  it("/library/saved belongs to Library", () => {
    expect(activeGroup("/library/saved")?.label).toBe("Library");
  });

  it.each(["/settings", "/forum", "/classes", "/onboarding", "/", "/libraryx", "/reading"])("%s belongs to no group", (path) => {
    expect(activeGroup(path)).toBeUndefined();
  });
});

describe("activeSection", () => {
  it.each([
    ["/library", "My library"],
    ["/library/saved", "My library"],
    ["/community", "Explore"],
    ["/playlists", "My library"],
    ["/playlists/12", "My library"],
    ["/review", "Review"],
    ["/vocabulary", "Words"],
    ["/writing", "Write"],
  ])("%s shows the %s sub-tab", (path, label) => {
    expect(activeSection(path)?.label).toBe(label);
  });

  it.each(["/read/5", "/import", "/dashboard", "/settings", "/playlistsx", "/forum", "/forum/12"])("%s shows no sub-tab strip", (path) => {
    expect(activeSection(path)).toBeUndefined();
  });
});

describe("sectionTourName", () => {
  it.each([
    ["Explore", "explore"],
    ["My library", "my-library"],
  ])("%s is marked %s for the tours", (label, name) => {
    expect(sectionTourName(label)).toBe(name);
  });
});

describe("dueBadge", () => {
  it.each([
    [0, null],
    [-1, null],
    [1, "1"],
    [99, "99"],
    [100, "99+"],
    [5000, "99+"],
  ])("%i due shows %s", (n, text) => {
    expect(dueBadge(n)).toBe(text);
  });
});

describe("tabName", () => {
  const [library, practice] = NAV_GROUPS;
  it.each([
    [null, "Practice"],
    [0, "Practice"],
    [1, "Practice, 1 card due"],
    [153, "Practice, 153 cards due"],
  ])("Practice with %s due is named %s", (due, name) => {
    expect(tabName(practice, due)).toBe(name);
  });

  it("other tabs never mention cards", () => {
    expect(tabName(library, 5)).toBe("Library");
  });
});

describe("group keys", () => {
  it("name each tab for its icon", () => {
    expect(NAV_GROUPS.map((g) => g.key)).toEqual(["library", "practice", "progress"]);
  });
});

describe("settings sections", () => {
  it("are Profile, Appearance and Anki", () => {
    expect(SETTINGS_SECTIONS.map((s) => [s.label, s.href])).toEqual([
      ["Profile", "/settings"],
      ["Appearance", "/settings/appearance"],
      ["Anki", "/settings/anki"],
    ]);
  });

  it.each([
    ["/settings", "Profile"],
    ["/settings/appearance", "Appearance"],
    ["/settings/anki", "Anki"],
  ])("%s shows the %s settings sub-tab", (path, label) => {
    expect(settingsSection(path)?.label).toBe(label);
  });

  it.each(["/classes", "/classes/3", "/library", "/settingsx", "/"])("%s is not a settings page", (path) => {
    expect(settingsSection(path)).toBeUndefined();
  });
});

describe("settingsHashRedirect", () => {
  it.each([
    ["#appearance", "/settings/appearance"],
  ])("%s moves to %s", (hash, href) => {
    expect(settingsHashRedirect(hash)).toBe(href);
  });

  it.each(["", "#", "#other", "#plan", "#planx"])("%s stays put", (hash) => {
    expect(settingsHashRedirect(hash)).toBeUndefined();
  });
});
