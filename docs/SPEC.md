# Dreaming Tools Specification

## Features

Dreaming Tools is one Manifest V3 extension made of independent features. Each feature has its own enable switch in the options page and keeps working whether the other features are on or off.

Content scripts load in this order, sharing state through `globalThis` namespaces because Manifest V3 content scripts cannot use ES module imports:

1. `settings.js` (`DreamingToolsSettings`): defaults, valid values, and normalization for every feature's settings.
2. `keys.js` (`DreamingToolsKeys`): keyboard helpers shared by every feature with a key and by the options page: matching a physical key, recognizing a text field, and naming a key for display.
3. Feature files, for example `difficulty-core.js` and `difficulty.js`.
4. `content.js` (`DreamingToolsContent`): reads settings, creates each feature, and passes it the full normalized settings object at startup and after every synchronized change.

A wrong order throws on the real page but passes every unit test, because each test file imports scripts in its own order. So `tests/load-order.test.js` reads each manifest content-script list and the options page's script tags, and checks that every namespace a script reads is defined by an earlier one. The only exceptions are reads in `content.js` that run only on one host, listed in the test.

A background service worker, `background.js`, opens the options page once, on first install (`chrome.runtime.onInstalled` with reason `install`), because every feature is off by default and a fresh install would otherwise change nothing visible. Updates, extension reloads, and Chrome updates do not open it. A failure to open the page is logged, not thrown. The worker registers its listener synchronously at startup, as Manifest V3 requires.

On install and on update (which includes reloading an unpacked extension), the worker also refreshes Dreaming tabs that were already open. Chrome does not inject a newly installed or updated extension's content scripts into open tabs, and the copy already running there is orphaned: its `chrome.storage` listener stops firing, but its key listeners and page observer keep acting on the old settings. The worker queries non-discarded tabs matching the manifest's Dreaming content script and injects that script's own CSS and JS files with `chrome.scripting` (the `scripting` permission). It injects only packaged files listed in the manifest, never code strings or functions. A tab that cannot be injected is logged and skipped; the others continue. Discarded tabs are skipped because they reload, with the manifest's scripts, when the user returns to them. YouTube embed frames are not refreshed: each new video loads a new frame with the current script, so only a YouTube video open at update time stays on the old copy until the next video. Chrome updates do not orphan scripts, so they trigger nothing.

Each `content.js` copy, before reading settings, dispatches a `dreaming-tools:replaced` DOM event on `document`, then listens for that event itself. DOM events reach every script in the page regardless of which extension context injected it, so a running copy that hears the event calls `update` on each of its features with every enable switch (`…Enabled` setting) off. Features stop synchronously, so the old copy has removed its classes, listeners, badges, and observer before the new copy reads settings and starts. A replaced copy ignores later storage changes, and a copy replaced while still reading settings never starts. The event is not a security boundary: a script on the Dreaming page can dispatch it and switch the features off in that tab, and no DOM event can be authenticated (`isTrusted` is false for every script-created event, and any token would be visible to the page). This is accepted because the page could undo the features itself anyway and the next injection restores them; the event must only ever shut features down. Copies from versions before 0.9.0 do not listen for the event, so tabs running one need a manual reload once. A copy does not stop itself merely because it is orphaned: if injection into a tab fails, the old copy keeps working with its last settings, which is better than nothing.

A feature exposes a `name` and one method, `update(settings)`. It starts itself when its switch is on, refreshes when other settings change, and stops and restores the page when its switch is off. `update` may be called again before an earlier call has resolved, for example while a feature is still downloading data; implementations must converge on the settings from the most recent call regardless of the order in which earlier calls finish. Errors thrown by one feature are logged as `Dreaming Tools NAME feature failed to update.` and do not prevent other features from updating.

`content.js` keeps the raw stored values, applies each synchronized change to them (a removed key returns to its default), and normalizes the result for every update, so legacy migrations see whether a key was actually stored. The change listener is registered before the first update so that changes made while a feature is still starting are applied. Features must touch only their own page elements and extension-owned class names so that enabled features do not interfere.

Current features:

