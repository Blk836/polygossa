import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const skills = join(dirname(fileURLToPath(import.meta.url)), "..", ".claude", "skills");

function frontmatter(text) {
  const block = text.replaceAll("\r\n", "\n").match(/^---\n([\s\S]*?)\n---\n/);
  if (!block) return null;
  return Object.fromEntries(block[1].split("\n").map((line) => line.split(/:\s*(.*)/s).slice(0, 2)));
}

test("every project skill names itself after its folder and says when to use it", () => {
  const names = readdirSync(skills);
  assert.ok(names.length > 0);
  for (const name of names) {
    const meta = frontmatter(readFileSync(join(skills, name, "SKILL.md"), "utf8"));
    assert.ok(meta, `${name}/SKILL.md has no frontmatter`);
    assert.equal(meta.name, name);
    assert.ok((meta.description ?? "").length > 40, `${name} needs a description`);
  }
});
