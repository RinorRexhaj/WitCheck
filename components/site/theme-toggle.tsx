"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useSyncExternalStore } from "react";

import { THEME_STORAGE_KEY, resolveTheme, type ThemeName } from "@/lib/theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function storedTheme(): string | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

function applyTheme(theme: ThemeName): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  const media = window.matchMedia(DARK_QUERY);
  const followSystem = () => {
    if (!storedTheme()) applyTheme(resolveTheme(null, media.matches));
  };
  media.addEventListener("change", followSystem);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", followSystem);
  };
}

const isDark = () => document.documentElement.classList.contains("dark");
const isDarkOnServer = () => false;

/** Switches between light and dark; without a stored choice it follows the system. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, isDarkOnServer);

  // Re-apply after React's development remount clears the class the inline
  // script set (see the Next.js "preventing flash" guide). No-op in production.
  useLayoutEffect(() => {
    applyTheme(
      resolveTheme(storedTheme(), window.matchMedia(DARK_QUERY).matches),
    );
  }, []);

  const next: ThemeName = dark ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => {
        try {
          localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // Storage blocked: the choice lasts for this page only.
        }
        applyTheme(next);
      }}
      aria-label={`Switch to ${next} theme`}
      className="flex size-11 items-center justify-center rounded-[10px] border-[1.5px] border-line text-ink"
    >
      {dark ? <Sun aria-hidden size={18} /> : <Moon aria-hidden size={18} />}
    </button>
  );
}
