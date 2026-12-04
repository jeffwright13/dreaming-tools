# Testing and Browser Compatibility

## Support policy

Initial desktop support targets:

- Google Chrome: current and previous stable major versions
- Microsoft Edge: current stable major version
- Operating systems: current supported macOS, Windows, and mainstream Linux desktop environments
- Firefox: current stable desktop version, from 1.2.0
- Mobile browsers and ChromeOS: not currently validated

Browser support claims require both automated checks and the manual release matrix below. Record exact browser and operating-system versions in release notes.

## Test layers

### Unit and DOM tests

Vitest and jsdom cover score conversion, catalog indexing, settings, options behavior, selectors, badge insertion, dynamic updates, error handling, and privacy-relevant request behavior.

Run:

```bash
npm test
npm run test:coverage
```

Coverage thresholds are enforced in `vitest.config.js`. These tests do not prove that a real browser can load or render the packaged extension.

### Fixture-based browser tests

`tests/browser/` renders the extension's styles on local copies of Dreaming's layout, in headless Chromium through Playwright (`playwright.browser.config.js`). jsdom has no layout engine, so the unit tests cannot see sizes or positions. The fixtures need no account or network, so this layer runs in CI too, after the unit tests.

Run:

```bash
npm run test:browser
```

Covered so far: theater-mode layout (`theater-layout.spec.js`), for Dreaming's 16:9 player and the 2:1 YouTube slot. `fixtures/watch-page.html` keeps only what decides the player's size, with Dreaming's `ds-` classes and the rules and sizes read from the live site on 2026-12-02, and loads the real `src/theater.css`. The tests check that the player:
- grows to the available width in a tall window;
- fits the window height exactly in a short one;
- keeps the playlist below it at the same width and a real height;
- spans the full width with the sidebar hidden;
- applies at 800px wide;
- returns to the exact normal layout when switched off.

A last test checks that a page without `.ds-watch-page` does not change. The first test in each group calibrates the fixture: with theater mode off it must reproduce the live 732px-wide player, so a fixture that drifted from Dreaming fails instead of passing meaninglessly. Each layout rule was also broken on purpose once to confirm a test catches it (no playlist height, no 2:1 ratio, an unscoped sidebar rule).

Fixtures encode our understanding of Dreaming's and YouTube's markup, so they guard against regressions in our code but do not replace the live-site tests below. When the live suite finds Dreaming's layout changed, re-measure and update the fixture with it.

Still to add to this layer:
- Subtitle layout: with fixtures that mirror Dreaming's Shaka subtitle container and YouTube's caption structure, each subtitle style keeps the caption on screen and above the progress bar at both a windowed and a fullscreen-sized viewport, and revealing restores the player's own position. A CSS bug that hid YouTube captions in windowed mode passed all unit tests before being found live.
- The options page renders, and its subtitle preview applies each style.
- Tests that load the real unpacked extension against local fixtures representing Browse, Library, Series, and dynamic modal states: extension loading, content-script injection, badge placement and styles, behavior modes, settings persistence and live updates, dynamic cards and modals, no duplicate native badges, and no unexpected console errors or network destinations. Branded Chrome ignores `--load-extension` in recent versions, so these need Edge, Chrome for Testing, or Chromium; layout tests that only need a stylesheet and a fixture page do not load the extension.

### Live-site smoke tests

Live-site tests depend on account state and on pages that can change independently. Part of this list is automated by the Playwright suite in the next section; the rest remains manual. Never place Dreaming credentials, session cookies, or browser profiles in source control or CI.

Test these views where available:

