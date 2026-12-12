import { useSyncExternalStore } from "react";

import { THEME_CHANGE_EVENT } from "@/lib/site";

export type ThemePreference = "light" | "dark" | "auto";

/**
 * Bridge to the inline theme controller defined in `Layout.astro`.
 * That script owns the source of truth (localStorage + the applied `<html>`
 * class) so the theme is resolved before first paint. This hook mirrors its
 * state into React and forwards changes back to it.
 */
interface ThemeController {
  get: () => ThemePreference;
  set: (theme: ThemePreference) => void;
}

declare global {
  interface Window {
    __dfirTheme?: ThemeController;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, onChange);
}

const getTheme = () => window.__dfirTheme?.get() ?? "dark";
const defaultTheme = (): ThemePreference => "dark";
const setTheme = (next: ThemePreference) => window.__dfirTheme?.set(next);

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, defaultTheme);
  return { theme, setTheme };
}
