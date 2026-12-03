import { defineConfig } from "@playwright/test";

// Fixture-based browser tests: the extension's styles on local copies of
// Dreaming's layout, in headless Chromium. No account and no network, so they
// run in CI too. Run with `npm run test:browser`; see docs/TESTING.md.
export default defineConfig({
  testDir: "tests/browser",
  testMatch: "**/*.spec.js",
  retries: 0,
  timeout: 15_000,
  reporter: [["list"]],
  use: { browserName: "chromium", headless: true },
});
