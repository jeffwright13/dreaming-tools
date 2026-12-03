import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Content scripts and the options page share code through globalThis
// namespaces (Manifest V3 content scripts cannot import modules), so a
// script that reads a namespace must load after the script that defines it.
// A wrong order throws at load time on the real page but passes every unit
// test, because each test file imports scripts in its own order.

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const MANIFEST = JSON.parse(read("manifest.json"));
const OPTIONS_SCRIPTS = [...read("src/options.html").matchAll(/<script src="([^"]+)"><\/script>/g)]
  .map(([, source]) => `src/${source}`);

// content.js chooses features by host, and reads a feature's namespace only in
// that host's branch. These reads never run where the namespace is not loaded,
// so they are allowed there. Keep this list short and explicit.
const HOST_SPECIFIC_READS = {
  "https://www.youtube.com/embed/*": ["src/content.js reads DreamingDifficultyFeature"],
};

const NAMESPACE = /globalThis\.(Dreaming\w+)/g;
const DEFINITION = /globalThis\.(Dreaming\w+)\s*=/g;

function namespaces(file, pattern) {
  return new Set([...read(file).matchAll(pattern)].map(([, name]) => name));
}

// The namespaces each script reads before they are available, in load order.
function missingNamespaces(scripts) {
  const defined = new Set();
  const missing = [];
  for (const file of scripts) {
    const own = namespaces(file, DEFINITION);
    for (const name of namespaces(file, NAMESPACE)) {
      if (!own.has(name) && !defined.has(name)) {
        missing.push(`${file} reads ${name}`);
      }
    }
    own.forEach((name) => defined.add(name));
  }
  return missing;
}

describe("script load order", () => {
  it.each(MANIFEST.content_scripts.map((script) => [script.matches.join(", "), script.js]))(
    "defines every namespace before use in the content scripts for %s",
    (matches, scripts) => {
      const allowed = HOST_SPECIFIC_READS[matches] ?? [];
      expect(missingNamespaces(scripts).filter((read) => !allowed.includes(read))).toEqual([]);
    },
  );

  it("defines every namespace before use on the options page", () => {
    expect(OPTIONS_SCRIPTS.length).toBeGreaterThan(0);
    expect(missingNamespaces(OPTIONS_SCRIPTS)).toEqual([]);
  });

  it("catches a script loaded before the one it depends on", () => {
    expect(missingNamespaces(["src/subtitles.js", "src/settings.js"])).toContain(
      "src/subtitles.js reads DreamingToolsSettings",
    );
  });
});
