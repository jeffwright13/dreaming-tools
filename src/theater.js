(() => {
  // Theater mode: the theater key lets the player grow with the browser
  // window, like YouTube's theater mode. The feature only sets classes on
  // <html>, and theater.css changes the watch page's layout through them; the
  // player itself is never touched.
  //
  // Whether theater mode is on is remembered across visits in
  // chrome.storage.local (per device, not synchronized). A toggle in one tab
  // applies to every open Dreaming tab through the storage change event.
  //
  // Inside a YouTube embed, keys go to the cross-origin frame, not the page,
  // so a small relay there sends the theater key up to the Dreaming page.
  const ROOT_CLASS = "dt-theater";
  const HIDE_SIDEBAR_CLASS = "dt-theater--hide-sidebar";
  const WATCH_PAGE_SELECTOR = ".ds-watch-page";
  const MESSAGE_SOURCE = "dreaming-tools";
  const MESSAGE_TYPE = "theater-toggle";

  const { normalizeSettings, keysClash, THEATER_STATE_KEY } = globalThis.DreamingToolsSettings;
  const { isKeyPress, isTypingTarget } = globalThis.DreamingToolsKeys;

  function consume(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  // The key the feature responds to, or null while it clashes with the
  // reveal key: the reveal key keeps working and the theater key does nothing
  // until the user picks another on the options page.
  function activeKey(settings) {
    return keysClash(settings) ? null : settings.theaterKey;
  }

  function isTheaterKeyPress(event, settings) {
    const key = activeKey(settings);
    return key !== null && isKeyPress(event, key) && !isTypingTarget(event.target);
  }

  function createTheaterFeature({
    root = document.documentElement,
    target = window,
    storage = globalThis.chrome?.storage,
    // The page's YouTube embed windows: a toggle message is accepted only
    // from one of them.
    frameWindows = () => [],
    acceptOrigin = null,
  } = {}) {
    let settings = null;
    let on = false;
    let listening = false;
    // Each start reads the stored state. A read that finishes after a stop,
    // a later start, or a key press is stale and ignored.
    let generation = 0;

    function onWatchPage() {
      return root.ownerDocument.querySelector(WATCH_PAGE_SELECTOR) !== null;
    }

    function render() {
      root.classList.toggle(ROOT_CLASS, on);
      root.classList.toggle(HIDE_SIDEBAR_CLASS, on && settings.theaterHideSidebar);
    }

    function toggle() {
      generation += 1;
      on = !on;
      render();
      storage.local.set({ [THEATER_STATE_KEY]: on }).catch((error) => {
        console.error("Dreaming Tools couldn't save theater mode.", error);
      });
    }

    // Capture phase on window, before the player's handlers, so a handled
    // key never reaches the player. Off a watch page the key is not ours.
    function onKeyDown(event) {
      if (!isTheaterKeyPress(event, settings) || !onWatchPage()) {
        return;
      }

      consume(event);
      if (!event.repeat) {
        toggle();
      }
    }

    // Unlike the reveal relay into the frame, the source is checked: the
    // page already knows its embed windows, so it costs nothing.
    function onMessage(event) {
      const { data } = event;
      if (event.origin !== acceptOrigin || data?.source !== MESSAGE_SOURCE || data.type !== MESSAGE_TYPE
        || event.source === null || !frameWindows().includes(event.source)) {
        return;
      }

      if (activeKey(settings) !== null && onWatchPage()) {
        toggle();
      }
    }

    function onStorageChanged(changes, areaName) {
      if (areaName !== "local" || !(THEATER_STATE_KEY in changes)) {
        return;
      }

      generation += 1;
      on = changes[THEATER_STATE_KEY].newValue === true;
      render();
    }

    function loadState() {
      const loading = ++generation;
      storage.local.get(THEATER_STATE_KEY).then((stored) => {
        if (loading === generation) {
          on = stored[THEATER_STATE_KEY] === true;
          render();
        }
      }, (error) => {
        console.error("Dreaming Tools couldn't read theater mode.", error);
      });
    }

    function start() {
      target.addEventListener("keydown", onKeyDown, true);
      if (acceptOrigin) {
        target.addEventListener("message", onMessage);
      }
      storage.onChanged.addListener(onStorageChanged);
      listening = true;
      loadState();
    }

    // Leaves the stored state alone, so switching the feature back on
    // returns to the learner's last choice.
    function stop() {
      if (!listening) {
        return;
      }
      target.removeEventListener("keydown", onKeyDown, true);
      target.removeEventListener("message", onMessage);
      storage.onChanged.removeListener(onStorageChanged);
      listening = false;
      generation += 1;
      on = false;
      root.classList.remove(ROOT_CLASS, HIDE_SIDEBAR_CLASS);
    }

    function update(nextSettings) {
      settings = normalizeSettings(nextSettings);
      // A clash disables the key, and a state remembered from before the
      // clash must not stay on with no key to switch it off.
      if (!settings.theaterEnabled || activeKey(settings) === null) {
        stop();
        return;
      }

      if (!listening) {
        start();
      }
      render();
    }

    return { name: "theater", update };
  }

  // In a YouTube embed inside Dreaming. Independent of the subtitles feature,
  // which removes its own key listener while subtitles are off.
  function createTheaterRelay({
    target = window,
    parent = window.parent,
    parentOrigin,
  } = {}) {
    let settings = null;
    let listening = false;

    function onKeyDown(event) {
      if (!isTheaterKeyPress(event, settings)) {
        return;
      }

      consume(event);
      if (!event.repeat) {
        parent.postMessage({ source: MESSAGE_SOURCE, type: MESSAGE_TYPE }, parentOrigin);
      }
    }

    function update(nextSettings) {
      settings = normalizeSettings(nextSettings);
      const active = settings.theaterEnabled && activeKey(settings) !== null;
      if (active && !listening) {
        target.addEventListener("keydown", onKeyDown, true);
      } else if (!active && listening) {
        target.removeEventListener("keydown", onKeyDown, true);
      }
      listening = active;
    }

    return { name: "theater-relay", update };
  }

  globalThis.DreamingTheaterFeature = { createTheaterFeature, createTheaterRelay };
})();
