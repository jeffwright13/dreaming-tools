(() => {
  // Pure keyboard helpers shared by every feature that has a key (the
  // subtitle reveal key and the theater key) and by the options page. Kept
  // free of page state so they can be unit-tested.

  const KEY_LABELS = {
    Backquote: "`",
    Backslash: "\\",
    BracketLeft: "[",
    BracketRight: "]",
    Comma: ",",
    Equal: "=",
    Minus: "-",
    Period: ".",
    Quote: "'",
    Semicolon: ";",
    Slash: "/",
  };
  const TYPING_INPUT_TYPES = new Set([
    "email", "number", "password", "search", "tel", "text", "url",
  ]);

  // Matches a physical key code (KeyboardEvent.code). Shift is allowed;
  // Ctrl, Alt, and Cmd combinations are browser shortcuts.
  function isKeyPress(event, code) {
    return event.code === code && !event.ctrlKey && !event.altKey && !event.metaKey;
  }

  function isTypingTarget(target) {
    if (!(target instanceof Element)) {
      return false;
    }

    if (target.isContentEditable || target.closest("[contenteditable='true'], [contenteditable='']")) {
      return true;
    }

    if (target instanceof HTMLInputElement) {
      return TYPING_INPUT_TYPES.has(target.type);
    }

    return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
  }

  function formatKeyCode(code) {
    return KEY_LABELS[code] ?? code.replace(/^(Key|Digit)/, "");
  }

  globalThis.DreamingToolsKeys = {
    formatKeyCode,
    isKeyPress,
    isTypingTarget,
  };
})();
