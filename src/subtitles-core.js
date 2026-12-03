(() => {
  // Pure reveal logic for the subtitles feature, kept free of page state so
  // it can be unit-tested and shared with the options page. Keyboard helpers
  // shared with other features live in keys.js.

  // Events are "press", "release", "timeout" (toggle auto-hide), and "blur"
  // (window lost focus, so a release may never arrive). Returns whether the
  // subtitles should now be readable.
  function nextRevealState(revealed, event, { revealMode }) {
    switch (event) {
      case "press":
        return revealMode === "hold" ? true : !revealed;
      case "release":
        return revealMode === "hold" ? false : revealed;
      default:
        return false;
    }
  }

  globalThis.DreamingSubtitlesCore = {
    nextRevealState,
  };
})();
