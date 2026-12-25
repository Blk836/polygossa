import { test } from "node:test";
import assert from "node:assert/strict";
import { main } from "./cli.mjs";

test("reads the changed files and prints which checks run", () => {
  assert.equal(main([], "backend/Dockerfile\ntools/a.mjs\n"),
    "backend=false\ne2e=false\nfrontend=false\nimages=true\ntools=true\n");
});

test("--all runs everything, whatever was read", () => {
  assert.equal(main(["--all"], "tools/x.mjs\n"), "backend=true\ne2e=true\nfrontend=true\nimages=true\ntools=true\n");
});
