// Theater mode on real watch pages, logged in: Dreaming's own player, the
// YouTube slot (free accounts), and theater mode alongside the other two
// features. Layout is read from the page rather than hard-coded, apart from
// theater.css's own offset; the exact sizes are pinned in tests/browser.
import { test, expect } from "./fixtures.js";
import { dreamingPlayer, expectStyle, openWatchPage, youtubePlayer } from "./players.js";
import { DREAMING_PLAYER_VIDEO, YOUTUBE_SERVED_VIDEO } from "./routes.js";

// theater.css: the space above the player.
const TOP_OFFSET = 120;
const SHORT_VIEWPORT = { width: 1280, height: 600 };
const TOLERANCE = 1;
const THEATER_SETTINGS = { theaterEnabled: true, theaterKey: "KeyT", theaterHideSidebar: false };

// The extension's storage lasts for the whole run, so start each test with
// theater mode not remembered as on, and leave it off for the other specs.
test.beforeEach(async ({ serviceWorker, setSettings }) => {
  await serviceWorker.evaluate(() => chrome.storage.local.remove("theaterOn"));
  await setSettings(THEATER_SETTINGS);
});

test.afterEach(async ({ serviceWorker, setSettings }) => {
  await setSettings({ theaterEnabled: false, theaterHideSidebar: false, subtitlesEnabled: false, difficultyEnabled: false });
  await serviceWorker.evaluate(() => chrome.storage.local.remove("theaterOn"));
});

function layout(page) {
  return page.evaluate(() => {
    const box = (selector) => {
      const element = document.querySelector(selector);
      if (!element || getComputedStyle(element).display === "none") return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
    };
    return {
      theater: document.documentElement.classList.contains("dt-theater"),
      player: box(".ds-video-section__player"),
      video: box(".ds-video-section"),
      playlist: box(".ds-playlist-section"),
      sidebar: box(".ds-sidebar-area"),
      viewport: { width: innerWidth, height: innerHeight },
    };
  });
}

// What theater mode decides: whether it is on, and the player's box. Other
// features may change the page below the player (the chips row, for one).
async function theaterView(page) {
  const { theater, player } = await layout(page);
  return { theater, player };
}

async function pressTheaterKey(page, expected) {
  await page.keyboard.press("KeyT");
  await expect.poll(async () => (await layout(page)).theater).toBe(expected);
}

function expectTheaterLayout(normal, theater, ratio) {
  expect(theater.player.width).toBeGreaterThan(normal.player.width);
  expect(Math.abs(theater.player.width / theater.player.height - ratio)).toBeLessThan(0.01);
  expect(theater.player.height).toBeLessThanOrEqual(theater.viewport.height - TOP_OFFSET + TOLERANCE);
  // The playlist moves below the video, at its width, and does not collapse.
  expect(theater.playlist.y).toBeGreaterThanOrEqual(theater.video.y + theater.video.height);
  expect(Math.abs(theater.playlist.width - theater.video.width)).toBeLessThanOrEqual(TOLERANCE);
  expect(theater.playlist.height).toBeGreaterThan(0);
}