- Browse with no sort and with each non-difficulty sort (Random, Short, Long, Old, New): Dreaming shows only durations, so extension badges appear in both behaviors
- Browse sorted by Easy and by Hard: Dreaming's own difficulty badges remain in Fill missing only and are replaced by extension badges in Enhanced everywhere
- Library History
- My list videos
- My list series
- Series catalog at each level
- Series modal cover and episode cards
- Watch page video and series chips with Dreaming's player and YouTube, including sidebar navigation between videos
- Spanish and French routes
- A new tab started at `app.dreaming.com` (the language picker, if shown): after choosing a language and opening a video, badges, subtitle de-emphasis, and the theater key work without a reload; switching language inside Dreaming switches the badges' ratings (#56). Automated in `navigation.spec.js` except the language switch
- First install (remove the extension, then load it again) opens the options page once; reloading or updating the extension does not
- With a Dreaming tab open and subtitles on, reload the extension in `chrome://extensions`: without reloading the tab, a settings change still applies, and the reveal key reveals once (not twice, which would show two copies running)
- Options page, subtitles on: holding the reveal key reveals both previews in Hold mode; in Toggle mode each press (or a click on a preview) toggles and auto-hide applies; after choosing a new key only the new key works, and pressing the current key while choosing records it without revealing
- Options page: each change saves without a Save button and updates an open Dreaming tab; Restore defaults
- Difficulty badges switched on and off
- Subtitles: with the player's Settings > Subtitles set to Off, nothing changes and the reveal key does nothing; with it set to Spanish (or French), each style (Blur, Small and faint, Hidden) applies, including in fullscreen
- Subtitles: Hold reveals only while the key is down; Toggle flips on each press and auto-hides after 3, 5, and 10 seconds, or stays with auto-hide off
- Subtitles: switching to another window while revealed hides the subtitles again; the reveal key does nothing while typing in a comment box
- Subtitles: changing the reveal key in options, including rejection of Space and Escape cancelling capture
- Subtitles on a YouTube-served video, in both windowed and fullscreen (by hand only while the automated YouTube spec is opt-in; these cover its cases): with YouTube's CC on, captions follow each style (Blur, Small and faint, Hidden) in their normal position during playback (while paused, YouTube places them over its progress bar and "More videos" strip, revealed or not, seen 2026-12-02: not a fault), and stay above the controls in fullscreen; holding the reveal key shows YouTube's own style, both after clicking inside the YouTube player and with focus on the Dreaming page; in Toggle mode a press reveals, a second press hides, and auto-hide hides after its delay; switching to another window while revealed with focus on the Dreaming page hides the captions again; with CC off, the reveal key shows nothing
- Subtitles in picture-in-picture: on a Dreaming-player video with subtitles on, switching tabs opens picture-in-picture, and its subtitles appear at normal size and readable (known limitation; the tool does not reach that window). YouTube-served videos do not open picture-in-picture on a tab switch
- Difficulty badges and subtitles switched on together, separately, and both off on a watch page, for both a Dreaming-player video and a YouTube-served video
- Theater mode, on a Dreaming-player video and a YouTube-served video (the free account): the theater key grows the player and the playlist moves below; pressing it again restores Dreaming's layout; Also hide the sidebar widens it further; it is remembered after a reload and in a new tab. Most of this is automated (`theater.logged-in.spec.js`); by hand, check it looks right
- Theater mode with focus inside a YouTube player: clicking into the player and pressing the theater key switches theater mode. In Firefox specifically: the page accepts the message only if it comes from one of its own YouTube frames, and Firefox's wrappers may make that comparison fail, which would leave the key silently doing nothing
- Theater mode with picture-in-picture: on a Dreaming-player video in theater mode, switching tabs opens picture-in-picture as without theater mode, and returning restores the theater layout
- Theater mode with subtitle de-emphasis on both players: each style applies at the larger size and the reveal key works; on Dreaming's player the captions stay at their usual 18px (see TODO.md, caption size)
- Options page, Theater mode card: choosing the reveal key as the theater key, or the theater key as the reveal key, is refused with a message in red under that key's button; a stored clash (reveal key T) shows the clash error while theater mode is on
- Enhanced everywhere and Fill missing only
- Enhanced and Dreaming styles
- Small, Medium, and Large sizes
- All four positions
- Extension install/update followed by the required page refresh

Confirm that the extension never exposes premium video content or modifies playback access.

#### Which player a page uses

