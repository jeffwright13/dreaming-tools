# Publishing and Maintenance Plan

This document is the launch and release checklist for Dreaming Tools. Complete each phase in order; unchecked items are planned work, not claims about the current release.

## 1. Release builds

- [x] Add final extension icons at 16, 32, 48, and 128 pixels.
- [x] Add a repeatable packaging command that creates `dist/dreaming-tools-VERSION.zip`.
- [x] Verify the ZIP contains only `manifest.json`, required icons, and `src/` runtime files.
- [x] Publish GitHub releases with the exact ZIP, its SHA-256, and test results.

A community beta (recruited Spanish and French testers on free and premium accounts across several platforms) was planned here and dropped: it was never announced, so no outside testers took part. See `docs/DECISIONS.md`. The coverage it was meant to provide is listed as known limitations in each release's notes instead. Unpacked distribution is still for technically comfortable users. Do not ask users to bypass browser security warnings or download builds from unofficial mirrors.

## 2. Dreaming Languages outreach

- [x] Contact Dreaming Languages before broad promotion. Dreaming approved an earlier version that had only the difficulty badges. A follow-up describing the subtitle tool got no specific answer.
- [ ] Explain that the extension displays public difficulty data and does not unlock premium content.
- [x] Ask about branding, catalog use, and a preferred support/contact channel. The follow-up asked about the name and a support channel; neither question got a specific answer.
- [ ] Record any constraints in `docs/DECISIONS.md` and update the store listing accordingly.

The extension must not imply affiliation or endorsement without explicit permission.

## 3. GitHub community setup

- [x] Enable GitHub Issues.
- [x] Add structured issue forms for general bugs, badge problems, layout problems, new languages, and feature requests.
- [x] Add a pull request template with the test matrix and privacy/security checks.
- [x] Confirm GitHub secret scanning and push protection are enabled.
- [x] Enable private vulnerability reporting.
- [x] Confirm GitHub Actions are enabled for the repository.
- [x] Add a GitHub Actions workflow for tests with coverage, dependency audit, syntax checks, and manifest validation.
- [x] Extend CI with package construction, allowlist verification, and artifact upload.
- [x] Enable Dependabot vulnerability alerts and security updates.
- [x] Protect `main`: require an up-to-date pull request, passing `Test and audit`, linear history, and resolved conversations; block force pushes and deletion.
- [x] Add a support link to the repository.
- [x] Add the support link to the Chrome Web Store listing when it exists.

Do not put Dreaming credentials, browser profiles, session cookies, or Chrome Web Store credentials in repository secrets. Current CI requires no secrets.

## 4. Chrome Web Store preparation

- [x] Register and verify a Chrome Web Store developer account.
- [x] Add icons, at least one compliant screenshot, a short description, a detailed description, and support information. The listing text and privacy-tab answers are drafted in `docs/STORE_LISTING.md`.
- [x] Link to the repository `PRIVACY.md` using a stable public URL.
- [x] Complete the privacy questionnaire consistently with `PRIVACY.md` and `SECURITY.md`.
- [x] Justify the `storage` permission as synchronized user preferences, plus theater mode's per-device on/off state in `chrome.storage.local` (from 1.3.0).
- [x] Justify the `scripting` permission as re-injecting the extension's own packaged content script into Dreaming tabs that were open during an install or update, so they keep responding to settings changes. It injects only files from the package, never remote or generated code.
- [x] Justify host access to `https://app.dreaming.com/*` as page enhancement and public catalog retrieval.
- [x] Justify the content script on `https://www.youtube.com/embed/*` as applying the subtitle style to captions in the YouTube player that Dreaming embeds for some videos. There it only styles the caption display, listens for the reveal key (pressed in the player or relayed from the Dreaming page), and passes a theater key press up to the Dreaming page (from 1.3.0); it makes no network requests and collects no data.
- [x] Confirm that no remote code, analytics, advertising, credential access, or premium-access bypass exists.
- [x] Run the release checks in `docs/TESTING.md`.
- [x] Inspect the final ZIP manually before upload.

