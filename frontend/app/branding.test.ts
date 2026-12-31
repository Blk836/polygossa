import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_BRAND } from "@/lib/brand";

const root = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

const sources = () => ["app", "components", "lib"].flatMap((d) => sourceFiles(join(root, d)));
const relative = (f: string) => f.slice(root.length + 1).replaceAll("\\", "/");
const read = (page: string) => readFileSync(join(__dirname, page), "utf8");

describe("branding", () => {
  it("never shows the old Lector name", () => {
    expect(sources().filter((f) => /\bLector\b/.test(readFileSync(f, "utf8"))).map(relative)).toEqual([]);
  });

  it("spells the brand out only in lib/brand.ts", () => {
    const hardCoded = sources().filter((f) => readFileSync(f, "utf8").includes(DEFAULT_BRAND)).map(relative);
    expect(hardCoded).toEqual(["lib/brand.ts"]);
  });

  it("titles every page with the brand", () => {
    expect(read("layout.tsx")).toContain("title: { default: `${BRAND} — learn languages by reading`, template: `%s · ${BRAND}` }");
  });

  it("uses the letter tiles, not a static icon or the default favicon, as the tab icon", () => {
    expect(existsSync(join(__dirname, "favicon.ico"))).toBe(false);
    expect(existsSync(join(__dirname, "icon.svg"))).toBe(false);
    expect(read("layout.tsx")).toContain('icons: { icon: { url: "/mark.svg", type: "image/svg+xml" } }');
  });

  it("puts the letter tiles before the brand name in the logo, whatever the brand is called", () => {
    expect(readFileSync(join(root, "components", "ui.tsx"), "utf8")).toMatch(/<LetterTiles [^>]*\/>\s*\{BRAND\}/);
  });

  it("draws no bee anywhere", () => {
    const bee = sources().filter((f) => /\bPolly\b|polly-(face|props|flight|moments)|HoneyJar|honey-jar/.test(readFileSync(f, "utf8"))).map(relative);
    expect(bee).toEqual([]);
    for (const file of ["polly.tsx", "polly-face.tsx", "polly-props.tsx", "polly-flight.tsx", "polly-moments.tsx"]) {
      expect(existsSync(join(root, "components", file)), file).toBe(false);
    }
  });

  it("names the brand on the login and signup pages", () => {
    for (const page of ["login/page.tsx", "signup/page.tsx"]) {
      expect(read(page), page).toContain("<Logo ");
    }
  });
});
