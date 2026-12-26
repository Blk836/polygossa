import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import FlakyGate, { testKey } from "./flaky-gate";
import known from "./known-flaky.json";

type Outcome = "expected" | "unexpected" | "flaky" | "skipped";

function fakeTest(file: string, titles: string[], outcome: Outcome) {
  return { titlePath: () => ["", "chromium", file, ...titles], outcome: () => outcome };
}

async function run(tests: ReturnType<typeof fakeTest>[], status: "passed" | "failed" = "passed") {
  const gate = new FlakyGate();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  gate.onBegin({} as never, { allTests: () => tests } as never);
  const result = await gate.onEnd({ status } as never);
  const printed = log.mock.calls.map((call) => call.join(" ")).join("\n");
  log.mockRestore();
  return { result, printed };
}

const listed = known[0].test.split(" › ");

describe("the flaky gate", () => {
  it("names a test by its file, describe blocks and title", () => {
    expect(testKey(fakeTest("a.spec.ts", ["on a phone", "it fits"], "flaky") as never)).toBe("a.spec.ts › on a phone › it fits");
  });

  it("keeps the run green when only listed tests needed a retry", async () => {
    const { result } = await run([fakeTest(listed[0], listed.slice(1), "flaky"), fakeTest("b.spec.ts", ["fine"], "expected")]);
    expect(result).toBeUndefined();
  });

  it("fails the run when a test that isn't listed needed a retry, and names it", async () => {
    const { result, printed } = await run([fakeTest("new.spec.ts", ["a new flake"], "flaky")]);
    expect(result).toEqual({ status: "failed" });
    expect(printed).toContain("new.spec.ts › a new flake");
    expect(printed).toContain("known-flaky.json");
  });

  it("leaves a run that already failed failed", async () => {
    const { result } = await run([fakeTest("b.spec.ts", ["broken"], "unexpected")], "failed");
    expect(result).toBeUndefined();
  });

  it("lists only tests that exist", () => {
    for (const entry of known) {
      const [file, ...titles] = entry.test.split(" › ");
      const source = fs.readFileSync(path.join(__dirname, "..", "e2e", file), "utf8");
      for (const title of titles) expect(source, entry.test).toContain(`"${title}"`);
    }
  });
});
