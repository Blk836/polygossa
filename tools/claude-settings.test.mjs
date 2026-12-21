import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const RULE = /^(Bash|PowerShell|Read|Edit|Write)\(.+\)$/;

function settings() {
  return JSON.parse(readFileSync(join(root, ".claude", "settings.json"), "utf8"));
}

test(".claude/settings.json is valid JSON with deny rules written as Tool(pattern)", () => {
  const deny = settings().permissions.deny;
  assert.ok(Array.isArray(deny) && deny.length > 0);
  for (const rule of deny) assert.match(rule, RULE);
});

test("the shared settings allow nothing, so every allowance stays a person's own choice", () => {
  const { permissions } = settings();
  assert.equal(permissions.allow, undefined);
  assert.equal(permissions.defaultMode, undefined);
});
