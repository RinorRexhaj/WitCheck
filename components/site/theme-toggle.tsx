"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useSyncExternalStore } from "react";

import { THEME_STORAGE_KEY, resolveTheme, type ThemeName } from "@/lib/theme";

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
  return () => observer.disconnect();
}

const isDark = () => document.documentElement.classList.contains("dark");
/** The server renders <html class="dark"> (lib/theme.ts). */
const isDarkOnServer = () => true;

/** Switches between light and dark and remembers the choice; dark by default. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, isDarkOnServer);

  // Re-apply after React's development remount clears the class the inline
  // script set (see the Next.js "preventing flash" guide). No-op in production.
  useLayoutEffect(() => {
    applyTheme(resolveTheme(storedTheme()));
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
      className="flex size-11 shrink-0 keycap items-center justify-center rounded-card bg-surface text-ink hover:bg-chip"
    >
      {dark ? <Sun aria-hidden size={20} /> : <Moon aria-hidden size={20} />}
    </button>
  );
}
