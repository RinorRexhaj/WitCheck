/**
 * Light/dark theme. WitCheck is dark unless the player picks light with the
 * toggle; the choice is remembered in this browser. The server renders
 * <html class="dark">, and that class switches the DESIGN.md tokens in
 * app/globals.css.
 */
export const THEME_STORAGE_KEY = "wc-theme";

export type ThemeName = "light" | "dark";

export function resolveTheme(stored: string | null): ThemeName {
  return stored === "light" ? "light" : "dark";
}

/**
 * Runs in <head> before first paint so a player who picked light never sees
 * a dark flash. Mirrors `resolveTheme`; without JavaScript or storage the
 * page stays dark.
 */
export const THEME_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})==="light")document.documentElement.classList.remove("dark")}catch(e){}})()`;
