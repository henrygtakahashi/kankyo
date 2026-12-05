/**
 * The theme choice, stored per device in the browser and never sent to the server (ticket 08).
 * public/theme.js applies it before first paint; keep the key and values in step with it.
 * "system" is stored as no entry at all, and shown as no data-theme attribute: the stylesheet
 * then follows prefers-color-scheme live.
 */
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_KEY = "kankyo.theme";

export function parseTheme(value: string | null): ThemeChoice {
  return value === "light" || value === "dark" ? value : "system";
}

export function readTheme(): ThemeChoice {
  try {
    return parseTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

export function applyTheme(choice: ThemeChoice) {
  if (choice === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", choice);
}

export function storeTheme(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage unavailable: the choice still applies to this page.
  }
}
