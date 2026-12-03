// Theater-mode layout in a real browser, on a local copy of the watch page's
// layout (fixtures/watch-page.html) with the real src/theater.css. jsdom has
// no layout engine, so the unit tests cannot see sizes; the live suite checks
// the real site. Expected sizes are those measured live on 2026-12-02 (SPEC,
// Theater mode), so the fixture and the site are held to the same numbers.
import { test, expect } from "@playwright/test";

const FIXTURE = new URL("./fixtures/watch-page.html", import.meta.url).href;
// theater.css: the space above the player and the playlist's offset.
const TOP_OFFSET = 120;
const PLAYLIST_OFFSET = 160;
const RATIOS = { dreaming: 16 / 9, youtube: 2 };
// Layout rounds to device pixels.
const TOLERANCE = 1;

async function openWatchPage(page, player, { width, height }) {
  await page.setViewportSize({ width, height });
  await page.goto(FIXTURE);
  if (player === "youtube") {
    await page.evaluate(() => {
      const slot = document.querySelector(".ds-video-section__player");
      slot.style.aspectRatio = "2 / 1";
      slot.innerHTML = '<div class="ds-youtube-player"><iframe title="YouTube"></iframe></div>';
    });
  }
}

function setTheater(page, { on, hideSidebar = false }) {
  return page.evaluate(({ on, hideSidebar }) => {
    document.documentElement.classList.toggle("dt-theater", on);
    document.documentElement.classList.toggle("dt-theater--hide-sidebar", on && hideSidebar);
  }, { on, hideSidebar });
}

function measure(page) {
  return page.evaluate(() => {
    const box = (selector) => {
      const element = document.querySelector(selector);
      if (!element || getComputedStyle(element).display === "none") return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    return {
      player: box(".ds-video-section__player"),
      video: box(".ds-video-section"),
      playlist: box(".ds-playlist-section"),
      sidebar: box(".ds-sidebar-area"),
    };
  });
}

function expectSize(box, width, height) {
  expect(Math.abs(box.width - width), `width ${box.width} vs ${width}`).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(box.height - height), `height ${box.height} vs ${height}`).toBeLessThanOrEqual(TOLERANCE);
}

for (const [player, ratio] of Object.entries(RATIOS)) {
  test.describe(`${player === "dreaming" ? "Dreaming's player" : "the YouTube slot"} (${player === "dreaming" ? "16:9" : "2:1"})`, () => {
    // If this fails, the fixture no longer matches the live measurements and
    // the other results mean nothing; re-measure the site and update it.
    test("the fixture matches Dreaming's normal layout, measured live", async ({ page }) => {
      await openWatchPage(page, player, { width: 1424, height: 1000 });

      const { player: slot, playlist, sidebar } = await measure(page);
      expectSize(slot, 732, 732 / ratio);
      expect(playlist.width).toBe(340);
      expect(sidebar.width).toBe(256);
    });

    test("grows to the available width in a tall window", async ({ page }) => {
      await openWatchPage(page, player, { width: 1424, height: 1000 });
      await setTheater(page, { on: true });

      expectSize((await measure(page)).player, 1104, 1104 / ratio);
    });

    test("fits the window height exactly in a short window", async ({ page }) => {
      await openWatchPage(page, player, { width: 1424, height: 600 });
      await setTheater(page, { on: true });

      const height = 600 - TOP_OFFSET;
      expectSize((await measure(page)).player, height * ratio, height);
    });

    test("puts the playlist below the video, at its width, with a real height", async ({ page }) => {
      await openWatchPage(page, player, { width: 1424, height: 1000 });
      await setTheater(page, { on: true });

      const { video, playlist } = await measure(page);
      expect(playlist.y).toBeGreaterThanOrEqual(video.y + video.height);
      expect(Math.abs(playlist.width - video.width)).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(playlist.x - video.x)).toBeLessThanOrEqual(TOLERANCE);
      expect(playlist.height).toBe(1000 - PLAYLIST_OFFSET);
    });

    test("with the sidebar hidden, spans the full window width", async ({ page }) => {
      await openWatchPage(page, player, { width: 1424, height: 1000 });
      await setTheater(page, { on: true, hideSidebar: true });

      const { player: slot, sidebar } = await measure(page);
      expect(sidebar).toBeNull();
      expectSize(slot, 1360, 1360 / ratio);
    });

    test("applies in a narrow window too, with no breakpoint", async ({ page }) => {
      await openWatchPage(page, player, { width: 800, height: 1000 });
      await setTheater(page, { on: true });

      expectSize((await measure(page)).player, 736, 736 / ratio);
    });

    test("switching off restores the exact normal layout", async ({ page }) => {
      await openWatchPage(page, player, { width: 1424, height: 1000 });
      const before = await measure(page);
      await setTheater(page, { on: true, hideSidebar: true });
      await setTheater(page, { on: false });

      expect(await measure(page)).toEqual(before);
    });
  });
}

// After client-side navigation the classes stay on <html>; other pages must
// not change, which is why every rule requires .ds-watch-page.
test("changes nothing on a page that is not a watch page", async ({ page }) => {
  await openWatchPage(page, "dreaming", { width: 1424, height: 1000 });
  await page.evaluate(() => { document.querySelector(".ds-watch-page").className = "ds-browse-page"; });
  const before = await measure(page);
  await setTheater(page, { on: true, hideSidebar: true });

  expect(await measure(page)).toEqual(before);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--sidebar-width").trim()))
    .toBe("256px");
});
