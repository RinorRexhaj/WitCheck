/**
 * Light/dark theme. The stored preference wins; otherwise the system
 * preference (`prefers-color-scheme`) decides. The class `dark` on <html>
 * switches the DESIGN.md tokens in app/globals.css.
 */
export const THEME_STORAGE_KEY = "wc-theme";

export type ThemeName = "light" | "dark";

export function isThemeName(value: unknown): value is ThemeName {
  return value === "light" || value === "dark";
}

export function resolveTheme(
  stored: string | null,
  systemPrefersDark: boolean,
): ThemeName {
  if (isThemeName(stored)) return stored;
  return systemPrefersDark ? "dark" : "light";
}

/**
 * Runs in <head> before first paint so the page never flashes the wrong
 * theme. Mirrors `resolveTheme`.
 */
export const THEME_SCRIPT = `(function(){try{var s=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});var d=s==="dark"||(s!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