for (const [video, ratio] of [[DREAMING_PLAYER_VIDEO, 16 / 9], [YOUTUBE_SERVED_VIDEO, 2]]) {
  test.describe(`${video.player === "dreaming" ? "Dreaming's player" : "YouTube-served video"}`, () => {
    test("the theater key grows the player, and pressing it again restores the page exactly", async ({ context }) => {
      const page = await openWatchPage(context, video);
      const normal = await layout(page);
      expect(normal.theater).toBe(false);
      expect(Math.abs(normal.player.width / normal.player.height - ratio)).toBeLessThan(0.01);

      await pressTheaterKey(page, true);
      expectTheaterLayout(normal, await layout(page), ratio);

      await pressTheaterKey(page, false);
      expect(await layout(page)).toEqual(normal);
    });

    test("in a short window the player fills the height exactly", async ({ context }) => {
      const page = await openWatchPage(context, video);
      await page.setViewportSize(SHORT_VIEWPORT);
      await pressTheaterKey(page, true);

      const { player } = await layout(page);
      expect(Math.abs(player.height - (SHORT_VIEWPORT.height - TOP_OFFSET))).toBeLessThanOrEqual(TOLERANCE);
    });

    test("hiding the sidebar widens the player further", async ({ context, setSettings }) => {
      const page = await openWatchPage(context, video);
      await pressTheaterKey(page, true);
      const withSidebar = await layout(page);

      await setSettings({ theaterHideSidebar: true });
      await expect.poll(async () => (await layout(page)).sidebar).toBeNull();
      expect((await layout(page)).player.width).toBeGreaterThan(withSidebar.player.width);
    });

    test("theater mode is remembered across a reload", async ({ context }) => {
      const page = await openWatchPage(context, video);
      await pressTheaterKey(page, true);

      await page.reload();
      await expect.poll(async () => (await layout(page)).theater, { timeout: 15_000 }).toBe(true);
    });
  });
}

// YouTube does not play under automation (TESTING.md), but the relay needs
// only keyboard focus inside the frame.
test("YouTube-served video: the theater key works with focus inside the player, subtitles off", async ({ context, setSettings }) => {
  await setSettings({ subtitlesEnabled: false });
  const page = await openWatchPage(context, YOUTUBE_SERVED_VIDEO);
  const youtube = youtubePlayer(page);
  await expect(page.locator('iframe[src*="youtube.com/embed"]')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => Boolean(youtube.frame())).toBe(true);
  await youtube.focusFrame();

  await pressTheaterKey(page, true);
  await pressTheaterKey(page, false);
});

test("Dreaming's player: theater mode survives entering and leaving fullscreen", async ({ context }) => {
  const page = await openWatchPage(context, DREAMING_PLAYER_VIDEO);
  await pressTheaterKey(page, true);
  const theater = await theaterView(page);
  const player = dreamingPlayer(page);

  await player.showControls();
  await page.getByRole("button", { name: /full ?screen/i }).click({ force: true });
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);

  await expect.poll(() => theaterView(page)).toEqual(theater);
});

// The three features together (TODO: inter-feature tests, live layer): each
// stays as it was while the others are switched off in turn.
test("Dreaming's player: theater mode, subtitle de-emphasis, and difficulty chips work together", async ({ context, setSettings }) => {
  await setSettings({
    difficultyEnabled: true, behavior: "enhanced-everywhere", style: "dreaming",
    subtitlesEnabled: true, subtitleStyle: "blur", revealMode: "hold", revealKey: "KeyS",
  });
  const page = await openWatchPage(context, DREAMING_PLAYER_VIDEO);
  const player = dreamingPlayer(page);
  await player.play();
  await player.setSubtitles("Spanish");
  const chips = page.locator('[data-testid="video-badges"] .ds-difficulty-extension-chip');
  await expect(chips.first()).toBeVisible();
  const chipCount = await chips.count();

  await pressTheaterKey(page, true);
  const theater = await theaterView(page);
  await expectStyle(player.state, "blur");
  await expect(chips).toHaveCount(chipCount);
  await expect(chips.first()).toBeVisible();

  // Revealing works in theater mode, and does not leave it.
  await page.keyboard.down("KeyS");
  await expectStyle(player.state, "none");
  await page.keyboard.up("KeyS");
  await expectStyle(player.state, "blur");
  expect((await layout(page)).theater).toBe(true);

  await setSettings({ subtitlesEnabled: false });
  await expectStyle(player.state, "none");
  expect(await theaterView(page)).toEqual(theater);
  await expect(chips).toHaveCount(chipCount);

  await setSettings({ difficultyEnabled: false });
  await expect(chips).toHaveCount(0);
  expect(await theaterView(page)).toEqual(theater);

  await setSettings({ subtitlesEnabled: true });
  await expectStyle(player.state, "blur");
  await setSettings({ theaterEnabled: false });
  await expect.poll(async () => (await layout(page)).theater).toBe(false);
  await expectStyle(player.state, "blur");
});
