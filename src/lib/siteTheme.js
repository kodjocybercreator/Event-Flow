import { useMemo, useSyncExternalStore } from "react";
import { DEFAULT_THEME, PALETTES, normalizeTheme, resolveTheme } from "./occasions";

/*
 * The festival theme the admin has set for everyone. The server holds it;
 * this browser keeps a copy so the right colours show before it answers.
 */
const KEY = "eventflowSiteTheme";
const EVENT = "eventflow-theme-updated";

const readRaw = () => {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
};

function parse(raw) {
  try {
    return normalizeTheme(JSON.parse(raw));
  } catch {
    return DEFAULT_THEME;
  }
}

/* Recolours the site by replacing the design tokens in index.css. */
export function applyTheme(active) {
  const palette = active && PALETTES[active.occasion.palette];
  const tokens = {
    "--color-gold": palette?.accent,
    "--color-gold-dim": palette?.accentDim,
    "--color-gold-200": palette && `color-mix(in srgb, ${palette.accent} 45%, white)`,
    "--color-gold-300": palette && `color-mix(in srgb, ${palette.accent} 80%, white)`,
    "--color-gold-glow": palette && `color-mix(in srgb, ${palette.accent} 15%, transparent)`,
    "--color-ink": palette?.ink,
    "--color-cream": palette?.ink,
    "--color-paper": palette?.paper,
    "--color-surface": palette?.paper,
  };
  const { style } = document.documentElement;
  document.documentElement.toggleAttribute("data-deep-accent", Boolean(palette?.deep));
  Object.entries(tokens).forEach(([name, value]) => (value ? style.setProperty(name, value) : style.removeProperty(name)));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", palette?.ink || "#142b4a");
}

export const applySavedTheme = () => applyTheme(resolveTheme(parse(readRaw())));

export function rememberTheme(theme) {
  try {
    localStorage.setItem(KEY, JSON.stringify(normalizeTheme(theme)));
  } catch (error) {
    console.error("Unable to keep the site theme:", error);
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(refresh) {
  window.addEventListener(EVENT, refresh);
  window.addEventListener("storage", refresh);
  return () => {
    window.removeEventListener(EVENT, refresh);
    window.removeEventListener("storage", refresh);
  };
}

export function useSiteTheme() {
  const raw = useSyncExternalStore(subscribe, readRaw);
  return useMemo(() => {
    const theme = parse(raw);
    return { theme, active: resolveTheme(theme) };
  }, [raw]);
}
