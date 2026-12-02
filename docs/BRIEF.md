# Dreaming Tools Brief

## Purpose

Provide small, independent companion tools for Dreaming that support comprehensible-input learning without changing what Dreaming offers. The difficulty tool shows Dreaming's existing relative difficulty information consistently wherever users encounter videos or series. The subtitles tool supports listen-only practice by keeping subtitles unreadable until the learner deliberately reveals them to check a word.

The longer-term goal is for Dreaming's player to do the basic things YouTube's player does: grow with the browser window (a theater mode) as well as fill the screen, play in picture-in-picture, and keep the extension's tools working in every one of those views, including subtitle de-emphasis in picture-in-picture. Further player conveniences are added as they prove useful.

## Users

Dreaming language learners with an account, free or premium, for example those who use difficulty to choose appropriate videos from Library history and series views. Logged-out visitors are not a target audience: Dreaming shows them a sign-up prompt and no player.

## Constraints

- Do not collect credentials, cookies, tokens, or account data.
- Select the public language catalog from the current Dreaming URL.
- Support Spanish and French while keeping language selection extensible.
- Target desktop Chromium browsers and desktop Firefox; do not claim support for a browser, or for mobile, without separate validation.
- Ship as one extension in which every tool can be enabled or disabled independently, and any combination of enabled tools works together on the same page.
- A disabled tool makes no page changes and starts no network requests.
- Let users enhance all difficulty badges or fill only missing badges.
- Support dynamically rendered cards and modals.
- Avoid dependencies on generated CSS-module class names.
- Never turn the player's subtitles on or off; the player's own Settings > Subtitles choice always decides whether subtitles exist.
- Player enhancements change how the player is shown (its size, layout, or window), never what Dreaming offers: no content, features, or premium-only behavior unlocked, and no account-tier rule bypassed.
- Every player enhancement is a setting that is off by default, like every other tool.
- Keyboard handling must not capture keys while the user is typing, and must not take keys the player or browser relies on.
