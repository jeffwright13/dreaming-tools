import { describe, expect, it } from "vitest";
import "../src/settings.js";

const {
  DEFAULT_SETTINGS, SETTING_KEYS, THEATER_STATE_KEY, isAllowedKeyCode, keysClash, normalizeSettings,
} = globalThis.DreamingToolsSettings;

describe("settings", () => {
  it("supplies conservative defaults for a fresh installation", () => {
    expect(normalizeSettings({})).toEqual({
      difficultyEnabled: false,
      behavior: "fill-missing",
      style: "dreaming",
      size: "small",
      position: "upper-right",
      subtitlesEnabled: false,
      subtitleStyle: "blur",
      revealMode: "hold",
      revealKey: "KeyS",
      revealAutoHide: 5,
      theaterEnabled: false,
      theaterKey: "KeyT",
      theaterHideSidebar: false,
    });
  });

  it("treats missing stored settings as a fresh installation", () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  });

  it("replaces invalid and unsupported values with defaults", () => {
    expect(normalizeSettings({
      difficultyEnabled: "yes",
      behavior: "invalid",
      style: "invalid",
      size: "large",
      position: "lower-right",
      subtitlesEnabled: "on",
      subtitleStyle: "invisible",
      revealMode: "press",
      revealKey: "Space",
      revealAutoHide: 7,
      theaterEnabled: "on",
      theaterKey: "Space",
      theaterHideSidebar: 1,
    })).toEqual({
      difficultyEnabled: false,
      behavior: "fill-missing",
      style: "dreaming",
      size: "large",
      position: "upper-right",
      subtitlesEnabled: false,
      subtitleStyle: "blur",
      revealMode: "hold",
      revealKey: "KeyS",
      revealAutoHide: 5,
      theaterEnabled: false,
      theaterKey: "KeyT",
      theaterHideSidebar: false,
    });
  });

  it("preserves valid enhanced settings already stored by a user", () => {
    expect(normalizeSettings({
      difficultyEnabled: false,
      behavior: "enhanced-everywhere",
      style: "enhanced",
      size: "medium",
      position: "upper-left",
      subtitlesEnabled: true,
      subtitleStyle: "small-faint",
      revealMode: "toggle",
      revealKey: "KeyJ",
      revealAutoHide: 0,
      theaterEnabled: true,
      theaterKey: "KeyY",
      theaterHideSidebar: true,
    })).toEqual({
      difficultyEnabled: false,
      behavior: "enhanced-everywhere",
      style: "enhanced",
      size: "medium",
      position: "upper-left",
      subtitlesEnabled: true,
      subtitleStyle: "small-faint",
      revealMode: "toggle",
      revealKey: "KeyJ",
      revealAutoHide: 0,
      theaterEnabled: true,
      theaterKey: "KeyY",
      theaterHideSidebar: true,
    });
  });

  it("lists every stored key so reads return only what the user saved", () => {
    expect(SETTING_KEYS).toEqual(Object.keys(DEFAULT_SETTINGS));
  });
});

describe("reveal key validation", () => {
  it.each(["KeyS", "KeyA", "Digit7", "Backquote", "Slash", "BracketRight"])("accepts %s", (revealKey) => {
    expect(normalizeSettings({ revealKey }).revealKey).toBe(revealKey);
  });

  it.each(["Space", "ArrowLeft", "Enter", "Escape", "Tab", "F1", "ShiftLeft", "Keys", 5, null])(
    "rejects %s, which the player or browser needs",
    (revealKey) => {
      expect(normalizeSettings({ revealKey }).revealKey).toBe("KeyS");
    },
  );
});

describe("legacy Original Dreaming behavior", () => {
  it("migrates to a disabled difficulty feature", () => {
    expect(normalizeSettings({ behavior: "original", size: "large" })).toEqual({
      ...DEFAULT_SETTINGS,
      difficultyEnabled: false,
      size: "large",
    });
  });

  it("yields to an explicitly stored enable switch", () => {
    expect(normalizeSettings({ behavior: "original", difficultyEnabled: true })).toEqual({
      ...DEFAULT_SETTINGS,
      difficultyEnabled: true,
    });
  });
});

// The on/off state is per device (chrome.storage.local), not a synchronized
// setting, so it is not among the settings keys.
describe("theater mode state", () => {
  it("is stored under its own key, outside the synchronized settings", () => {
    expect(THEATER_STATE_KEY).toBe("theaterOn");
    expect(SETTING_KEYS).not.toContain(THEATER_STATE_KEY);
  });
});

describe("theater and reveal keys", () => {
  it("accepts the same keys for both: letters, digits, and punctuation only", () => {
    for (const code of ["KeyT", "KeyS", "Digit7", "Comma", "Slash"]) {
      expect(isAllowedKeyCode(code)).toBe(true);
    }
    for (const code of ["Space", "ArrowLeft", "Enter", "Escape", "Tab", "F1", "ShiftLeft", "", null, 84]) {
      expect(isAllowedKeyCode(code)).toBe(false);
    }
  });

  it("does not clash with the default keys", () => {
    expect(keysClash(normalizeSettings({}))).toBe(false);
  });

  // T was a valid reveal key before theater mode existed, so an upgrade can
  // meet a clash the user never chose. Neither key is changed behind their
  // back; the clash is reported so the feature and the options page act on it.
  it("keeps a stored reveal key of T and reports the clash with the default theater key", () => {
    const settings = normalizeSettings({ revealKey: "KeyT" });

    expect(settings.revealKey).toBe("KeyT");
    expect(settings.theaterKey).toBe("KeyT");
    expect(keysClash(settings)).toBe(true);
  });

  it("keeps an explicitly stored clash as stored", () => {
    const settings = normalizeSettings({ revealKey: "KeyJ", theaterKey: "KeyJ" });

    expect(settings).toMatchObject({ revealKey: "KeyJ", theaterKey: "KeyJ" });
    expect(keysClash(settings)).toBe(true);
  });

  it("reports no clash once the keys differ", () => {
    expect(keysClash(normalizeSettings({ revealKey: "KeyT", theaterKey: "KeyY" }))).toBe(false);
  });
});
