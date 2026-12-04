# Chrome Web Store Listing

The text and answers to submit in the Chrome Web Store developer dashboard, kept here so the submitted listing is versioned with the code (see `PUBLISHING.md`). Fields marked *from the package* come from `manifest.json` and change only with a new release. Check field limits and required images in the dashboard at submission time; they are not verified here.

## Store listing tab

**Name** (from the package): Dreaming Tools

**Summary** (from the package, 132 characters at most): Companion tools for Dreaming: difficulty ratings and series ranges, subtitle de-emphasis for listening practice, and a theater mode.

**Category:** Education

**Language:** English

**Detailed description** (plain text; the store does not render Markdown):

```text
Three optional tools for Dreaming's website (app.dreaming.com), for Spanish and French. All are off until you switch them on in the options page, which opens by itself after you install.

SUBTITLE DE-EMPHASIS, FOR LISTENING PRACTICE
With subtitles on, it is tempting to read along instead of listening. This tool keeps the subtitles unreadable until you choose to see them:
- Blur them, make them small and faint, or hide them.
- Press a reveal key (S by default) to see them: while you hold the key, or as a toggle that can hide again after 3, 5, or 10 seconds.
- Works on Dreaming's own player and on videos Dreaming serves through YouTube, windowed and in fullscreen.
- The player's own subtitle setting stays in charge. With subtitles off, nothing changes.

THEATER MODE
- On a watch page, press T (or a key you choose) to let the video grow with your browser window, like YouTube's theater mode. Press it again to return to Dreaming's layout.
- Optionally hide Dreaming's sidebar for an even larger picture.
- Remembered on each device. Works on Dreaming's own player and on videos Dreaming serves through YouTube.

DIFFICULTY BADGES
- Shows Dreaming's difficulty rating on video cards and a difficulty range on series cards, using Dreaming's public catalog.
- Covers Browse, Library, series pages and popups, and the watch page.
- Choose to fill in only the missing ratings or to show them everywhere, and pick the badge style, size, and corner.

PRIVACY
The extension collects no data. It does not read your Dreaming login, cookies, subtitle text, or viewing history, and it sends nothing to the developer. Your settings are stored in Chrome and sync through your Google account if Chrome sync is on; whether theater mode is on stays on each device. The source code is public.

LIMITATIONS
Desktop Chrome, other Chromium browsers, and Firefox, not the Dreaming mobile app. In picture-in-picture, Dreaming's player shows normal subtitles; the extension does not reach that window.

Dreaming Tools is an independent, unofficial project. It is not affiliated with, endorsed by, or sponsored by Dreaming Languages.
```

**Icon:** `icons/icon-128.png` (from the package).

**Screenshots and promo tile:** generated from the packaged extension with `npm run store:screenshots` (which builds the test package in `dist/dev/` first), into `dist/store-assets/`: five 1280x800 options-page screenshots, the most Chrome accepts, and a 440x280 small promo tile. They show only the extension's own pages and preview art, not Dreaming's site, whose thumbnails and branding are Dreaming's. Each subtitle shot starts at "Subtitle appearance" so the Style menu and both player previews fit, and the Style menu shows the style the previews depict. The Chrome Web Store shows no captions; Firefox Add-ons takes these, one per screenshot:

| File | Caption |
|---|---|
| `1-subtitles-hidden.png` | Subtitles hidden: the Dreaming and YouTube player previews show no subtitle until you press the reveal key. Below them, Theater mode is switched on |
| `2-subtitles-blurred.png` | Subtitles blurred: a line is there but unreadable, in both player previews |
| `3-subtitles-small-and-faint.png` | Subtitles small and faint: readable only with deliberate effort |
| `4-subtitles-revealed.png` | Subtitles revealed while the reveal key is held |
| `5-difficulty-badges-dark.png` | Difficulty badges in the upper-right corner (the default): a rating on a video, a range on a series, in dark mode |

**Homepage URL:** https://github.com/jeffwright13/dreaming-tools

**Support URL:** https://github.com/jeffwright13/dreaming-tools/issues/new/choose

## Privacy practices tab

**Single purpose:**

```text
Study aids for Dreaming's language-learning website (app.dreaming.com): subtitle de-emphasis for listening practice, a theater mode that enlarges the video player, and video difficulty ratings from Dreaming's public catalog.
```