- Difficulty badges (`difficultyEnabled`), described below. Feature-frozen since 2026-11-19: maintained, but no new features (see DECISIONS.md).
- Subtitle de-emphasis (`subtitlesEnabled`), described in [Subtitles](#subtitles).
- Theater mode (`theaterEnabled`), described in [Theater mode](#theater-mode). New in 1.3.0.

## Language selection

Map `/spanish/` pages to the `es` catalog and `/french/` pages to the `fr` catalog. Download `https://app.dreaming.com/videos/prod/{language}.json`. Unsupported paths remain unchanged.

The language is read from the current address each time the feature updates the page, not once when the page loads, because Dreaming moves between pages without loading new ones. A tab can start on a page with no language (the language picker at the site root) and the badges appear once a language page is reached; switching between Spanish and French inside Dreaming switches the ratings. Each language's catalog is downloaded once per page, the first time it is needed. A download that fails is retried on the next settings change or language change, not on every page change. While no language is in the address, the feature shows no badges and downloads nothing.

## Video difficulty

Convert each catalog `difficultyScore` to Dreaming's displayed 0–100 value:

```text
round(clamp((difficultyScore - 200) / 24, 0, 100))
```

Match rendered videos by their `data-video-id` attribute.

### Dreaming's native behavior

Dreaming shows a difficulty badge on Browse thumbnails only when the list is sorted by difficulty. With no sort (`/spanish/browse`) or with a non-difficulty sort (`?sort=random`, `short`, `long`, `old`, or `new`), thumbnails show only the video duration. With `?sort=easy` or `?sort=hard`, thumbnails also show Dreaming's own difficulty badge (`.ds-video-thumbnail__badge--vocab-range`). Other views, such as Library and series cards, do not show native difficulty.

The extension never reads the `sort` parameter. It decides per thumbnail by checking whether the native badge is present, so it keeps working if Dreaming changes which sorts or views show difficulty. As a result, Fill missing and Enhanced everywhere look different only where native badges exist, which on Browse means the Easy and Hard sorts.

## Series difficulty

Match a series using the 24-character ID in its image URL or `series` URL parameter. Collect rounded difficulties for all scored catalog videos with that `seriesId`.

Display the minimum and maximum as `minimum–maximum`. Display one number when both endpoints are equal. Omit the badge when no scored episodes exist.

## Watch page

On a watch page, read the video ID from the `id` URL parameter and insert chips at the start of the `[data-testid="video-badges"]` row, before Dreaming's level badge. Show `Difficulty N` for a scored video, followed by `Series minimum–maximum` when the video belongs to a series with scored episodes. Omit chips the catalog cannot support.

Watch-to-watch navigation is client-side and may reuse or replace the badge row, so chips are updated when the URL's video ID changes. Because the page observer reruns enhancement on every child-node change, chip updates must not modify child nodes when chips are already current.

Chips apply the configured style. Size and position apply only to thumbnail badges. Disabling the feature removes the chips. Both behaviors insert them, because Dreaming shows no difficulty on the watch page.

## Options

The options page has one card per feature: Subtitles, Theater mode, and Difficulty badges, so the two player features sit together ahead of the feature-frozen badges. Each card starts with the feature's enable switch, followed by subsections with smaller headings: Subtitle appearance, Reveal, and Preview for subtitles; Layout and Key for theater mode, which has no preview; Badge behavior, Badge appearance, and Preview for difficulty. A switched-off feature's controls stay visible but disabled. Under the heading are a plain tagline saying what the extension is and that it is independent of Dreaming, then an info line (icon and muted text) saying every tool starts off and changes save automatically. A quieter note at the bottom, below Restore defaults, says open tabs update automatically and to reload a tab that doesn't respond to changes, for the cases tab refresh does not cover (a failed injection, a YouTube video open during an update, or a copy older than 0.9.0).

The Subtitles card previews both players side by side (stacked on narrow windows), labelled "Dreaming player" and "YouTube player (free accounts)" (premium accounts always get Dreaming's player; see [Which player a video uses](#which-player-a-video-uses)). Each preview draws its player's controls as they look while showing, in original simplified icons with no logos: Dreaming's thin orange progress bar with play, volume, and time at the left, next, settings, and fullscreen at the right, and a round back button at the top left; YouTube's volume, CC, and settings at the top right, time and fullscreen above a red progress bar with a round playhead. The controls are decorative (`aria-hidden`, no pointer events), and each caption sits just above them, where the player puts it while its controls show. Each uses that player's real container class (`.shaka-text-container`, and `.ytp-caption-window-container > .caption-window`), so `subtitles.css` styles it exactly as on the site; the Dreaming preview draws a solid black box behind the line, the YouTube preview a translucent box per line in YouTube's caption font. The configured reveal key works page-wide on the options page, following the chosen mode exactly as on Dreaming (Hold; Toggle with auto-hide; repeats ignored; window blur, switching subtitles off, or changing the mode, key, or auto-hide hides), and pressing a preview acts like the key, so in Toggle mode a click toggles. Either reveals both previews. The key is ignored while a new key is being chosen, in text fields, and with Ctrl, Alt, or Cmd held. Unlike on Dreaming, a focused select does not take the key: it previews, and the key never reaches the select, so it cannot change a setting through type-to-select. The page uses the shared logic in `subtitles-core.js` and `keys.js` rather than the content script's subtitles feature, whose capture-phase key listener on `window` would swallow the key press while a new reveal key is being chosen and which offers no way for a mouse press to share its reveal state. The two subtitle previews and the video badge preview show `preview-scene.svg`, an original flat illustration of a kitchen with a pot of water on the stove (matching the sample line), blurred on a pseudo-element so the subtitles and badge on top stay sharp; it contains no Dreaming frames or branding.

The Difficulty badges card previews two cards side by side at the same height, labelled "Video" and "Series": a 16:9 video thumbnail with a single rating (`42`), and a 2:3 series cover, like Dreaming's series catalog cards, with a range (`41–44`) on an original blurred coastline illustration, `preview-series.svg`. Like Dreaming's covers, it carries a poster title across the top ("HISTORIAS DEL FARO", set in Impact or a similar heavy system font), so the cover reads as a series poster even when blurred. The title sits just below a Small badge in an upper corner; a Medium or Large badge covers its small first line, as badges overlap titles on Dreaming's own covers. Both badges use the same classes as on Dreaming, `--video` and `--series`, and follow the style, size, and position settings. While the feature is off, both badges are hidden and each card shows an off notice. The video thumbnail also shows a duration (`5:49`) in its lower-right corner, imitating the pill Dreaming puts on every Browse thumbnail (`.ds-video-thumbnail__badge`: 10px text, 4px padding, 5px corners), so the preview shows why no badge position offers that corner. It stays visible while badges are off, as on Dreaming, and is hidden from screen readers. The series cover has none, because Dreaming's series cards show no duration.

The page follows the browser's light or dark preference. Every color is a token on `:root`, each redefined under `prefers-color-scheme: dark`; `color-scheme: light dark` lets native controls follow. The previews' caption colors imitate the players and are the same in both themes. Text sizes are in `rem`, so the page scales with the browser's default font size. A stylesheet test checks that every token has a dark value, that no literal colors appear outside the token blocks, that no font size is in pixels, and that every `url()` refers to a packaged file. Every feature is off by default, so a fresh install changes nothing on Dreaming until a feature is switched on; the options page opens by itself on first install for that reason (see [Features](#features)).

Store synchronized settings in one flat object. Subtitle settings are listed under [Subtitles](#subtitles). Difficulty defaults:

- Difficulty badges enabled: off
- Behavior: Fill missing difficulties only
- Style: Dreaming
- Size: Small
- Position: Upper right

Enhanced-everywhere behavior hides native difficulty badges and inserts configured badges. Fill-missing behavior preserves native badges and inserts configured badges only where needed. Disabling the feature removes extension badges, restores native badges, stops observing the page, and skips the catalog download.

Styles are Enhanced and Dreaming. Sizes are Small, Medium, and Large. Positions are Upper right, Upper left, and Lower left; Lower right is unavailable because Dreaming uses that corner for video duration. Every change saves immediately; there is no Save button, so nothing can be left unsaved. Choosing a new reveal key saves too, although it sets a hidden input that fires no change event. Both key pickers (reveal and theater) share one capture path: the next key press is taken, Escape cancels, a key that is not a letter, digit, or punctuation key is refused, and so is the other picker's current key. The reason appears directly under that picker's button (`#reveal-key-error` or `#theater-key-error`, `role="alert"`), not in the status line, which sits at the bottom of the page and out of sight. Nothing is saved when a key is refused. The message clears when that picker's next choice starts, when the other picker's key changes, when any other setting changes, and on Restore defaults. Those last two also end a key choice in progress, so a key pressed afterwards is not saved. Key buttons draw their own outline instead of the browser's focus ring: blue (`--info`) while waiting for a key, red (`--error`, class `key-button--invalid`) when the last key was refused or the keys clash, and the page's green (`--accent`) once a key is accepted, focus ring included. While theater mode is enabled and the stored keys are equal, the Theater mode card shows an error in the error color (`--error`, with a dark-mode value), "The theater key and the reveal key are both T. Choose a different theater key.", announced with `role="alert"` and referenced from the theater key's `aria-describedby`. Both key buttons are drawn red. The error disappears once either key changes. A failed write, including Restore defaults, is shown in the page's status line. A restore-defaults action saves the default settings for every feature and displays them once the write succeeds; if it fails, the form keeps the current settings. Saving reads each control directly, not through `FormData`, because `FormData` omits controls inside a disabled fieldset and would reset a switched-off feature's settings to defaults. Changes apply to open Dreaming pages through storage change events when the current content script is active.

Read stored settings by key list (`SETTING_KEYS`), not by passing defaults to `chrome.storage.sync.get`, so that missing keys stay distinguishable from stored ones. A legacy stored `behavior: "original"` from versions before the enable switch migrates to `difficultyEnabled: false` with the default behavior, unless `difficultyEnabled` is stored explicitly.

## Subtitles

Dreaming's player is built on Shaka Player. While the player's **Settings > Subtitles** is set to a language, Shaka renders the current line inside `.shaka-text-container`; with Subtitles set to Off the container is removed from the page. The extension never changes that player setting, and none of its subtitle behavior applies while the container is absent.

The feature does not modify the player. When enabled it sets classes on `<html>` (`dt-subtitles`, `dt-subtitles--style-STYLE`, and `dt-subtitles--revealed` while revealed), and `subtitles.css` styles `.shaka-text-container` through them. A container the player removes and re-creates is therefore styled without observing the page, and fullscreen keeps the styling because the player stays in the document.

Styles:

- **Blur** (default): `filter: blur(6px)`. Unreadable, but shows that a line is present.
- **Small and faint**: scaled to 60% from the bottom center at 40% opacity. Readable with deliberate effort, for learners who prefer a light de-emphasis.
- **Hidden**: fully transparent until revealed.

On Dreaming's player the styles go on `.shaka-text-container` without a transition: Dreaming animates that container's position with its own `transition: bottom 0.1s` (verified live), which any transition from the extension would replace, and the styles cannot move to the subtitle lines because Shaka sets an inline `opacity: 1` on each line, which would defeat the opacity-based styles. So on Dreaming's player the effects switch instantly, while YouTube-served captions fade over 120 ms. Every style applies only while not revealed (`:not(.dt-subtitles--revealed)`), so revealing hands control back to the player's own styles rather than resetting them, and shrinking uses the standalone `scale` property so it composes with any `transform` the player sets. The reveal key is a physical key code (`KeyboardEvent.code`, default `KeyS`), so it is layout independent, and is limited to letter, digit, and punctuation keys; Space, arrows, Enter, Escape, Tab, function keys, and modifiers are rejected because the player or browser uses them. Pressing `S` was verified on a live watch page to trigger no player action.

- **Hold** (default): revealed while the key is down; held-key repeats are ignored.
- **Toggle**: each press flips the state. Auto-hide (Off, 3, 5 default, or 10 seconds) hides again after the delay; each reveal restarts the timer, and toggling off cancels it.

Key listeners run in the capture phase on `window`, before the player's handlers. A matching key press is handled, and kept from the page with `preventDefault` and `stopPropagation`, only when subtitles are shown, the event target is not a text field, select, or editable element, and Ctrl, Alt, and Cmd are not held; Shift is allowed. Otherwise the key reaches the page unchanged. A press while the player shows no subtitles still hides a reveal, without consuming the key, so a Toggle reveal made before the player's subtitles were turned off does not reappear when they are turned back on. A release always hides in Hold mode, even if the player's subtitles were turned off or focus moved into a text field while the key was held; a release in a text field is not consumed. Losing window focus hides the subtitles, because the release may never arrive. Changing the reveal mode, key, or auto-hide returns to hidden. Disabling the feature removes its classes, listeners, and timer.

### YouTube-served videos

Many Dreaming videos are served through YouTube for accounts without premium (see [Which player a video uses](#which-player-a-video-uses)): the watch page shows `div.ds-youtube-player` containing a cross-origin `https://www.youtube.com/embed/...` iframe, there is no Dreaming settings menu, and captions are switched with YouTube's own CC control. Page scripts and stylesheets cannot reach into that frame, so a second content script runs in YouTube embed frames (`all_frames`) with `settings.js`, `subtitles-core.js`, `subtitles.js`, `content.js`, and `subtitles.css`.

The Dreaming content script is declared for the whole site, `https://app.dreaming.com/*`, not only `/spanish/*` and `/french/*`. Browsers inject content scripts only when a page loads, and Dreaming moves between pages without loading new ones, so a tab that started on another page (such as the language picker at the site root) would otherwise never get the tools (#56). This needs no new permission: the host permission was already the whole site. Pages without a player, cards, or a watch page are left unchanged, because each feature acts only on the elements it looks for.

`content.js` chooses features from its location: on `app.dreaming.com` it runs difficulty, subtitles, and theater mode; in `www.youtube.com` it runs subtitles and the theater relay only when `location.ancestorOrigins` is exactly `["https://app.dreaming.com"]`, so YouTube embeds on other sites, nested embeds, and directly opened embeds run nothing and read no settings. The stylesheet is inert elsewhere because its rules require the `<html>` classes. Inside the frame, the same styles apply to the children of `.ytp-caption-window-container` (YouTube's caption windows), never to the container itself: YouTube positions each caption window absolutely against the player, and a `filter` or `transform` on the container would become their containing block and move the captions out of view in windowed mode. This was observed live before the fix: captions vanished in windowed mode and appeared below the progress bar in fullscreen. The frame treats captions as on while that container is present; when it is absent the reveal key reaches YouTube unchanged and a local or forwarded press only hides a reveal, while releases and blurs always apply. YouTube's embed now uses a newer control layout (CC and settings in the top-right corner), so the classic `.ytp-subtitles-button` state is not relied on. If YouTube keeps the container mounted with CC off, the reveal key is consumed inside the frame with no visible effect; `S` has no known YouTube shortcut, so this is accepted. YouTube's class names are not a public interface and may change.

#### Which player a video uses

The same video can play in either player, depending on the account. This is observed behavior, not documented by Dreaming, and may change.

| Account | YouTube copy on Dreaming's channel, embedding allowed | YouTube copy with embedding turned off | Video not on YouTube |
|---|---|---|---|
| Premium | Dreaming's player | Dreaming's player | Dreaming's player |
| Free | YouTube embed | Dreaming's player | Dreaming's player |
| Logged out | Sign-up prompt, no player | Sign-up prompt, no player | Sign-up prompt, no player |

Evidence, 2026-11-13: watch page `6aec7f74a1ddb669a07fb7e5` played in Dreaming's player for the maintainer's premium account, and as an embed of YouTube video `ZxeljjcqOUE` (the same video on Dreaming's public channel) for the free test account. The maintainer also saw it switch from Dreaming's player to the YouTube embed after signing out and refreshing; a browser that had never signed in showed the sign-up prompt for it and for both pinned live-suite videos. `6ae0934444135614096a680f`, the live suite's YouTube-served video, is YouTube only for free accounts; `5e4d121caac87f3820954cb5`, its Dreaming-player video, uses Dreaming's player for both.

Evidence, 2026-11-20: watch page `6a391aae09d2527916e0419e` ("How True Are These Common Stereotypes?") has a public, listed copy on Dreaming's channel, YouTube video `BlqSM45E8V4`, but YouTube reports it as not playable in embeds (`playableInEmbed: false`, and its oEmbed request returns `Unauthorized`). The free test account got Dreaming's player for it, while `6aec7f74a1ddb669a07fb7e5`, whose copy allows embedding, was still a YouTube embed for the same account. In a new, empty Edge profile, both pages showed the sign-up prompt and no player.

Consequences: a video ID alone does not say which player a page will use, and "YouTube-served" means "YouTube-served for this account". Both players need support, because free accounts see YouTube embeds wherever an embeddable YouTube copy exists. Whether a copy allows embedding is Dreaming's per-video choice on YouTube and can change without anything changing on Dreaming's site. See [TESTING.md](TESTING.md#which-player-a-page-uses) for how this affects testing.

Keys go to whichever frame has focus. Inside the YouTube frame, the feature handles the reveal key itself. On the Dreaming page, when Dreaming's own subtitle container is absent but a YouTube player is present, the feature consumes the reveal key (it cannot see whether YouTube captions are on) and forwards `press` (not repeats), `release`, and window `blur` with `postMessage({ source: "dreaming-tools", type: "subtitles-reveal", event }, "https://www.youtube.com")`. The frame applies only messages whose origin is `https://app.dreaming.com` and whose fields match exactly. It deliberately does not check `event.source`: any Dreaming-origin sender may send these messages, which can only show or hide captions. Focus moving between the page and the frame blurs one of them, which re-hides the captions.

Picture-in-picture is outside this feature's reach. Dreaming's player enters picture-in-picture when the viewer switches to another tab, and, with the player's subtitles on, the subtitles appear in that window at normal size and fully readable. The styles act on the page's caption elements, which that window does not use. With the player's subtitles off, none appear there either. YouTube-served videos do not enter picture-in-picture on a tab switch; that is Dreaming's choice, not the extension's. Observed by the maintainer in Chrome on 2026-11-08. This corrects an earlier note that picture-in-picture showed no subtitles on either player. Whether the extension could reach those subtitles is an open TODO item.

The options page reuses `subtitles.css` for a preview by setting the same `<html>` classes, and pressing and holding the preview reveals it. The reveal key is chosen by clicking the key button and pressing a key; Escape cancels and disallowed keys are rejected with a message. Auto-hide is shown only in Toggle mode.

Subtitle settings and defaults: `subtitlesEnabled` off; `subtitleStyle` Blur; `revealMode` Hold; `revealKey` `KeyS`; `revealAutoHide` 5 seconds.

## Theater mode

Built in `theater.js` (the page feature, `createTheaterFeature`, and the frame relay, `createTheaterRelay`, with the message format they share) and `theater.css`, from the design agreed on 2026-12-02 (see DECISIONS.md). New in 1.3.0. It is tested at all three automated layers: unit tests, fixture layout tests (`tests/browser/theater-layout.spec.js`), and a live spec (`tests/live/theater.logged-in.spec.js`), with hand checks in TESTING.md. The probes behind the design are in TODO.md, Player basics.

Dreaming's watch page caps the player at about 884 CSS pixels wide in any wide window. `.ds-watch-page` has `max-width: 1320px`, and the 340px playlist and 32px gap sit beside the video. The only way to a bigger picture today is fullscreen. Theater mode lets the player grow with the browser window, as YouTube's theater mode does. It changes only the page layout around the player, never the player or what Dreaming offers.

**Settings**, all off or unchanged by default:

- **Theater mode enabled** (`theaterEnabled`): off. While off, nothing on the page changes and the key does nothing.
- **Theater key** (`theaterKey`): a physical key code, default `KeyT` (YouTube's theater key). The same rules as the reveal key apply: only letter, digit, and punctuation keys. The two keys must differ. The key pickers refuse a clash in either direction: choosing the reveal key as the theater key, or the theater key as the reveal key, shows an error and is not saved. A clash can already exist in storage, because `T` is a valid reveal key today, so a user whose reveal key is `T` gets the default theater key `T` without choosing it. In that case `normalizeSettings` keeps both stored values unchanged, the reveal key keeps working as before, and the theater key does nothing until the user picks another. While theater mode is enabled and the keys clash, the options page shows an error that is obvious at a glance, with both key fields outlined in the error color and a message such as "The theater key and the reveal key are both T. Choose a different theater key." It shows as soon as theater mode is switched on and stays until the clash is resolved. Theater mode can only be switched on from the options page, so no one meets the clash without seeing it.
- **Also hide the sidebar** (`theaterHideSidebar`): off. While theater mode is on, it also hides Dreaming's left sidebar for more width.

**Toggling.** Pressing the theater key on a watch page switches theater mode on or off. Key handling follows the reveal key's rules: capture-phase listener on `window`; ignored in text fields, selects, and editable elements, and with Ctrl, Alt, or Cmd held; held-key repeats ignored. On a watch page, with theater mode enabled and no key clash, a matching press is consumed (`preventDefault` and `stopPropagation`), so the player never sees it. On any other page it is ignored and not consumed. Inside a YouTube embed, a frame-side theater relay handles the key. It is its own small feature in the frame, alongside the subtitles feature, and it listens whenever `theaterEnabled` is on and the keys don't clash, whatever the subtitle settings say: the subtitles feature removes its own key listener when subtitles are off. The relay consumes the key and sends `{ source: "dreaming-tools", type: "theater-toggle" }` to the Dreaming page with `postMessage`, using the exact target origin `https://app.dreaming.com`. The page accepts only that exact shape from the `https://www.youtube.com` origin, and only when `event.source` is the `contentWindow` of one of the page's YouTube embed frames (the frames it already collects to forward the reveal key). The reverse, page-to-frame reveal relay deliberately skips that check (see Subtitles); here it is cheap, so it is done. Disabling the feature removes its classes, listeners, and message handler, which restores the page. So does a stored key clash: the feature stops, so a state remembered from before the clash does not stay on with no key to switch it off.

**Remembered state.** Theater mode stays on or off across visits, like YouTube's. The current state (`theaterOn`) is stored in `chrome.storage.local`, not `sync`, because the right choice depends on the screen, and a laptop and a desktop monitor may differ. It is extension storage, not Dreaming's. A toggle in one tab applies to every open Dreaming tab through the storage change event. A reload, a new tab, a browser restart, or a replacement copy after an update (`dreaming-tools:replaced`) reads the stored state and restores it. Switching the feature off leaves the stored state alone, so switching it back on returns to the learner's last choice. Restore defaults sets it to off after the default settings are saved, and reports a failure in the status line. The stored state is read once when the feature starts. A key press or a change from another tab before that read finishes wins over it, and a read that finishes after the feature stopped is ignored. If the read fails, theater mode starts off and the error is logged; a failed save is logged and the page still toggles.

**Layout.** While on, the feature sets `dt-theater` on `<html>`, plus `dt-theater--hide-sidebar` when that option is on. Every rule in the feature's stylesheet requires those classes and the presence of `.ds-watch-page`. So the rules do nothing while theater mode is off, or on other pages after client-side navigation away. The rules use only Dreaming's stable `ds-` classes and its `--sidebar-width` custom property, never generated CSS-module names. While on:

- `.ds-watch-page` loses its `max-width`, and `.ds-watch-page__sections` becomes a centered column.
- `.ds-video-section` is as wide as the smaller of the available width and what the window's height allows at the player's aspect ratio: `min(100%, (100vh − TOP_OFFSET) × ratio)`. `TOP_OFFSET` is the space above the player, the 56px top bar plus page padding, about 120px. The ratio is fixed per player, matching Dreaming's inline values as measured live. It is 16:9 for Dreaming's player, whose slot `.ds-video-section__player` has `aspect-ratio: 16 / 9`. It is 2:1 for the YouTube embed, whose slot has `aspect-ratio: 2 / 1`. Both ratios are a custom property, `--dt-theater-ratio`, set on `:root` (2 when the page has a `.ds-youtube-player`), so the video section and the playlist below it get the same width. Both players size themselves to the slot, with no script, so they grow with it (measured live).
- Why fixed ratios: CSS cannot read the slot's inline `aspect-ratio`, and a box cannot be clamped to both the available width and the window height while keeping a ratio it does not know. Sizing by height instead and letting the slot's `aspect-ratio` set the width was considered. With a definite height, a width cap changes the box's shape instead of shrinking the height to match. If Dreaming changes either inline ratio, the player still fits the width but no longer fills the height exactly. The fixture and live tests compare the player's measured height with the window's, so such a change is caught.
- `.ds-playlist-section` moves below the video column, at the same width. It gets an explicit height of `100vh − 160px`, because its contents are absolutely positioned and the section collapses to 0px in a column. It sits below "View comments", because comments are inside the video column.
- Theater mode applies at every window width, with no breakpoint; the sizing rule handles small windows.

**Sidebar.** With `dt-theater--hide-sidebar` set and a watch page present (`:root:has(.ds-watch-page)`), the feature sets `--sidebar-width: 0px` on `:root` and hides `.ds-sidebar-area`. Dreaming's top bar, content area, and sidebar all read that property, so the page spans the full width (measured live: player 1099×618 → 1355×762 at 1424×1123). The `:has()` condition keeps the sidebar visible on other pages after client-side navigation. Below `991.98px`, Dreaming already hides the sidebar and shows its bottom navigation bar; the option leaves that bar alone, so it changes nothing there. Overriding a custom property the page owns is a new kind of rule for this extension, and Dreaming may rename it.

**No `!important`.** A live probe on 2026-12-02 read Dreaming's style sheets on both kinds of watch page. Every Dreaming rule theater mode overrides is a single class with no `!important`, and `--sidebar-width: 256px` is set on `:root` in a style sheet, not inline on `<html>`. Theater rules start with `:root.dt-theater:has(.ds-watch-page)` and are always more specific, so none uses `!important`; a stylesheet test keeps it that way.

**Measured live** with the built extension on 2026-12-02, at 1424×1000 unless noted:

| | Off | Theater | + hide sidebar | 1424×600 | 800×1000 |
|---|---|---|---|---|---|
| Dreaming player | 732×412 | 1104×621 | 1360×765 | 853×480 | 736×414 |
| YouTube slot | 732×366 | 1104×552 | 1360×680 | 960×480 | 736×368 |

In the short window both players fill the height exactly (600 − 120 = 480) at their own ratios. The playlist is 840px tall below the video, a reload keeps theater mode on, pressing the key again restores Dreaming's exact layout, and on the Browse page with theater mode on the sidebar stays 256px wide.

**Captions.** On YouTube-served videos, YouTube sizes captions to the player, so in theater mode they grow in proportion. Checked by hand on 2026-12-02: about 15 CSS px tall at 633px wide, about 25 CSS px at 1105px. Subtitle de-emphasis and the reveal key work unchanged at the larger size. Dreaming's player keeps its caption text at 18px at any size, so captions there look small in theater mode (see TODO.md, caption size). Theater mode never changes caption styles itself.

**Cropping.** Dreaming's 2:1 YouTube slot fills its box with YouTube's cover fit. A 16:9 video therefore probably loses about 5–6% at the top and bottom in both layouts; this was not confirmed against the source. Theater mode enlarges the same framing and adds no crop of its own (compared by hand on 2026-12-02).

**Fullscreen and picture-in-picture.** Theater mode changes only ancestors of the player, so fullscreen and picture-in-picture behave as without it. Confirmed for 1.3.0: the live suite enters and leaves fullscreen in theater mode, and picture-in-picture was checked by hand in Chrome and Edge on 2026-12-03.

**Privacy and store texts.** CSS, a key listener, and one stored on/off state, with no new data collected or sent. For 1.3.0, `PRIVACY.md` (effective 2026-12-02) lists the theater preferences and the per-device on/off state. It says the extension listens for the theater key as well as the reveal key, and that inside a YouTube embed a theater key press is passed to the Dreaming page as a message saying only that the key was pressed. `STORE_LISTING.md` and `PUBLISHING.md` describe the YouTube content script the same way, and the listing gains a Theater mode section.

## Dynamic content

When the difficulty feature is enabled, process the initial document after downloading the catalog. Observe descendant additions and reprocess the document on the next animation frame. Badge insertion must be idempotent. A series card nested inside another series card gets no badge of its own; only the outer card is badged.

## Supported views

- Library video cards, including History and My list
- Library series cards
- Series catalog cards
- Continue watching series cards on the Series page (`[data-testid="series-card"]`)
- Series modal cover and episode cards
- Browse cards, with or without native difficulty badges depending on sort order
- Watch page metadata for Dreaming's player and embedded YouTube videos

## Distribution package

Build `dist/dreaming-tools-VERSION.zip` with a cross-platform Node script. Require matching package and manifest versions, all manifest-referenced files, and an exact runtime allowlist containing only the manifest, four PNG icons, and twelve `src/` files. Use fixed ZIP metadata and stable file order so unchanged inputs produce byte-identical archives. Never silently replace a release archive: the release build refuses to overwrite an existing `dist/dreaming-tools-VERSION.zip` whose contents differ unless forced. Test builds (`--dev`) go to `dist/dev/` and may be replaced freely. CI must build, verify, and retain the package as a short-lived artifact.

## Browser compatibility

Support the current and previous stable desktop Chrome major versions on macOS, Windows, and mainstream Linux environments. Support current stable Microsoft Edge on Windows. Support current stable desktop Firefox from 1.2.0, validated by hand on macOS. Mobile browsers and ChromeOS are not validated or supported.

One manifest serves both browser families. It declares the background file twice: `background.service_worker` for Chrome and `background.scripts` for Firefox, which runs MV3 background code as a non-persistent background script rather than a service worker. Both name `src/background.js`, which has no `importScripts` and runs unchanged in either. `browser_specific_settings.gecko` carries the Firefox add-on ID (`dreaming-tools@jefelabs`) and declares that no data is collected. Chrome ignores both Firefox keys. One manifest and one ZIP serve both browsers.

Automated unit and DOM tests are required for every change. Fixture-based browser tests render the extension's styles on a copy of Dreaming's page structure in headless Chromium, without Dreaming credentials (`npm run test:browser`, run in CI); they cover theater-mode layout, and subtitle layout at windowed and fullscreen sizes is planned. Live Dreaming compatibility remains a manual release gate using the matrix in `docs/TESTING.md`.

## Security and privacy

Request only storage (synchronized preferences, plus theater mode's local on/off state), Dreaming host access, and a content script for YouTube embedded players that acts only when embedded directly in Dreaming. Catalog requests must omit credentials. Store only normalized display and keyboard preferences, synchronized, and theater mode's on/off state, per device in `chrome.storage.local`. Do not add analytics, advertising, remote code, credential access, cookie access, account-data collection, or premium-access bypass. Public disclosures live in `PRIVACY.md` and `SECURITY.md`.

## Failure behavior

If the catalog cannot be downloaded or parsed, leave the page unchanged and report one error in the browser console. The next settings update retries the download.
