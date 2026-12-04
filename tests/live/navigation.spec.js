// Dreaming changes pages without loading new ones, and a browser injects
// content scripts only on a page load. A tab that starts outside /spanish/ or
// /french/ (here, the language picker at the site root) must still get the
// tools on the pages it moves to, without a reload (#56). Logged out.
import { test, expect } from "./fixtures.js";
import { settledBadgeCount } from "./catalog.js";

const SITE_ROOT = "https://app.dreaming.com/";
const LANGUAGE_PICKER = ".ds-language-selection-modal";

// performance.timeOrigin changes only when the browser loads a new document.
const documentId = (page) => page.evaluate(() => performance.timeOrigin);
const theaterOn = (page) => page.evaluate(() => document.documentElement.classList.contains("dt-theater"));

test("starting at the site root, the tools work after choosing a language and opening a video, without a reload", async ({ context, setSettings }) => {
  await setSettings({
    difficultyEnabled: true, behavior: "enhanced-everywhere",
    theaterEnabled: true, theaterKey: "KeyT",
  });
  const page = await context.newPage();
  await page.goto(SITE_ROOT);
  const loaded = await documentId(page);

  const picker = page.locator(LANGUAGE_PICKER);
  await expect(picker).toBeVisible({ timeout: 20_000 });
  await picker.getByText("French", { exact: true }).click();
  await expect(page).toHaveURL(/\/french\/browse/);
  await settledBadgeCount(page);

  await page.locator('a[href*="/french/watch"]').first().click();
  await expect(page.locator(".ds-watch-page")).toBeVisible({ timeout: 20_000 });
  expect(await documentId(page)).toBe(loaded);

  await page.keyboard.press("KeyT");
  await expect.poll(() => theaterOn(page)).toBe(true);
  await page.keyboard.press("KeyT");
  await expect.poll(() => theaterOn(page)).toBe(false);
});