Dreaming picks the player by account, not by video, so the same watch page can look different to two people (rule and evidence in [SPEC.md](SPEC.md#which-player-a-video-uses)):

- **Premium accounts** always get Dreaming's player.
- **Free accounts** get a YouTube embed for a video whose copy on Dreaming's YouTube channel allows embedding, and Dreaming's player otherwise (including when that copy has embedding turned off).
- **Logged out**, no video plays; the page shows a sign-up prompt.

How to tell which player a page is using:

- **By eye.** Dreaming's player has a thin orange progress bar, a gear (settings) button at the bottom right, and a round back button at the top left; subtitles are switched in the gear menu. The YouTube embed has a red progress bar, CC and settings icons at the top right, and YouTube's branding; captions are switched with CC or the `c` key.
- **In DevTools.** `document.querySelector(".ds-youtube-player iframe")?.src` returns a `youtube.com/embed/...` address for the YouTube embed, and `null` for Dreaming's player, which has a `.shaka-text-container` when subtitles are on.

Who can test what:

- **The maintainer's account is premium** (as of 2026-11-13), so hand testing in that browser covers Dreaming's player only. The checklist items for YouTube-served videos need a free account; since 2026-12-02 the maintainer keeps one signed in to a separate browser (Edge) for them. While the automated YouTube spec is opt-in (see below), these items are the only live check of YouTube-served subtitles, so run them before every release.
- **The live suite's test profile is a free account**, which is why it can test both players: its pinned YouTube-served video is YouTube only for a free account. If the test profile is ever switched to a premium account, the YouTube tests would find Dreaming's player instead and fail or skip, without anything being wrong with the extension.

Traps:

- Signing out and refreshing may still play a video, in the YouTube embed: some site data can outlive the sign-out. A fresh profile or private window shows the true logged-out page.
- A report that "the extension doesn't work on YouTube videos" from a premium user, or "there is no gear menu" from a free user, is probably about the other player. Ask which player the page showed.

### Live-site browser tests (Playwright)

A Playwright suite in `tests/live/` automates most of the live-site smoke tests above. It loads the packaged extension from a test build in `dist/dev/` (`dist/dev/dreaming-tools-VERSION.zip`, checked against the runtime file list; `npm run test:live` builds it), never from the release ZIP, so testing a branch cannot overwrite a released package. The build is reproducible, so on a release commit the test build is byte-identical to the release ZIP; compare their SHA-256 checksums to confirm the suite tested the exact release into a real browser and visits `app.dreaming.com`. It runs locally only: it is excluded from `npm test` and from CI, because it depends on the live site and, for the logged-in tests, on a Dreaming login. The reasons for choosing Playwright, and the rules below for account state, extension reloads, and window blur, are in `DECISIONS.md`.

#### Run

Requires Node.js 22 or later, as declared in `engines` in `package.json`. The suite extracts the ZIP with the packaging script's own `extractZip`, so it needs no system `unzip`.

One-time setup:

```bash
npx playwright install chromium   # Playwright's own Chromium, about 100 MB
npm run test:live:login           # opens the test profile; log into Dreaming by hand, then close the window
```

Then:

```bash
npm run test:live                 # packages the extension, then runs every live test
```

A full run takes about 4 minutes.

Options:
- `LIVE_BROWSER=edge` runs the installed Microsoft Edge instead of Playwright's Chromium. The tab-refresh test always uses Edge (see below).
- `HEADED=1` shows the browser window.
- `LIVE_YOUTUBE=1` runs `subtitles-youtube.logged-in.spec.js`, which is skipped otherwise: since 2026-12-02 YouTube does not start playback under automation (see below).
- `DREAMING_TEST_PROFILE=<dir>` chooses the logged-in profile. The default is `~/.dreaming-tools-test-profile`.
- `--project=logged-out` or `--project=logged-in` runs one half.

The HTML report is written to `playwright-report/` and failure traces to `test-results/`. Both are git-ignored.

#### Profiles and accounts

Playwright projects:
- **`logged-out`:** a new, empty profile for every test, deleted afterwards. Every test is therefore a first install.
- **`logged-in`:** the persistent test profile. If the profile is missing, or no longer logged in, these tests skip with a message saying to run `npm run test:live:login`.
- **`logged-in-setup` and `logged-in-teardown`:** these run before and after `logged-in`. Driving Dreaming's player changes the account's subtitle language, which Dreaming stores server-side.
  - Setup records the current choice in `<profile>.subtitle-choice.json`.
  - Teardown sets it back and deletes the file, even when tests fail. A forced failure after a test switched the account to Off was restored to Spanish.
  - Setup never overwrites an existing record, so a run that crashed before restoring still holds the true original.

The login helper only opens a window. You log in by hand and the browser keeps the session in the profile. No script reads, types or stores credentials, which keeps to the rule in `PUBLISHING.md`. The profile stays outside the repository and is never copied into CI or shared. The current test profile uses a free account, which the YouTube-served tests depend on (see [Which player a page uses](#which-player-a-page-uses)).

The tests are read-only toward the account in every other way:
- they never add to the Library or My list
- they never submit a comment: the comment check types one letter and clears it
- they skip a page with nothing to check

Each run loads the extension from a new temporary folder, so Chrome treats it as a first install and opens the options page. The fixture closes that tab before every test starts, in both profiles, because `chrome.runtime.openOptionsPage()` reuses a blank tab when there is one: if install finished just after a test opened its own tab, Chrome navigated that tab and the test's `page.goto` failed with "interrupted by another navigation". The page can arrive by navigating the browser's initial blank tab, which fires no new-page event, so the fixture polls every tab's URL for up to 5 seconds. The one test that checks the page opens by itself keeps the tab with `test.use({ firstInstallTab: "keep" })`.

#### What the suite covers

Run on 2026-12-02 (theater mode, before 1.3.0): of 57 tests, Chromium 46 passed, 1 failed, and 10 skipped. That includes the 11 theater tests below, and the 8 YouTube subtitle tests skipped as opt-in. The failure was a stale `options.spec.js` check, fixed: since PR #51, a refused key's message appears under its own button, not in the status line, and the test now also checks it is in view.

Results on 1.3.1, 2026-12-04, rerun after the review fix: of 58 tests, Chromium 48 passed and 10 skipped (the same skips as 1.3.0); Edge logged-out 21 of 21. The new `navigation.spec.js` fails on 1.3.0 and passes on 1.3.1. The test build matched the release ZIP's SHA-256, and `web-ext lint` gave 0 errors and its one known warning. By hand, by the maintainer on macOS:

- **Firefox 161.0.1 (aarch64), new profile, signed out, the 1.3.1 ZIP loaded as a temporary add-on after checking its SHA-256, 2026-12-04:** the options page opened by itself; all three tools on. In a new tab started at `app.dreaming.com`, after choosing French, badges appeared on the video list; on a Dreaming-player video with French subtitles, the theater key and `S` worked, all without a reload. After switching to Spanish inside Dreaming, badges and the watch-page chip showed Spanish ratings, and on a YouTube-served video with CC on, de-emphasis, `S`, and theater mode worked, again without a reload.
- **Chrome 158.0.8127.108 (arm64), clean data folder (`--user-data-dir`), the 1.3.1 build loaded unpacked, 2026-12-04:** in a new tab started at `app.dreaming.com`, after choosing a language, badges appeared on the video list, and on a video `S` and the theater key worked, without a reload.

Results on 1.3.0, 2026-12-03: of 57 tests, Chromium 47 passed and 10 skipped: the 8 opt-in YouTube subtitle tests, My list (empty for the test account), and the comment box (free accounts cannot comment). Edge logged-out 20 of 20 (`LIVE_BROWSER=edge`). The test build matched the release ZIP's SHA-256, and `web-ext lint` on the package gave 0 errors and its one known warning (Firefox ignores `background.service_worker`). By hand, by the maintainer on macOS, against the theater and YouTube-served items of the live-site list:

- **Chrome 158.0.8127.108 (arm64), premium account, Dreaming's player, 2026-12-02:** theater mode with subtitle de-emphasis, and the reveal key (`S`) toggling; difficulty chip and series range correct with theater mode on and off.
- **Edge 158.0.4370.45 (arm64), free account, YouTube-served video, 2026-12-03:** the theater key, also with focus inside the YouTube player; captions de-emphasized at the larger size and the reveal key; Also hide the sidebar; the chips in both layouts.
- **Chrome and Edge, 2026-12-03:** picture-in-picture with theater mode on, and exploratory testing; nothing found.
- **Firefox 161.0.1 (aarch64), free account, YouTube-served video, 2026-12-03:** the theater key with focus inside the YouTube player works, so the page's check that the message comes from one of its own frames holds in Firefox; the theater key with focus on the page, Also hide the sidebar, and captions de-emphasized with the reveal key.
- **Not covered:** every run and hand check was on macOS. The release matrix's Windows and Linux cells marked Required (Chrome on both, Edge on Windows) were not tested for 1.3.0; theater mode is CSS and a key listener with no platform-specific code, so the risk is in rendering and scaling (see Platform-specific checks).

Results on 1.2.0, 2026-11-17: Chromium 44 passed and 2 skipped; Edge logged-out 20 of 20; the test build matched the release ZIP's SHA-256. Firefox was checked by hand (see the release browser matrix). Results on 1.1.0, 2026-11-13: Chromium 44 passed and 2 skipped; Edge logged-out 20 of 20; the test build matched the release ZIP's SHA-256. On 1.0.0, 2026-11-11: Chromium 43 passed and 2 skipped; Edge logged-out 19 of 19. On 0.10.2 the Hold reveal test failed once (see TODO.md). On 0.10.1 the results held across two consecutive full runs, and the logged-out project also passed in Edge, 19 of 19.

**Logged out**
- **`options.spec.js` (9):**
  - the page opens by itself on first install
  - auto-save and reload
  - light and dark theme
  - Hold and Toggle previews by key and mouse
  - choosing a reveal key, and a refused key's message showing in view under its button
  - ignored keys
  - the badge preview
  - Restore defaults
- **`badges.spec.js` (9), in Spanish and French.** Every card is checked against the language's public catalog: one badge showing the catalog's number when the video has a difficulty, none when it doesn't. Pages:
  - Browse
  - Browse sorted by Easy (Dreaming's own badges replaced)
  - Series, with the carousels scrolled so every card loads

  Also, in Spanish:
  - the login-gated watch page's sidebar
  - Fill missing only (Dreaming's badges kept, no duplicates)
  - badges switched off
- **`navigation.spec.js` (1):** a tab that starts at the site root shows the language picker; after choosing French, the Browse page gets badges, and after clicking a video the theater key works, with no page load in between (#56). Fails on 1.3.0.
- **`tab-refresh.spec.js` (1), in Edge:**
  1. Reload the extension with a Browse tab open.
  2. Change settings through the new service worker.
  3. Without a tab reload, the page's subtitle class and badge size follow the change, each card still has exactly one badge, and the tab never navigated.

**Logged in**
- **`subtitles-dreaming.logged-in.spec.js` (11, plus 1 skipped):**
  - each style (Blur, Small and faint, Hidden) applies, and holding `S` shows the player's own style
  - Hold with key repeat
  - Toggle with a 3 s auto-hide
  - the stranded Toggle reveal when the player's subtitles are turned off
  - nothing revealed with the player's subtitles off
  - window blur hides a reveal
  - the glide while the controls appear
  - fullscreen, which works headless: the subtitle line settles above the controls bar and keeps its style

  The comment-box check skips, because free accounts have no comment box.
- **`subtitles-youtube.logged-in.spec.js` (8, opt-in with `LIVE_YOUTUBE=1`):** skipped by default, because YouTube stopped playing under automation on 2026-12-02. The cases below are checked by hand until it plays again (see the manual YouTube item in [Live-site smoke tests](#live-site-smoke-tests)).
  - each style, with `S` held in the player
  - `S` held with focus on the Dreaming page (forwarded to the frame)
  - Toggle with auto-hide
  - nothing visible with CC off
  - window blur on the page hides a reveal in the frame
  - fullscreen: captions stay above the controls and keep their style
- **`badges.logged-in.spec.js` (4, plus 1 skipped):**
  - Library History
  - the series modal's episode cards, and its cover range and that badge's placement
  - watch-page chips (`Difficulty N` and the series range) matching the catalog, and following client-side navigation to another free video

  My list skips because it is empty.
- **`theater.logged-in.spec.js` (11).** Theater mode on Dreaming's player and on a YouTube-served video. Sizes are read from the page, apart from `theater.css`'s 120px offset; the fixture tests pin the exact numbers. On each player:
  - `T` grows the player at its own ratio, within the window height, with the playlist below; `T` again restores the page exactly
  - in a 600px-tall window the player fills the height exactly
  - hiding the sidebar widens it further
  - a reload keeps theater mode on

  Also:
  - `T` with focus inside the YouTube frame, with subtitles off (the relay). This needs only focus, not playback.
  - theater mode survives entering and leaving the Dreaming player's fullscreen
  - **all three features together** (the live layer of the inter-feature tests in TODO.md): with theater mode, Blur, and chips on, revealing works and keeps theater mode. Switching subtitles off, then badges off, leaves the player's box unchanged. Switching theater mode off keeps Blur.

  Each test starts with theater mode not remembered, and leaves theater mode, subtitles, and badges off for the other specs. The extension's storage lasts for the whole run.

Two deliberate breaks were caught:
- With auto-save disabled, 5 options tests failed.
- With the reveal removed from `subtitles.css`, the 7 tests that check what is visible on both players failed.

**Still manual:**
- picture-in-picture, including while theater mode is on
- theater mode in Firefox, including `T` with focus inside a YouTube embed (Firefox cannot be automated here)
- switching to a real second window
- a comment box, which needs an account that can comment
- My list, which needs saved items
- platforms other than macOS
- browser zoom and display scaling

#### Findings

These come from the exploration on 2026-11-07 and from building the suite.

**Login and playback.**
- Logged out, no video plays, not even free-tier ones. Badge tests work logged out; subtitle tests need a login.
- Logged in, both pinned videos play in headless Chromium, including fullscreen.

**Driving the Dreaming player** (see `tests/live/players.js`).
- Shaka's control overlay intercepts clicks on the `<video>`, so use its "Play", "Video settings" and "Full screen" buttons with `force: true`.
- The settings menu (`[data-testid="video-settings-menu"]`) stays open after a choice, and its button toggles it. The active subtitle option has the class `ds-video-settings-menu__option--active`.
- Right after the page loads, the menu can briefly show "Off" before the player applies the account's choice. Read it only once it agrees with whether `.shaka-text-container` exists.
- The video resumes where the account last stopped, which may be a stretch with no speech. Seek to a spoken stretch (40 s in the pinned video) before measuring a subtitle line.
- Shaka's caption container covers the whole player, so layout checks measure the line itself.
- When the controls appear, Dreaming moves the line up after a 0.5 s delay and a 0.1 s transition. A check made immediately finds the line overlapping the controls bar.

**Driving the YouTube embed.**
- Dreaming autoplays the embed. A click in the frame plays or pauses it, and `c` (captions) and `f` (fullscreen) work once the frame has focus. Since 2026-12-02, YouTube does not start playback in an automated browser: the video stays at 0:00 behind a cued "Play video" overlay (`ytmCuedOverlayPlayButton`), even when that button is clicked. This was seen in Playwright's Chromium (headless and visible) and in installed Edge, while the same account plays normally by hand. The likely cause is YouTube's automation detection, which the suite does not try to get around. `play()` waits for `video.html5-main-video`'s clock to advance, so this fails as "YouTube playback should start". The frame can hold more than one `<video>`; that selector is the one that plays.
- The CC button is `.ytp-subtitles-button`, and `aria-pressed` says whether captions are on. Its label used to read "Subtitles/CC turned on" or "turned off"; as read by hand on 2026-12-02, it is "Subtitles/closed captions keyboard shortcut c", with no on/off wording. The button exists only once playback has started.
- With CC off, the frame may still consume `S` and set its revealed class, because YouTube keeps the caption container mounted. SPEC.md accepts this because nothing becomes visible, and the test checks just that.
- YouTube's "(auto-generated)" notice is a second caption window, and the extension blurs it too.

**Badges.**
- Series carousel cards have no image, and so no series ID, until scrolled into view.
- Dreaming's series modal now uses `.ds-series-modal__hero` instead of `.ds-series-modal__header`. The live suite caught this on 2026-11-09, when the modal cover lost its range badge; the extension now targets both classes.
- Some sidebar videos are premium-only; a free account cannot open them, so navigation tests pick a free one.

**Browsers and test setup.**
- Claude in Chrome cannot open `chrome-extension://` or `chrome://extensions` pages.
- Branded Google Chrome ignores `--load-extension`. Playwright's Chromium (Chrome for Testing) and installed Edge accept it, headless included.
- `chrome.runtime.reload()` unloads the extension for good in Chrome for Testing: its pages then fail with `ERR_BLOCKED_BY_CLIENT`. In Edge it reloads and a new service worker starts. Hence the tab-refresh test runs in Edge.
- The extension ID differs per unpacked folder, so the suite reads it from the service worker's URL.
- Playwright does not treat a disabled `<fieldset>` itself as disabled; check a control inside it.

**Verifying a build.** In the maintainer's Chrome, the first look during the 0.10.1 pass found a pre-0.10.1 copy still loaded. Confirm the loaded version before a manual pass.

#### Remaining work

- **Gaps that need a different account state:** My list and the comment box.
- **CI:** a logged-out CI job (options and badges) is deferred until the tests prove stable against the live site. A scheduled catalog check is already proposed in `PUBLISHING.md`.
- **Fixture-based layer:** it can share this runner. See above.

## Release browser matrix

| Browser | macOS | Windows | Linux |
|---|---|---|---|
| Chrome current stable | Required | Required | Required |
| Chrome previous stable | Required on the primary development platform | Risk-based | Risk-based |
| Chrome Beta | Pre-release smoke on the primary platform | Optional | Optional |
| Edge current stable | Optional | Required | Optional |
| Firefox current stable | Required (manual) | Optional | Optional |

The live Playwright suite cannot load an extension into Firefox, so Firefox is checked by hand: load the build with `npx web-ext run` (a fresh profile each run) or as a temporary add-on in `about:debugging`, run `npx web-ext lint` on the extracted package, and exercise the INSTALL.md checklist on both players, using a free account for YouTube-served videos. A build loaded this way starts without access to app.dreaming.com: its icon is greyed out in the Extensions menu, and badges and the reveal key do nothing. Allow the site from that menu, or in `about:addons` under Permissions, then reload the tab.

`Required` coverage may come from physical machines, virtual machines, trusted testers, or a reputable browser-testing service. For each required cell, record:

- Browser name and exact version
- Operating system and exact version/distribution
- Extension version and installation source
- Dreaming language and account type
- Checklist result and linked issues

Do not block emergency compatibility fixes on every optional cell, but document skipped tests and risk.

## Platform-specific checks

Across platforms, inspect:

- Font rendering and badge dimensions
- Display scaling and browser zoom at 80%, 100%, 125%, and 150%
- Narrow and wide desktop windows
- Light/dark operating-system settings
- Keyboard access and visible focus on the options page
- Screen-reader names for inserted badges
- High-DPI/Retina displays where available

The extension does not use native binaries or platform APIs, so behavioral differences should be limited mainly to rendering, scaling, and browser policy.

## Security and privacy checks

Before release:

- Run `npm audit --omit=dev`, which must report 0 vulnerabilities (CI fails otherwise), and `npm audit`, whose dev-dependency advisories CI only reports; review them rather than blindly forcing dependency upgrades.
- Confirm the manifest requests only the `storage` and `scripting` permissions, Dreaming host access, and the YouTube embed content-script match (pinned by `tests/package.test.js`).
- Confirm catalog fetches use `credentials: "omit"`.
- Confirm no analytics, trackers, remote code, `eval`, HTML injection, cookies, history, or credential APIs were added.
- Run `npm run package` and `npm run package:verify`; independently inspect the ZIP entry list and SHA-256 checksum.
- Inspect the package for `.env` files, keys, tokens, browser profiles, cookies, documentation, tests, dependencies, and unrelated files.
- Verify options contain only the settings documented in `src/settings.js` (`DEFAULT_SETTINGS`).
- Verify network activity is limited to Dreaming catalog requests and browser-managed settings sync.

See `SECURITY.md` and `PRIVACY.md` for the public policies.

## Compatibility incident process

When Dreaming changes:

1. Capture the affected route, card HTML, browser/platform, and extension settings without credentials or private account data.
2. Reproduce with a local fixture when possible.
3. Add a failing regression test.
4. Fix using stable attributes or semantic classes.
5. Run automated coverage and the affected manual matrix rows.
6. Publish a patch release and document the compatibility change.
