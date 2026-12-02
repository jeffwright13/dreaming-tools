// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import "../src/keys.js";

const { formatKeyCode, isKeyPress, isTypingTarget } = globalThis.DreamingToolsKeys;

describe("isKeyPress", () => {
  const key = (init) => new KeyboardEvent("keydown", { code: "KeyS", ...init });

  it("matches the configured physical key", () => {
    expect(isKeyPress(key(), "KeyS")).toBe(true);
    expect(isKeyPress(key({ shiftKey: true }), "KeyS")).toBe(true);
  });

  it("rejects other keys and browser shortcut modifiers", () => {
    expect(isKeyPress(key({ code: "KeyD" }), "KeyS")).toBe(false);
    expect(isKeyPress(key({ metaKey: true }), "KeyS")).toBe(false);
    expect(isKeyPress(key({ ctrlKey: true }), "KeyS")).toBe(false);
    expect(isKeyPress(key({ altKey: true }), "KeyS")).toBe(false);
  });
});

describe("isTypingTarget", () => {
  it.each([
    ["<input>", true],
    ['<input type="checkbox">', false],
    ["<textarea></textarea>", true],
    ["<select></select>", true],
    ['<div contenteditable="true"></div>', true],
    ["<button></button>", false],
    ["<div></div>", false],
  ])("treats %s as typing: %s", (markup, expected) => {
    document.body.innerHTML = markup;
    expect(isTypingTarget(document.body.firstElementChild)).toBe(expected);
  });

  it("treats a non-element target as not typing", () => {
    expect(isTypingTarget(window)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("formatKeyCode", () => {
  it.each([
    ["KeyS", "S"],
    ["Digit7", "7"],
    ["Backquote", "`"],
    ["BracketLeft", "["],
  ])("formats %s as %s", (code, label) => {
    expect(formatKeyCode(code)).toBe(label);
  });
});
