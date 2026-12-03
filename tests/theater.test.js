// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../src/settings.js";
import "../src/keys.js";
import "../src/theater.js";

const { DEFAULT_SETTINGS, THEATER_STATE_KEY } = globalThis.DreamingToolsSettings;
const { createTheaterFeature, createTheaterRelay } = globalThis.DreamingTheaterFeature;

const DREAMING_ORIGIN = "https://app.dreaming.com";
const YOUTUBE_ORIGIN = "https://www.youtube.com";
const ENABLED = { ...DEFAULT_SETTINGS, theaterEnabled: true };
const TOGGLE_MESSAGE = { source: "dreaming-tools", type: "theater-toggle" };
const WATCH_PAGE = '<div class="ds-watch-page"><div class="ds-video-section"></div></div>';

const root = () => document.documentElement;
const theaterOn = () => root().classList.contains("dt-theater");
const sidebarHidden = () => root().classList.contains("dt-theater--hide-sidebar");

function pressKey(code, init = {}, target = document.body) {
  const event = new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

// chrome.storage, local area only: the on/off state lives there, per device.
function stubStorage(stored = {}) {
  const listeners = [];
  const local = { ...stored };
  return {
    local: {
      get: vi.fn(async (key) => (key in local ? { [key]: local[key] } : {})),
      set: vi.fn(async (values) => { Object.assign(local, values); }),
    },
    onChanged: {
      addListener: vi.fn((listener) => listeners.push(listener)),
      removeListener: vi.fn((listener) => listeners.splice(listeners.indexOf(listener), 1)),
    },
    listeners,
    // Another tab toggled theater mode.
    changeFromElsewhere(newValue, areaName = "local") {
      for (const listener of [...listeners]) {
        listener({ [THEATER_STATE_KEY]: { newValue } }, areaName);
      }
    },
  };
}

// Waits for the stored state to be read at start.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

let features = [];
function pageFeature(options = {}) {
  const feature = createTheaterFeature({ storage: options.storage ?? stubStorage(), ...options });
  features.push(feature);
  return feature;
}

beforeEach(() => {
  root().className = "";
  document.body.innerHTML = WATCH_PAGE;
});

afterEach(() => {
  for (const feature of features) {
    feature.update({ ...DEFAULT_SETTINGS, theaterEnabled: false });
  }
  features = [];
  vi.restoreAllMocks();
});

describe("theater mode on a Dreaming page", () => {
  it("does nothing while the feature is off", async () => {
    const storage = stubStorage({ [THEATER_STATE_KEY]: true });
    pageFeature({ storage }).update(DEFAULT_SETTINGS);
    await settle();

    expect(pressKey("KeyT").defaultPrevented).toBe(false);
    expect(theaterOn()).toBe(false);
    expect(storage.local.get).not.toHaveBeenCalled();
    expect(storage.listeners).toHaveLength(0);
  });

  it("toggles on each press of the theater key on a watch page, and consumes it", async () => {
    const storage = stubStorage();
    pageFeature({ storage }).update(ENABLED);
    await settle();

    expect(theaterOn()).toBe(false);
    expect(pressKey("KeyT").defaultPrevented).toBe(true);
    expect(theaterOn()).toBe(true);
    expect(storage.local.set).toHaveBeenLastCalledWith({ [THEATER_STATE_KEY]: true });

    pressKey("KeyT");
    expect(theaterOn()).toBe(false);
    expect(storage.local.set).toHaveBeenLastCalledWith({ [THEATER_STATE_KEY]: false });
  });

  it("keeps the key from the player by stopping it in the capture phase", async () => {
    pageFeature().update(ENABLED);
    await settle();
    const playerHandler = vi.fn();
    document.body.addEventListener("keydown", playerHandler);

    pressKey("KeyT");

    expect(playerHandler).not.toHaveBeenCalled();
  });

  it("ignores the key, without consuming it, on pages that are not watch pages", async () => {
    document.body.innerHTML = '<div class="ds-browse-page"></div>';
    pageFeature().update(ENABLED);
    await settle();

    expect(pressKey("KeyT").defaultPrevented).toBe(false);
    expect(theaterOn()).toBe(false);
  });

  it("hides the sidebar along with theater mode only when that option is on", async () => {
    const feature = pageFeature();
    feature.update(ENABLED);
    await settle();
    pressKey("KeyT");
    expect(sidebarHidden()).toBe(false);

    feature.update({ ...ENABLED, theaterHideSidebar: true });
    expect(sidebarHidden()).toBe(true);

    pressKey("KeyT");
    expect(theaterOn()).toBe(false);
    expect(sidebarHidden()).toBe(false);
  });

  it.each([
    ["Ctrl", { ctrlKey: true }],
    ["Alt", { altKey: true }],
    ["Cmd", { metaKey: true }],
  ])("ignores the key with %s held", async (_, modifier) => {
    pageFeature().update(ENABLED);
    await settle();

    expect(pressKey("KeyT", modifier).defaultPrevented).toBe(false);
    expect(theaterOn()).toBe(false);
  });

  it("consumes but ignores held-key repeats", async () => {
    pageFeature().update(ENABLED);
    await settle();

    pressKey("KeyT");
    expect(pressKey("KeyT", { repeat: true }).defaultPrevented).toBe(true);
    expect(theaterOn()).toBe(true);
  });

  it("ignores the key while typing in a text field", async () => {
    document.body.innerHTML = `${WATCH_PAGE}<input id="search">`;
    pageFeature().update(ENABLED);
    await settle();

    expect(pressKey("KeyT", {}, document.querySelector("#search")).defaultPrevented).toBe(false);
    expect(theaterOn()).toBe(false);
  });

  it("uses a changed theater key", async () => {
    const feature = pageFeature();
    feature.update(ENABLED);
    await settle();
    feature.update({ ...ENABLED, theaterKey: "KeyY" });

    expect(pressKey("KeyT").defaultPrevented).toBe(false);
    pressKey("KeyY");
    expect(theaterOn()).toBe(true);
  });

  // A reveal key of T from before theater mode: the reveal key keeps working
  // and the theater key does nothing until the user picks another.
  it("leaves the key to the reveal key while the two clash", async () => {
    const storage = stubStorage({ [THEATER_STATE_KEY]: true });
    pageFeature({ storage }).update({ ...ENABLED, revealKey: "KeyT" });
    await settle();

    expect(theaterOn()).toBe(false);
    expect(pressKey("KeyT").defaultPrevented).toBe(false);
    expect(theaterOn()).toBe(false);
  });

  describe("remembered state", () => {
    it("restores theater mode at start when it was left on", async () => {
      pageFeature({ storage: stubStorage({ [THEATER_STATE_KEY]: true }) }).update(ENABLED);
      await settle();

      expect(theaterOn()).toBe(true);
    });

    it("applies a toggle made in another tab", async () => {
      const storage = stubStorage();
      pageFeature({ storage }).update(ENABLED);
      await settle();

      storage.changeFromElsewhere(true);
      expect(theaterOn()).toBe(true);
      storage.changeFromElsewhere(false);
      expect(theaterOn()).toBe(false);
    });

    it("ignores changes to synchronized settings and other keys", async () => {
      const storage = stubStorage();
      pageFeature({ storage }).update(ENABLED);
      await settle();

      storage.changeFromElsewhere(true, "sync");
      for (const listener of storage.listeners) {
        listener({ revealKey: { newValue: "KeyJ" } }, "local");
      }
      expect(theaterOn()).toBe(false);
    });

    it("treats a removed state as off", async () => {
      const storage = stubStorage({ [THEATER_STATE_KEY]: true });
      pageFeature({ storage }).update(ENABLED);
      await settle();

      storage.changeFromElsewhere(undefined);
      expect(theaterOn()).toBe(false);
    });

    it("keeps a press made before the stored state arrives", async () => {
      const storage = stubStorage({ [THEATER_STATE_KEY]: true });
      pageFeature({ storage }).update(ENABLED);

      pressKey("KeyT");
      await settle();

      expect(theaterOn()).toBe(true);
      expect(storage.local.set).toHaveBeenLastCalledWith({ [THEATER_STATE_KEY]: true });
    });

    it("still toggles, and logs, when the state cannot be saved", async () => {
      const storage = stubStorage();
      storage.local.set.mockRejectedValue(new Error("quota"));
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      pageFeature({ storage }).update(ENABLED);
      await settle();

      pressKey("KeyT");
      await settle();

      expect(theaterOn()).toBe(true);
      expect(log).toHaveBeenCalledWith("Dreaming Tools couldn't save theater mode.", expect.any(Error));
    });

    it("starts off, and logs, when the state cannot be read", async () => {
      const storage = stubStorage();
      storage.local.get.mockRejectedValue(new Error("unavailable"));
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      pageFeature({ storage }).update(ENABLED);
      await settle();

      expect(theaterOn()).toBe(false);
      expect(log).toHaveBeenCalledWith("Dreaming Tools couldn't read theater mode.", expect.any(Error));
      pressKey("KeyT");
      expect(theaterOn()).toBe(true);
    });
  });

  describe("switching the feature off", () => {
    it("restores the page and stops listening, leaving the stored state alone", async () => {
      const storage = stubStorage();
      const feature = pageFeature({ storage });
      feature.update({ ...ENABLED, theaterHideSidebar: true });
      await settle();
      pressKey("KeyT");
      storage.local.set.mockClear();

      feature.update({ ...ENABLED, theaterEnabled: false });

      expect(theaterOn()).toBe(false);
      expect(sidebarHidden()).toBe(false);
      expect(storage.listeners).toHaveLength(0);
      expect(pressKey("KeyT").defaultPrevented).toBe(false);
      expect(storage.local.set).not.toHaveBeenCalled();
    });

    it("returns to the last choice when switched back on", async () => {
      const storage = stubStorage();
      const feature = pageFeature({ storage });
      feature.update(ENABLED);
      await settle();
      pressKey("KeyT");

      feature.update({ ...ENABLED, theaterEnabled: false });
      feature.update(ENABLED);
      await settle();

      expect(theaterOn()).toBe(true);
    });

    // Also the replaced-copy path: content.js switches every feature off.
    it("does not apply a stored state that arrives after it was switched off", async () => {
      const feature = pageFeature({ storage: stubStorage({ [THEATER_STATE_KEY]: true }) });
      feature.update(ENABLED);
      feature.update({ ...ENABLED, theaterEnabled: false });
      await settle();

      expect(theaterOn()).toBe(false);
    });
  });

  describe("toggle messages from the YouTube embed", () => {
    function embed() {
      const frame = document.createElement("iframe");
      document.querySelector(".ds-video-section").append(frame);
      return frame.contentWindow;
    }

    function message(data, { origin = YOUTUBE_ORIGIN, source } = {}) {
      window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
    }

    async function startWithEmbed(settings = ENABLED) {
      const frameWindow = embed();
      pageFeature({ frameWindows: () => [frameWindow], acceptOrigin: YOUTUBE_ORIGIN }).update(settings);
      await settle();
      return frameWindow;
    }

    it("toggles on a message from the page's own YouTube embed", async () => {
      const frameWindow = await startWithEmbed();

      message(TOGGLE_MESSAGE, { source: frameWindow });
      expect(theaterOn()).toBe(true);
    });

    it.each([
      ["another origin", { origin: "https://example.com" }],
      ["a window that is not one of the embeds", { source: window }],
      ["no source", { source: null }],
    ])("ignores a message from %s", async (_, overrides) => {
      const frameWindow = await startWithEmbed();

      message(TOGGLE_MESSAGE, { source: frameWindow, ...overrides });
      expect(theaterOn()).toBe(false);
    });

    it.each([
      ["a different source", { ...TOGGLE_MESSAGE, source: "other" }],
      ["a different type", { ...TOGGLE_MESSAGE, type: "subtitles-reveal" }],
      ["a string", "theater-toggle"],
      ["nothing", null],
    ])("ignores a message with %s", async (_, data) => {
      const frameWindow = await startWithEmbed();

      message(data, { source: frameWindow });
      expect(theaterOn()).toBe(false);
    });

    it("ignores messages while the keys clash or off a watch page", async () => {
      const frameWindow = await startWithEmbed({ ...ENABLED, revealKey: "KeyT" });
      message(TOGGLE_MESSAGE, { source: frameWindow });
      expect(theaterOn()).toBe(false);

      features.at(-1).update(ENABLED);
      document.querySelector(".ds-watch-page").className = "ds-browse-page";
      message(TOGGLE_MESSAGE, { source: frameWindow });
      expect(theaterOn()).toBe(false);
    });

    it("accepts no messages without an accepted origin", async () => {
      const frameWindow = embed();
      pageFeature({ frameWindows: () => [frameWindow] }).update(ENABLED);
      await settle();

      message(TOGGLE_MESSAGE, { source: frameWindow });
      expect(theaterOn()).toBe(false);
    });
  });
});

describe("theater key relay in the YouTube embed", () => {
  function relay(parent = { postMessage: vi.fn() }) {
    const created = createTheaterRelay({ parent, parentOrigin: DREAMING_ORIGIN });
    features.push(created);
    return { relay: created, parent };
  }

  it("sends the key up to the Dreaming page with its exact origin, and consumes it", () => {
    const { relay: theaterRelay, parent } = relay();
    theaterRelay.update(ENABLED);

    expect(pressKey("KeyT").defaultPrevented).toBe(true);
    expect(parent.postMessage).toHaveBeenCalledExactlyOnceWith(TOGGLE_MESSAGE, DREAMING_ORIGIN);
  });

  // The subtitles feature drops its key listener when subtitles are off; the
  // relay is separate so the theater key still works then.
  it("works whatever the subtitle settings", () => {
    const { relay: theaterRelay, parent } = relay();
    theaterRelay.update({ ...ENABLED, subtitlesEnabled: false });

    pressKey("KeyT");
    expect(parent.postMessage).toHaveBeenCalledOnce();
  });

  it("does nothing while the feature is off", () => {
    const { relay: theaterRelay, parent } = relay();
    theaterRelay.update(DEFAULT_SETTINGS);

    expect(pressKey("KeyT").defaultPrevented).toBe(false);
    expect(parent.postMessage).not.toHaveBeenCalled();
  });

  it("ignores repeats, modifiers, typing, other keys, and a key clash", () => {
    document.body.innerHTML = "<input id='search'>";
    const { relay: theaterRelay, parent } = relay();
    theaterRelay.update(ENABLED);

    pressKey("KeyT");
    pressKey("KeyT", { repeat: true });
    pressKey("KeyT", { metaKey: true });
    pressKey("KeyT", {}, document.querySelector("#search"));
    pressKey("KeyS");
    expect(parent.postMessage).toHaveBeenCalledOnce();

    theaterRelay.update({ ...ENABLED, revealKey: "KeyT" });
    expect(pressKey("KeyT").defaultPrevented).toBe(false);
    expect(parent.postMessage).toHaveBeenCalledOnce();
  });

  it("stops listening when switched off", () => {
    const { relay: theaterRelay, parent } = relay();
    theaterRelay.update(ENABLED);
    theaterRelay.update(DEFAULT_SETTINGS);

    pressKey("KeyT");
    expect(parent.postMessage).not.toHaveBeenCalled();
  });
});
