import { describe, expect, it } from "vitest";
import { listenState, masked } from "./listen-mode";

const timed = [{ i: 0, s: 0, e: 300 }];

describe("listenState", () => {
  it("listens only in the Listen view of a lesson with timed audio or video", () => {
    expect(listenState("listen", { audio: timed, video: null })).toEqual({ listen: true, blocked: null });
    expect(listenState("listen", { audio: null, video: timed })).toEqual({ listen: true, blocked: null });
    expect(listenState("sentences", { audio: timed, video: null })).toEqual({ listen: false, blocked: null });
    expect(listenState("pages", { audio: timed, video: null })).toEqual({ listen: false, blocked: null });
  });

  it("is blocked, with the reason, when there is nothing to listen to or it isn't matched to the words", () => {
    expect(listenState("listen", { audio: null, video: null })).toEqual({ listen: false, blocked: "This lesson has no audio to listen to" });
    expect(listenState("pages", { audio: null, video: null })).toEqual({ listen: false, blocked: "This lesson has no audio to listen to" });
    expect(listenState("listen", { audio: [], video: null })).toEqual({ listen: false, blocked: "This lesson's audio isn't matched to its text yet" });
    expect(listenState("listen", { audio: null, video: [] })).toEqual({ listen: false, blocked: "This lesson's audio isn't matched to its text yet" });
  });
});

describe("masked", () => {
  it("keeps each word's length and the spaces and punctuation, but none of its letters", () => {
    expect(masked("El gato, ¿dónde está?")).toBe("xx xxxx, ¿xxxxx xxxx?");
  });

  it("masks letters of any script, and digits", () => {
    expect(masked("Привет 123")).toBe("xxxxxx xxx");
    expect(masked("猫が好き")).toBe("xxxx");
  });
});
