import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RUNTIME_FILES } from "../scripts/package-extension.js";

const css = readFileSync(new URL("../src/options.css", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

function tokensIn(block) {
  return new Set([...block.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name));
}

const lightBlock = css.match(/^:root\s*\{([^}]*)\}/m)?.[1] ?? "";
const darkBlock = css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([^}]*)\}/)?.[1] ?? "";

describe("options page stylesheet", () => {
  it("defines its colors as tokens and redefines every one for dark mode", () => {
    const light = tokensIn(lightBlock);

    expect(light.size).toBeGreaterThan(10);
    expect(tokensIn(darkBlock)).toEqual(light);
    expect(lightBlock).toMatch(/color-scheme:\s*light dark/);
  });

  // Player caption colors imitate the real players, so they are the same in
  // both themes and live in their own fixed :root block.
  it("uses tokens rather than literal colors outside the token blocks", () => {
    const rules = css.replace(/:root\s*\{[^}]*\}/g, "");

    expect(rules.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi) ?? []).toEqual([]);
  });

  it("sizes text in relative units so it follows the browser's default font size", () => {
    expect(css.match(/font-size:\s*[\d.]+px/g) ?? []).toEqual([]);
  });

  it("references only files that ship in the package", () => {
    const urls = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(([, url]) => `src/${url}`);

    expect(urls).toContain("src/preview-scene.svg");
    for (const url of urls) {
      expect(RUNTIME_FILES).toContain(url);
    }
  });

  // A key clash must be obvious at a glance: an outline on each clashing key
  // and the message in the error color, which has a dark-mode value too.
  it("marks refused or clashing keys and their messages in the error color", () => {
    expect(tokensIn(lightBlock).has("--error")).toBe(true);
    expect(css).toMatch(/\.key-button\[aria-invalid="true"\][^{]*\{[^}]*outline:[^}]*var\(--error\)/);
    expect(css).toMatch(/\.field-error\s*\{[^}]*color:\s*var\(--error\)/);
  });

  // The maintainer's choice: blue while waiting for a key, red when refused,
  // and the page's green once a key is accepted, focus ring included.
  it("draws a waiting key in the info blue and a settled key's focus ring in green", () => {
    expect(css).toMatch(/\.key-button--capturing[^{]*\{[^}]*outline:[^}]*var\(--info\)/);
    expect(css).toMatch(/\.key-button:focus-visible[^{]*\{[^}]*outline:[^}]*var\(--accent\)/);
  });

  // The browser's own focus ring (blue in Chrome) appears after a key press on
  // a focused button; on a refused key it must be red too.
  it("keeps the focus ring red on a refused or clashing key", () => {
    expect(css).toMatch(/\.key-button\[aria-invalid="true"\]:focus-visible[^{]*\{[^}]*outline:[^}]*var\(--error\)/);
  });

  // Dreaming's duration pill sits in the thumbnail's lower-right corner.
  it("pins the preview duration to the lower-right corner", () => {
    const rule = css.match(/\.preview-duration\s*\{([^}]*)\}/)?.[1] ?? "";

    expect(rule).toMatch(/position:\s*absolute/);
    expect(rule).toMatch(/right:/);
    expect(rule).toMatch(/bottom:/);
    expect(rule).not.toMatch(/\b(top|left):/);
  });
});
