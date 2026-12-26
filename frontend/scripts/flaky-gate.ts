import type { FullConfig, FullResult, Reporter, Suite, TestCase } from "@playwright/test/reporter";
import known from "./known-flaky.json";

export function testKey(test: TestCase): string {
  return test.titlePath().slice(2).join(" › ");
}

export default class FlakyGate implements Reporter {
  private suite?: Suite;

  onBegin(_config: FullConfig, suite: Suite) {
    this.suite = suite;
  }

  async onEnd(result: FullResult): Promise<{ status: FullResult["status"] } | undefined> {
    if (result.status !== "passed") return undefined;
    const listed = new Set(known.map((entry) => entry.test));
    const unlisted = (this.suite?.allTests() ?? [])
      .filter((test) => test.outcome() === "flaky")
      .map(testKey)
      .filter((key) => !listed.has(key));
    if (unlisted.length === 0) return undefined;
    console.log(
      "\nThese tests failed and then passed on their retry, and aren't known flakes. Fix them, or add them to " +
        "frontend/scripts/known-flaky.json:\n" +
        unlisted.map((key) => `  ${key}`).join("\n"),
    );
    return { status: "failed" };
  }
}
