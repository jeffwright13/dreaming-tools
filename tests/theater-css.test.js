import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../src/theater.css", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

const rules = css
  .split("}")
  .map((rule) => rule.split("{"))
  .filter(([selectors]) => selectors?.trim())
  .map(([selectors, body]) => ({
    selectors: selectors.split(",").map((selector) => selector.trim().replace(/\s+/g, " ")),
    body: body ?? "",
  }));
const selectors = rules.flatMap((rule) => rule.selectors);

function bodyFor(fragment) {
  return rules.filter((rule) => rule.selectors.some((selector) => selector.endsWith(fragment)))
    .map((rule) => rule.body).join(";");
}

describe("theater.css", () => {
  it("has rules", () => {
    expect(rules.length).toBeGreaterThan(3);
  });

  // While theater mode is off, or on any page other than a watch page (after
  // client-side navigation the classes stay on <html>), nothing changes.
  it("applies every rule only while theater mode is on and a watch page is present", () => {
    for (const selector of selectors) {
      expect(selector).toMatch(/^:root\.dt-theater[^ ]*:has\(\.ds-watch-page\)/);
    }
  });

  it("hides the sidebar only with the sidebar option on", () => {
    const sidebarRules = rules.filter((rule) => /--sidebar-width|ds-sidebar-area/.test(rule.selectors.join() + rule.body));

    expect(sidebarRules.length).toBeGreaterThan(0);
    for (const rule of sidebarRules) {
      for (const selector of rule.selectors) {
        expect(selector).toMatch(/^:root\.dt-theater\.dt-theater--hide-sidebar/);
      }
    }
    const plainTheaterRule = rules.find((rule) => rule.selectors.includes(":root.dt-theater:has(.ds-watch-page)"));
    expect(plainTheaterRule.body).not.toMatch(/--sidebar-width/);
  });

  // Dreaming's generated CSS-module names (such as _card_r57s4_1) change with
  // each Dreaming build; its ds- classes have stayed stable.
  it("uses only Dreaming's stable ds- classes and the extension's own dt- classes", () => {
    const classes = selectors.flatMap((selector) => [...selector.matchAll(/\.([\w-]+)/g)].map(([, name]) => name));

    expect(classes.length).toBeGreaterThan(0);
    for (const name of classes) {
      expect(name).toMatch(/^(ds|dt)-/);
    }
  });

  // Verified live on 2026-12-02: each Dreaming rule overridden here is a
  // single class with no !important, and --sidebar-width is set on :root in a
  // stylesheet, not inline, so these more specific selectors win without it.
  it("needs no !important", () => {
    expect(css).not.toMatch(/!important/);
  });

  // Dreaming's player slot is 16:9 and the YouTube slot 2:1 (inline
  // aspect-ratio on .ds-video-section__player). CSS cannot read the inline
  // value, so each ratio is set here.
  it("sizes Dreaming's player at 16:9 and the YouTube slot at 2:1", () => {
    expect(bodyFor(":root.dt-theater:has(.ds-watch-page)")).toMatch(/--dt-theater-ratio:\s*calc\(16 \/ 9\)/);
    expect(bodyFor(":has(.ds-youtube-player)")).toMatch(/--dt-theater-ratio:\s*2\b/);
  });

  it("fits the video and playlist to both the available width and the window height", () => {
    for (const section of [".ds-video-section", ".ds-playlist-section"]) {
      expect(bodyFor(section)).toMatch(/width:\s*min\(100%,\s*calc\(\(100vh - var\(--dt-theater-top-offset\)\) \* var\(--dt-theater-ratio\)\)\)/);
    }
  });

  // The playlist's contents are absolutely positioned, so in a column it
  // collapses to 0px without an explicit height (seen in the 2026-12-02 probe).
  it("gives the playlist an explicit height", () => {
    expect(bodyFor(".ds-playlist-section")).toMatch(/(^|;)\s*height:\s*calc\(100vh - var\(--dt-theater-playlist-offset\)\)/);
  });

  it("stacks the playlist below the video", () => {
    expect(bodyFor(".ds-watch-page__sections")).toMatch(/flex-direction:\s*column/);
    expect(bodyFor(".ds-watch-page")).toMatch(/max-width:\s*none/);
  });
});
