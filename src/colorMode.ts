import type { ColorMode } from "./renderer";

const STORAGE_KEY = "asteroid-visualization:color-mode";

/** Velocity coloring is the default; family colors are the alternative. */
export const DEFAULT_COLOR_MODE: ColorMode = "velocity";

export function loadColorMode(): ColorMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "family" || saved === "velocity" ? saved : DEFAULT_COLOR_MODE;
  } catch {
    return DEFAULT_COLOR_MODE;
  }
}

export function saveColorMode(mode: ColorMode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Storage can be unavailable (private windows); the choice then lasts for the visit.
  }
}