Official developer dashboard: https://chrome.google.com/webstore/devconsole

## 5. Store package contents

The packaged ZIP should contain only runtime assets, for example:

```text
manifest.json
icons/
src/
  background.js
  content.js
  difficulty-core.js
  difficulty.css
  difficulty.js
  keys.js
  options.css
  options.html
  options.js
  preview-scene.svg
  preview-series.svg
  settings.js
  subtitles-core.js
  subtitles.css
  subtitles.js
```

It must exclude development and private material, including:

```text
.git/
.github/
node_modules/
coverage/
tests/
docs/
.env*
package.json
package-lock.json
vitest.config.js
```

The package process must fail if required files are missing, versions disagree, or unexpected files are present.

## 6. Submission and launch

- [x] Upload the ZIP and complete all listing fields.
- [x] Save the submitted ZIP and listing text with the release records.
- [ ] Address review feedback without weakening permissions, privacy, or security controls.
- [x] Publish initially to a limited audience if the store supports the desired rollout. Published Unlisted: 1.0.0 approved 2026-11-13, 1.1.0 published 2026-11-15, 1.2.0 published 2026-11-17. Switched to Public with 1.2.0, submitted 2026-11-22; the developer dashboard showed "Published - public" by 2026-12-03. 1.3.0 submitted for review 2026-12-03 and approved 2026-12-04. Store listing: https://chromewebstore.google.com/detail/dreaming-tools/pbjdmcekjgbjjiedeckkbppcchhfngdc
- [x] Verify installation from the store on a clean Chrome profile. Done with 1.3.0 on 2026-12-04, in a separate Chrome data folder (`--user-data-dir`): the options page opened by itself, a tool switched on worked on a Dreaming page, and the theater key worked.
- [ ] Announce only after store installation and automatic updates are confirmed.

## 6a. Firefox Add-ons

The same ZIP that goes to the Chrome Web Store is submitted to Firefox Add-ons (addons.mozilla.org, AMO), from 1.2.0 on. The listing text is in `docs/STORE_LISTING.md`.

- [x] Create an AMO developer account (Mozilla account with two-step authentication) and accept the Firefox Add-on Distribution Agreement.
- [ ] Set the developer profile's display name to Jefe Labs, matching the Chrome publisher.
- [x] Confirm the add-on ID in `manifest.json` (`dreaming-tools@jefelabs`). It is permanent once submitted.
- [x] Submit the 1.2.0 ZIP as a listed add-on ("On this site"), answering that it contains no minified, concatenated, or machine-generated code, so no source upload is needed.
- [x] Complete the listing: summary, description, category, MIT license, support and homepage URLs, privacy policy link, and screenshots. AMO approved 1.2.0 on 2026-11-20, and 1.3.0 on 2026-12-03 within minutes of upload (automatic approval; a human review may follow): https://addons.mozilla.org/firefox/addon/dreaming-tools/
- [ ] Address review feedback without weakening permissions, privacy, or security controls.
- [x] Install the published add-on in a clean Firefox profile. Done with 1.3.0 on 2026-12-04: the store install had access to app.dreaming.com without asking (its extensions-menu row said "Can always read and change data on this site"), unlike a build loaded by hand, and the tools worked after a reload of the watch page.

After an update, `about:addons` can show the previous release's description next to the new version number, even after a reinstall, while addons.mozilla.org shows the new text. The Details text is not in the package: Firefox downloads it from AMO into the profile's `addons.json` and refreshes that file about once a day. Clearing the browser cache does not touch it. Seen on 1.3.0 (2026-12-03): the profile's `addons.json` still recorded 1.2.0 and its description. To see the new text at once, quit Firefox, delete that profile's `addons.json` (not `extensions.json`, the list of installed add-ons), and restart; Firefox downloads it again. Users need do nothing; the daily refresh catches up.
- [x] Link the listing from `README.md` and `docs/INSTALL.md`.

