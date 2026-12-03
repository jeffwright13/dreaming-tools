(() => {
  const {
    DEFAULT_SETTINGS,
    SETTING_KEYS,
    THEATER_STATE_KEY,
    isAllowedKeyCode,
    keysClash,
    normalizeSettings,
  } = globalThis.DreamingToolsSettings;
  const { formatKeyCode, isKeyPress, isTypingTarget } = globalThis.DreamingToolsKeys;
  const { nextRevealState } = globalThis.DreamingSubtitlesCore;
  const form = document.querySelector("#settings-form");
  const behaviorControls = document.querySelector("#behavior-controls");
  const appearanceControls = document.querySelector("#appearance-controls");
  // Each preview badge with its card type, as difficulty.js labels them.
  const previewBadges = [
    [document.querySelector("#preview-badge"), "video"],
    [document.querySelector("#preview-series-badge"), "series"],
  ];
  const previewDisabledNotices = document.querySelectorAll(".preview-disabled");
  const subtitleControls = document.querySelector("#subtitle-controls");
  const autoHideControl = document.querySelector("#auto-hide-control");
  const revealKeyButton = document.querySelector("#reveal-key-button");
  const theaterControls = document.querySelector("#theater-controls");
  const theaterKeyButton = document.querySelector("#theater-key-button");
  const clashError = document.querySelector("#key-clash-error");
  const revealKeyError = document.querySelector("#reveal-key-error");
  const theaterKeyError = document.querySelector("#theater-key-error");
  const subtitlePreviews = document.querySelectorAll("#subtitle-preview, #youtube-subtitle-preview");
  const resetButton = document.querySelector("#reset-options");
  const status = document.querySelector("#status");
  const root = document.documentElement;
  const CAPTURE_PROMPT = "Press a key…";
  const NUMERIC_SETTINGS = new Set(["revealAutoHide"]);
  const REVEALED_CLASS = "dt-subtitles--revealed";
  const REVEAL_SETTINGS = ["revealMode", "revealKey", "revealAutoHide"];
  const MILLISECONDS_PER_SECOND = 1000;

  // The previews can be revealed with the configured key, page-wide, or by
  // pressing a preview, following the chosen mode as on Dreaming. This uses
  // the shared logic in subtitles-core.js and keys.js rather than the content
  // script's feature: that feature listens in the capture phase on window,
  // which would swallow the key press while a new reveal key is being
  // chosen, and it offers no way for a mouse press to share its state.
  let previewSettings = null;
  let previewRevealed = false;
  let autoHideTimer = null;

  // The two key pickers. Each must differ from the other: choosing one's key
  // for the other is refused, in either direction.
  // A refused key is reported under its own button, not in the status line,
  // which sits at the bottom of the page, out of sight.
  const KEY_PICKERS = {
    revealKey: { button: revealKeyButton, error: revealKeyError, name: "reveal key", other: "theaterKey" },
    theaterKey: { button: theaterKeyButton, error: theaterKeyError, name: "theater key", other: "revealKey" },
  };
  // The setting whose new key is being chosen, or null.
  let capturingKey = null;
  // Why each picker's last key was refused, until its next choice starts.
  const keyRefusals = { revealKey: null, theaterKey: null };

  // Read each control directly rather than through FormData: FormData skips
  // controls inside a disabled fieldset, which would reset a switched-off
  // feature's settings to defaults on save. It also reports checkboxes as
  // "on" and numbers as strings.
  function readForm() {
    return normalizeSettings(Object.fromEntries(SETTING_KEYS.map((key) => {
      const control = form.elements.namedItem(key);
      if (control?.type === "checkbox") {
        return [key, control.checked];
      }
      const value = control?.value;
      return [key, NUMERIC_SETTINGS.has(key) ? Number(value) : value];
    })));
  }

  function renderDifficultyPreview(settings) {
    const disabled = !settings.difficultyEnabled;
    behaviorControls.disabled = disabled;
    appearanceControls.disabled = disabled;
    for (const notice of previewDisabledNotices) {
      notice.hidden = !disabled;
    }
    for (const [badge, cardType] of previewBadges) {
      badge.hidden = disabled;
      badge.className = [
        "ds-difficulty-extension-badge",
        `ds-difficulty-extension-badge--${cardType}`,
        `ds-difficulty-extension-badge--style-${settings.style}`,
        `ds-difficulty-extension-badge--size-${settings.size}`,
        `ds-difficulty-extension-badge--position-${settings.position}`,
      ].join(" ");
    }
  }

  // The preview reuses subtitles.css, which keys off classes on <html>, so the
  // options page sets the same classes the content script would.
  function renderSubtitlePreview(settings) {
    subtitleControls.disabled = !settings.subtitlesEnabled;
    autoHideControl.hidden = settings.revealMode !== "toggle";
    const previous = previewSettings;
    previewSettings = settings;
    if (!settings.subtitlesEnabled || REVEAL_SETTINGS.some((key) => previous && previous[key] !== settings[key])) {
      setPreviewRevealed(false);
    }
    for (const name of [...root.classList]) {
      if (name.startsWith("dt-subtitles")) {
        root.classList.remove(name);
      }
    }
    if (settings.subtitlesEnabled) {
      root.classList.add("dt-subtitles", `dt-subtitles--style-${settings.subtitleStyle}`);
      root.classList.toggle(REVEALED_CLASS, previewRevealed);
    }
  }

  // A key button is red while its last key was refused or while theater mode
  // is on with both keys equal; otherwise it has the normal look.
  function renderKeyButtons(settings) {
    const clash = settings.theaterEnabled && keysClash(settings);
    for (const [key, { button, error }] of Object.entries(KEY_PICKERS)) {
      if (key !== capturingKey) {
        button.textContent = formatKeyCode(settings[key]);
      }
      button.classList.toggle("key-button--capturing", key === capturingKey);
      const refusal = keyRefusals[key];
      error.hidden = refusal === null;
      error.textContent = refusal ?? "";
      // A class, not aria-invalid: ARIA does not support aria-invalid on
      // buttons. The message itself is tied to the button and announced.
      button.classList.toggle("key-button--invalid", refusal !== null || clash);
    }
  }

  // A clash matters only while theater mode is on: its key then does nothing
  // until the user picks another. A stored clash (a reveal key of T from
  // before theater mode) is shown, never fixed silently.
  function renderTheater(settings) {
    theaterControls.disabled = !settings.theaterEnabled;
    const clash = settings.theaterEnabled && keysClash(settings);
    clashError.hidden = !clash;
    clashError.textContent = clash
      ? `The theater key and the reveal key are both ${formatKeyCode(settings.theaterKey)}. Choose a different theater key.`
      : "";
  }

  function setPreviewRevealed(next) {
    previewRevealed = next;
    root.classList.toggle(REVEALED_CLASS, previewRevealed);
    clearTimeout(autoHideTimer);
    autoHideTimer = null;
    const { revealMode, revealAutoHide } = previewSettings ?? {};
    if (previewRevealed && revealMode === "toggle" && revealAutoHide > 0) {
      autoHideTimer = setTimeout(
        () => setPreviewRevealed(nextRevealState(previewRevealed, "timeout", previewSettings)),
        revealAutoHide * MILLISECONDS_PER_SECOND,
      );
    }
  }

  function applyRevealEvent(event) {
    if (previewSettings?.subtitlesEnabled) {
      setPreviewRevealed(nextRevealState(previewRevealed, event, previewSettings));
    }
  }

  // Unlike on Dreaming, a select here does not take the reveal key: a select
  // keeps focus after each change, so standing aside let the key reach its
  // type-to-select, which changed the setting instead of previewing it.
  // preventDefault below keeps the key from reaching the select.
  function isTextEntryTarget(target) {
    return !(target instanceof HTMLSelectElement) && isTypingTarget(target);
  }

  // Bubble-phase listeners: while a new key is being chosen, the capture
  // listener (onCaptureKey) stops the event before it gets here.
  function onPreviewKeyDown(event) {
    if (!previewSettings?.subtitlesEnabled || capturingKey !== null
      || !isKeyPress(event, previewSettings.revealKey) || isTextEntryTarget(event.target)) {
      return;
    }

    event.preventDefault();
    if (!event.repeat) {
      applyRevealEvent("press");
    }
  }

  function onPreviewKeyUp(event) {
    if (event.code === previewSettings?.revealKey) {
      applyRevealEvent("release");
    }
  }

  function renderPreview() {
    const settings = readForm();
    renderDifficultyPreview(settings);
    renderSubtitlePreview(settings);
    renderTheater(settings);
    renderKeyButtons(settings);
  }

  function populateForm(settings) {
    for (const [key, value] of Object.entries(settings)) {
      const control = form.elements.namedItem(key);
      if (control?.type === "checkbox") {
        control.checked = value;
      } else if (control) {
        control.value = String(value);
      }
    }
    renderPreview();
  }

  // Every change saves at once; there is no Save button. Each write carries the
  // whole form, and chrome.storage applies writes in order, so the last change
  // wins even if several are in flight.
  // Every storage write goes through here, so the status line is the one
  // place a failed write is reported. Returns whether the write succeeded.
  async function writeSettings(settings, successMessage) {
    try {
      await chrome.storage.sync.set(settings);
      status.textContent = successMessage;
      return true;
    } catch (error) {
      console.error("Dreaming Tools options couldn't be saved.", error);
      status.textContent = `Options couldn't be saved: ${error.message}`;
      return false;
    }
  }

  // Theater mode's on/off state is remembered per device, outside the
  // synchronized settings. Restoring defaults switches it off too, so the
  // page looks as it does on a fresh install.
  async function switchTheaterOff() {
    try {
      await chrome.storage.local.set({ [THEATER_STATE_KEY]: false });
    } catch (error) {
      console.error("Dreaming Tools couldn't switch theater mode off.", error);
      status.textContent = `Defaults restored, but theater mode couldn't be switched off: ${error.message}`;
    }
  }

  function saveForm() {
    return writeSettings(readForm(), "Saved.");
  }

  // Returns why a key can't be used for this picker, or null if it can.
  function keyRefusal(code, key) {
    const { name, other } = KEY_PICKERS[key];
    if (!isAllowedKeyCode(code)) {
      return `${code} can't be used as the ${name}. Choose a letter, digit, or punctuation key.`;
    }
    if (code === form.elements.namedItem(other).value) {
      return `${formatKeyCode(code)} is already the ${KEY_PICKERS[other].name}. Choose a different ${name}.`;
    }
    return null;
  }

  // A refusal answers the last key press, so once the user does something
  // else it no longer applies, and a key choice in progress ends.
  function resetKeyPickers() {
    document.removeEventListener("keydown", onCaptureKey, true);
    capturingKey = null;
    keyRefusals.revealKey = null;
    keyRefusals.theaterKey = null;
  }

  function onCaptureKey(event) {
    event.preventDefault();
    event.stopPropagation();
    document.removeEventListener("keydown", onCaptureKey, true);
    const key = capturingKey;
    capturingKey = null;
    if (event.code === "Escape") {
      renderPreview();
      return;
    }

    keyRefusals[key] = keyRefusal(event.code, key);
    if (keyRefusals[key] !== null) {
      renderPreview();
      return;
    }

    form.elements.namedItem(key).value = event.code;
    // A refusal of the other picker may name the key this one just gave up.
    keyRefusals[KEY_PICKERS[key].other] = null;
    renderPreview();
    // Setting a hidden input fires no change event, so save here.
    saveForm();
  }

  for (const [key, { button }] of Object.entries(KEY_PICKERS)) {
    button.addEventListener("click", () => {
      capturingKey = key;
      keyRefusals[key] = null;
      // Restores the other button's label if it was waiting for a key.
      renderKeyButtons(readForm());
      button.textContent = CAPTURE_PROMPT;
      document.addEventListener("keydown", onCaptureKey, true);
    });
  }

  // One preview per player. The reveal class is on <html>, so pressing
  // either preview reveals both. A press acts like the reveal key, so in
  // Toggle mode a click toggles and leaving the preview does not hide.
  for (const preview of subtitlePreviews) {
    preview.addEventListener("pointerdown", () => applyRevealEvent("press"));
    for (const type of ["pointerup", "pointerleave"]) {
      preview.addEventListener(type, () => applyRevealEvent("release"));
    }
  }

  document.addEventListener("keydown", onPreviewKeyDown);
  document.addEventListener("keyup", onPreviewKeyUp);
  window.addEventListener("blur", () => applyRevealEvent("blur"));

  form.addEventListener("change", () => {
    status.textContent = "";
    resetKeyPickers();
    renderPreview();
    saveForm();
  });

  // Show the defaults only once they are stored, so the form never displays
  // settings that were not saved.
  resetButton.addEventListener("click", async () => {
    resetKeyPickers();
    renderPreview();
    if (await writeSettings(DEFAULT_SETTINGS, "Defaults restored.")) {
      populateForm(DEFAULT_SETTINGS);
      await switchTheaterOff();
    }
  });

  chrome.storage.sync.get(SETTING_KEYS).then((stored) => {
    populateForm(normalizeSettings(stored));
  });
})();
