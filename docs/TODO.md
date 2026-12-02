# To-Do

Open work items not yet designed or scheduled. When an item is decided, record the rationale in `DECISIONS.md`, describe the behavior in `SPEC.md`, and remove it here.

- **A page sometimes needs a reload before a tool applies.** In the maintainer's 0.10.2 spot check (Chrome 157, macOS, Spanish, logged in, 2026-11-10), a page twice needed a reload: once before subtitles were de-emphasized and once before badges appeared correctly. After the reload both worked. When and where each happened was not recorded. Two suspects: the automatic refresh of open tabs after an install or update, which is tested only in Edge, never in Chrome; or a client-side page change inside Dreaming that the extension misses. Next time, note the page, what led to it (just installed, or navigated from where), and any console message beginning with `Dreaming Tools` before reloading. Listed as a known limitation in the 0.10.2 release notes.
- **Intermittent live failure: Hold reveal test.** `subtitles-dreaming.logged-in.spec.js` "Hold: revealed only while the key is down" failed once in a full 0.10.2 run on 2026-11-09, then passed four times in a row on its own. The failure output was overwritten by later runs before it was read. Next time it fails, keep `test-results/` and the HTML report, then decide whether the test needs a better wait or the extension has a real race.
- **Live-suite gaps.** A few checks still need something the test account lacks: My list needs saved items, and the comment-box check needs an account that can comment (free accounts cannot). Picture-in-picture, platform, zoom, and display-scaling checks stay manual. A logged-out CI job is deferred until the suite proves stable against the live site. Details are in [TESTING.md](TESTING.md#live-site-browser-tests-playwright).
- **Fixture-based browser tests.** Goal: an automated layer that renders the extension's pages and styles in a real headless browser, starting with subtitle caption layout at windowed and fullscreen sizes. Scope, constraints, and tooling direction are in [TESTING.md](TESTING.md#fixture-based-browser-tests--planned). Until then, layout is verified manually with the live-site checklist.

## Player basics

The goal is for Dreaming's player to do the basic things YouTube's player does (see `BRIEF.md` and the 2026-11-20 entry in `DECISIONS.md`). Brainstorm each item before any code.

- **Theater mode.** Let the player grow with the browser window, not only in fullscreen. The limit is page layout: `.ds-watch-page` has `max-width: 1320px`, and the fixed 340px playlist with a 32px gap leaves the video 884px wide. A CSS layout, switched on by a class on `<html>` that the setting's key toggles and off by default, could lift the width limit, move the playlist below the video, and size the video by the smaller of the available width and what the window height allows at the player's aspect ratio. The difficulty badges stay frozen, but a theater layout must not break the watch-page chips.

  *Chosen so far (2026-12-02):* the setting's first form is **Toggle with a key**, like YouTube's `T`. The default is Off, and the key is user-set like the reveal key. Decided by the maintainer the same day:
  - **Name:** "Theater mode", matching YouTube, on the options page and in the docs.
  - **Key:** the default is `T`. The options page refuses to save a theater key that equals the reveal key and shows an error.
  - **Sidebar:** a separate option, off by default, also hides Dreaming's left sidebar (about 256px) while theater mode is on. The first version can ship with theater mode alone; the sidebar option gets its own tests.
  - **Narrow windows:** theater mode applies at any width, with no breakpoint. The `min()` sizing rule handles small windows, and pressing the key again switches it off.

  Toggling with a key means `PRIVACY.md`'s sentence about listening only for the reveal key needs rewording. When focus is inside a YouTube embed, the key reaches the frame's script, not the page. Today messages only go from the page to the frame (the reveal key is forwarded down), so the theater key needs a new message from the frame up to the page, with an exact origin check, or it silently does nothing after the user clicks the YouTube player.

  *Live probe (2026-12-02, Chrome, premium account, 1424×1061 window, Dreaming's Shaka player):* a stylesheet injected by hand into one tab, with no extension code, confirmed the layout is CSS-driven:
  - **Player structure.** The player (`.ds-shaka-player`) is absolutely positioned with `inset: 0` inside `.ds-video-section__player`, which takes its height from an inline `aspect-ratio: 16 / 9`. No script sets a size. The video column is `.ds-video-section` and the playlist is `.ds-playlist-section` (`max-width: 340px`), siblings in a row flex `.ds-watch-page__sections` with `gap: 32px`. The page has 32px padding, so the player's top edge sits 88px below the top of the window.
  - **Result.** Lifting the page's `max-width`, switching the sections to a column, and sizing `.ds-video-section` to `min(100%, calc((100vh - 120px) * 16 / 9))` grew the player from 732×412 to 1099×618. That width was set by the 1104px column; at this window height the height limit would allow about 1673px, so the height-fit half of the `min()` was not exercised. Shaka's controls and caption container scaled with it, and the watch-page chips and title area kept their layout.
  - **Playlist.** Its contents are absolutely positioned (`.ds-playlist-section__positioned`), so in a column the section collapses to 0px tall. It needs an explicit height; `calc(100vh - 160px)` worked. It then sits below "View comments", because comments are inside the video column. Expanded comments will push it further down.
  - **Caption size.** Shaka's caption text stays at 18px however large the player gets, so theater mode makes the existing "Subtitle size when windowed vs fullscreen" item more visible.
  - **`T` key.** Pressing `T` with focus on the page changed nothing in Dreaming's player (no playback, volume, rate, fullscreen, or picture-in-picture change). Not tested with focus on the player's controls.
  - **Persistent player.** With the video paused, navigating in-app to Series removed the player entirely and left no mini player. The playing case (does a mini player follow you, and would the theater rules disturb it?) was not tested, because playing adds watch time to the account. The rules should stay scoped to `.ds-watch-page` either way.
  - **Still to check:** the YouTube embed in the same layout (needs a free account, since premium videos all used Shaka), entering and leaving fullscreen while theater mode is on, and which stable class name hides Dreaming's sidebar.

  *Test plan.* Tests are written before the code, layer by layer, using the layers in [TESTING.md](TESTING.md#test-layers):
  1. **Unit tests (Vitest), first.**
     - `settings.test.js`: the new theater setting and key default to Off. Invalid stored values normalize to Off. The theater key defaults to `T` and cannot equal the reveal key; the options page shows an error and does not save a duplicate. The sidebar option defaults to off.
     - Key handling: the key toggles one class on `<html>` and changes nothing else. It is ignored while typing in a field, with a modifier held, and when the setting is Off. The listener is released when the feature is switched off or replaced after an update (the `dreaming-tools:replaced` path). The reveal-key tests are the pattern.
     - The YouTube frame: a theater key pressed inside the embed is sent up to the Dreaming page, and the page accepts only that exact origin and message shape.
     - A new `theater-css.test.js`, modeled on `subtitles-css.test.js`: every theater rule requires the theater class, so Off changes nothing. Sidebar rules also require the sidebar class. Rules are scoped to `.ds-watch-page` and use only stable `ds-` classes, never generated CSS-module names such as `_card_r57s4_1`.
  2. **Fixture browser tests.** Build the planned fixture layer here first: a copy of the watch-page structure from the 2026-12-02 probe, rendered headless. With theater on, the player grows, keeps 16:9, and fits the window height, checked at both a wide-and-short window (height-limited) and a tall one (width-limited). The playlist is taller than 0px, a failure the source-level CSS test cannot see. With theater off, the measured layout is unchanged.
  3. **Live Playwright suite.** A new theater spec in the `logged-in` project:
     - Measure the player before and after pressing the key.
     - Check the playlist height, the watch-page difficulty chips, and that subtitle de-emphasis still applies.
     - Enter and leave fullscreen with theater on.
     - Repeat at a narrow window size.
     - Repeat at a short window, where the height limit decides the size, and at a narrow one, where no breakpoint switches it off.
     - With the sidebar option on, the sidebar is hidden only while theater mode is on, and comes back when it is toggled off.
     - Repeat on a YouTube-served video with the free account, reusing the `subtitles-youtube.logged-in.spec.js` setup, including pressing the key with focus inside the embed.
     - Avoid playback, or keep it as short as possible, since any playback adds watch time to the test account.
  4. **Manual release checks,** added to the TESTING.md matrix: Firefox, the persistent or mini player while a video plays, and zoom and display scaling.

  The existing `pre-commit` hook already blocks commits when Vitest fails.
- **Subtitles in picture-in-picture.** Dreaming's player opens picture-in-picture when you switch tabs, and its subtitles appear there at normal size and readable, so de-emphasis does not apply (see SPEC.md). Every account holder should get the extension's subtitle features there. First find out how that window draws them. If Shaka shows them as the video's native text track, a `::cue` style (for example transparent text) is the cheap fallback: Hidden only, since `::cue` supports no blur, and the reveal key cannot reach that window. Turning off the track or rewriting cue text are ruled out: the first breaks the brief's rule never to turn the player's subtitles on or off, and the second means handling subtitle text (rejected in the 2026-11-05 YouTube-embed entry in `DECISIONS.md`; `PRIVACY.md` promises not to read caption text). The fuller option is a Document Picture-in-Picture pop-out of the extension's own, holding the player and its caption container so the existing styles and reveal key work. It is Chrome-only, needs a button press, and may break if Dreaming's app or Shaka does not tolerate the player moving to another document; try it on a test branch first. Moving the YouTube embed would reload it, so YouTube-served videos may need another approach or stay unsupported.

## Catalog browser

Idea from 2026-12-02. It came out of the rejected idea of replacing Dreaming's player with one of the extension's own (see the 2026-12-02 entry in `DECISIONS.md`): sorting and search need no player at all.

- **An extension page for browsing the catalog.** The extension already downloads each language's public catalog with difficulty data (`difficulty.js`, `credentials: "omit"`). The download happens only while the difficulty tool is on, and that tool is off by default, so the page would add a new reason to fetch the catalog, possibly with difficulty off. An extension page could list those videos and series with search, filtering by difficulty range, sorting, and grouping by series, and each result would link to its Dreaming watch page, so playback and watch-time tracking stay with Dreaming. The catalog download is already disclosed, but `PRIVACY.md` ties it to adding badges, so its wording probably needs to cover browsing. The page also needs its own on/off rule to fit off-by-default. To decide: which catalog fields are useful beyond difficulty (for example duration, level, guide, date); whether the page opens from the toolbar icon, the options page, or both; whether the 2026-11-19 badge freeze covers difficulty shown on an extension page (it is about badges in Dreaming's pages); and how a free account sees premium-only videos in the list, given that player enhancements must never bypass account tiers.

  *Test plan.* Tests are written before the code:
  1. **Unit tests (Vitest).**
     - Filtering, sorting, and search live in a pure core module, like `difficulty-core.js`, and are tested there: inclusive difficulty bounds, videos with no difficulty, stable ordering on ties, empty results, and accent-insensitive search (`canción` found by `cancion`).
     - Loading: the request uses `getCatalogUrl` with `credentials: "omit"`. Nothing is fetched while the page's own setting is off. A failed or malformed response shows an error instead of an empty or broken list, as the existing catalog-loading tests check for badges.
     - Rendering: the catalog is remote data, so titles are set as text, never as HTML. Each result links to `https://app.dreaming.com/<language>/watch?id=<id>` only when the ID has the expected format.
  2. **Package and permission tests.** `package.test.js` gains the new page's files in the package allowlist. The pinned permission test stays unchanged, which proves the page needs no new permission or host.
  3. **Live Playwright suite.** This runs in the `logged-out` project, since the catalog is public and the page belongs to the extension. Open the page, check that the real catalog loads and that a filter narrows the list, and follow one link to a Dreaming watch page. This also catches catalog format changes on Dreaming's side.
  4. **Premium-only videos.** Once their presentation is decided, add a unit test that they are shown that way and that the page never treats them as playable without an account that has access.

## Options page and subtitle presentation

Ideas captured 2026-11-06 during PR #10 review. Choices are deferred until each item is planned.

- **Configurable subtitle text size**, possibly Small/Medium/Large like the difficulty badges.
- **Subtitle size when windowed vs fullscreen.** On Dreaming/Shaka videos the text keeps the same absolute size; on YouTube it grows in fullscreen, because YouTube sizes captions from the player size and our styles only blur or scale what the player renders. A fixed mode on YouTube would mean overriding YouTube's caption font size; a follow-player mode on Dreaming would mean sizing relative to the player. Likely combined with the text-size option. Open decision.