## 7. Release checklist

For every release:

1. Update implementation and living documentation.
2. Record non-obvious decisions in `docs/DECISIONS.md`.
3. Run:

   ```bash
   npm ci
   npm test
   npm run test:coverage
   npm run test:browser
   npm audit --omit=dev
   npm audit
   ```

   The runtime audit must report 0 vulnerabilities. Review the full audit's dev-dependency advisories rather than forcing breaking upgrades.

4. Complete the required manual matrix in `docs/TESTING.md`. Also run the YouTube-served subtitle item of its Live-site smoke tests by hand, in the browser signed in to the free account: the live suite skips its YouTube spec (opt-in with `LIVE_YOUTUBE=1`), because YouTube does not play under automation. Run the theater-mode items there by hand too (picture-in-picture, Firefox including the key inside a YouTube player, and YouTube on the free account), which the live suite cannot cover.
5. Verify `package.json` and `manifest.json` versions match.
6. Bump the version according to Semantic Versioning.
7. Build and inspect the store ZIP (`npm run package`, then `npm run package:verify`). Run the live suite and confirm that its test build in `dist/dev/` has the same SHA-256 as the release ZIP.
8. Merge through `main`, create the version tag, and push tags.
9. Create a GitHub Release with changes, known limitations, test results, and the exact ZIP.
10. Upload the same ZIP to the Chrome Web Store and to Firefox Add-ons. Only the name and version, and on Chrome the summary and icon, come from the package. Everything else on the listings is entered by hand in each dashboard, so compare it with `docs/STORE_LISTING.md` and update what changed:
    - the detailed description and the Chrome test instructions;
    - Chrome's Privacy practices tab: the single purpose and the permission justifications, which change whenever a tool or a permission's use changes;
    - the AMO summary;
    - the screenshots and the promo tile: regenerate them with `npm run store:screenshots`, after updating the tile's tagline in `scripts/store-screenshots.js` if the release adds a tool.
11. Verify the published update on a clean profile.

Prove the manual release process before automating publication. CI may build and validate artifacts, but store publishing should remain approval-gated.

## 8. Maintenance expectations

Likely maintenance triggers are Dreaming DOM changes, catalog schema or URL changes, native badge changes, new language routes, Chrome extension policy changes, and dependency advisories.

Maintenance practices:

- Triage confirmed user reports with browser, platform, route, and settings details.
- Track a bug in a released version that users could hit as a GitHub issue, so they can find it and see which release fixes it; the fixing PR says `Fixes #N`. Bugs caught before a release, test problems, and ideas stay in `docs/TODO.md` or go straight into a PR.
- Keep stable selectors and avoid generated CSS-module names.
- Add a regression test before fixing a compatibility bug.
- Review dependencies periodically; runtime packages should remain unnecessary.
- Consider a scheduled unauthenticated check that `es.json` and `fr.json` respond and retain required fields.
- Never automate login or store Dreaming credentials for compatibility monitoring.
- Re-run the manual smoke matrix after meaningful Dreaming redesigns.

This should be occasional maintenance, but a Dreaming frontend redesign may require prompt selector updates.

## 9. Other browsers

Microsoft Edge is an initial compatibility target because it uses Chromium and can install Chrome Web Store extensions. A separate Edge Add-ons listing is optional and should be considered only after Chrome publication is stable.

Firefox is supported from 1.2.0 and published on Firefox Add-ons with the same ZIP as the Chrome Web Store (see 6a and the 2026-11-17 entry in `docs/DECISIONS.md`). Its checks are manual, because the live Playwright suite cannot load an extension into Firefox (see `docs/TESTING.md`). Firefox-specific behavior, such as how its content scripts see page objects, is checked by hand before each release.
