import { THEME_STORAGE_KEY, UI_THEMES, type UiThemeId } from "@janmitra/shared";

const VALID_THEME_IDS = new Set<string>(UI_THEMES.map((t) => t.id));

export const DEFAULT_THEME_ID: UiThemeId = "peacock";

export function normalizeThemeId(raw: unknown): UiThemeId {
  if (typeof raw === "string" && VALID_THEME_IDS.has(raw)) {
    return raw as UiThemeId;
  }
  return DEFAULT_THEME_ID;
}

/** Non-sensitive UI preference ONLY — never stores auth tokens or PII. */
export function readStoredTheme(): UiThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME_ID;
  try {
    return normalizeThemeId(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_ID;
  }
}

export function applyTheme(themeId: UiThemeId): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", themeId);
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeId);
    } catch {
      // Ignore storage quota/privacy-mode errors gracefully
    }
  }
}

/** Inline script injected into <head> so chosen theme applies before first paint (zero flash). */
export const THEME_PREPAINT_SCRIPT = `
(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var v=localStorage.getItem(k);var ok=["peacock","maroon","black","navy"];var t=ok.indexOf(v)!==-1?v:"peacock";document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","peacock");}})();
`;
