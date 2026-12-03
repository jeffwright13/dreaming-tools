import { describe, expect, it } from "vitest";
import "../src/subtitles-core.js";

const { nextRevealState } = globalThis.DreamingSubtitlesCore;

describe("nextRevealState in hold mode", () => {
  const hold = { revealMode: "hold" };

  it("reveals while the key is down and hides on release", () => {
    expect(nextRevealState(false, "press", hold)).toBe(true);
    expect(nextRevealState(true, "release", hold)).toBe(false);
  });

  it("hides when the window loses focus", () => {
    expect(nextRevealState(true, "blur", hold)).toBe(false);
  });
});

describe("nextRevealState in toggle mode", () => {
  const toggle = { revealMode: "toggle" };

  it("flips on each press and ignores release", () => {
    expect(nextRevealState(false, "press", toggle)).toBe(true);
    expect(nextRevealState(true, "release", toggle)).toBe(true);
    expect(nextRevealState(true, "press", toggle)).toBe(false);
  });

  it("hides on auto-hide timeout and on window blur", () => {
    expect(nextRevealState(true, "timeout", toggle)).toBe(false);
    expect(nextRevealState(true, "blur", toggle)).toBe(false);
  });
});