**Permission justifications:**

- `storage`: Saves the user's preferences (which tools are on, subtitle style, reveal key and mode, theater key and sidebar option, badge style, size, and position) with chrome.storage.sync, and whether theater mode is currently on, per device, with chrome.storage.local.
- `scripting`: After an install or update, re-injects the extension's own packaged content scripts into Dreaming tabs that were already open, so they keep responding to settings changes without a reload. It injects only files from the package, never remote or generated code.
- Host `https://app.dreaming.com/*`: Adds difficulty badges, subtitle styling, and theater mode's layout to Dreaming pages, and downloads Dreaming's public video catalog (without cookies or credentials) to look up difficulty ratings.
- Content script on `https://www.youtube.com/embed/*`: Dreaming plays some videos in an embedded YouTube player, whose captions are drawn inside that player. The script runs only when the player is embedded in a Dreaming page. It blurs, fades, or hides the captions and shows them when the reveal key is pressed, and passes a theater key press up to the Dreaming page, so theater mode works while the YouTube player has keyboard focus. It does not read caption text, YouTube account data, or viewing activity, and makes no network requests.

**Remote code:** No. All code is in the package.

**Data usage:** None of the listed data categories are collected. Certify the three statements (no sale of data, no use unrelated to the single purpose, no use for creditworthiness or lending).

**Privacy policy URL:** https://github.com/jeffwright13/dreaming-tools/blob/main/PRIVACY.md

## Test instructions tab

The text to submit for reviewers (500 characters at most). The 1.2.0 text was copied from the dashboard on 2026-11-17; this version, for 1.3.0, adds theater mode. No reviewer credentials are given.

```text
Badges need no login; the other tools need a free Dreaming account (app.dreaming.com).

1. In the options page that opens on install, switch on all three tools.
2. Badges: open app.dreaming.com/spanish/browse. Videos show a difficulty, series a range.
3. Subtitles: sign in, play a video, turn on Subtitles in the player settings. They are blurred; hold S to reveal.
4. Theater mode: on that page, press T. The video grows; T again restores it.
5. The options page previews subtitles; press S there.
```

## Distribution

- **Package:** the published release ZIP, unchanged, with its SHA-256 matching the GitHub release.
- **Visibility:** Unlisted from 1.0.0 through 1.2.0, then switched to Public, submitted 2026-11-22 and showing "Published - public" by 2026-12-03.
- **Regions:** all.

## Firefox Add-ons (AMO)

Submitted from 1.2.0 with the same ZIP as the Chrome Web Store. Mozilla shows the name, version, and add-on ID from the package. The icon is not taken from the package: the listing showed Firefox's default puzzle piece until `icons/icon-128.png` was uploaded by hand on the listing. Listing URL: https://addons.mozilla.org/firefox/addon/dreaming-tools/

**Distribution:** listed ("On this site").

**Summary** (250 characters at most): Companion tools for Dreaming: difficulty ratings and series ranges, subtitle de-emphasis for listening practice, and a theater mode. Unofficial and independent; collects no data.

**Category:** pick the closest education or language category the form offers.

**License:** MIT.

**Source code:** answer that the package contains no minified, concatenated, or machine-generated code; the files are the readable source from this repository, so no separate source upload is needed.

**Description:** the Chrome detailed description above, with these two paragraphs changed for Firefox:

```text
PRIVACY
The extension collects no data. It does not read your Dreaming login, cookies, subtitle text, or viewing history, and it sends nothing to the developer. Your settings are stored in the browser and sync through your Mozilla account if Firefox Sync is on; whether theater mode is on stays on each device. The source code is public.

LIMITATIONS
Desktop Firefox and Chrome, not the Dreaming mobile app or mobile browsers. In picture-in-picture, Dreaming's player shows normal subtitles; the extension does not reach that window.
```

**Data collection** (from the package): `browser_specific_settings.gecko.data_collection_permissions` declares `none`.

**Screenshots:** the same five 1280x800 images from `dist/store-assets/`, in order, each with its caption from the table above. The 1.2.0 listing went up with the three screenshots that existed then; the five replaced them with 1.3.0, on both stores. Since 1.3.0 the subtitle shots also show the Theater mode card, switched on, below the previews.

**Homepage, support, and privacy policy URLs:** the same as the Chrome listing.
