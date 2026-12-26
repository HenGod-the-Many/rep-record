import { useSyncExternalStore } from 'react';

/**
 * How the app is coloured (W-20, W-32): light or dark, and which colour.
 * "auto" follows the phone, and lime is the colour unless another is chosen.
 * Both are display preferences kept on this device (localStorage), not in the
 * database, so backups are unchanged and the page can be coloured before React
 * starts (index.html does that; this file does the rest). The colours
 * themselves are in palettes.css.
 */
export type ThemeChoice = 'auto' | 'light' | 'dark';
export type Theme = 'light' | 'dark';
export type Color = 'lime' | 'blue' | 'green' | 'red' | 'black';

export const THEME_KEY = 'rr-theme';
export const COLOR_KEY = 'rr-color';

export const COLORS: { value: Color; label: string }[] = [
  { value: 'lime', label: 'Lime' },
  { value: 'blue', label: 'Blue' },
  { value: 'green', label: 'Green' },
  { value: 'red', label: 'Red' },
  { value: 'black', label: 'Black' },
];

/** The browser's own bars, matching --bg (checked by palette.test.ts). */
export const THEME_COLOR: Record<Color, Record<Theme, string>> = {
  lime: { light: '#FFFFFF', dark: '#11120E' },
  blue: { light: '#FFFFFF', dark: '#0D1017' },
  green: { light: '#F7F9F6', dark: '#0E1411' },
  red: { light: '#FFFFFF', dark: '#140F10' },
  black: { light: '#FFFFFF', dark: '#101112' },
};

export function parseChoice(raw: string | null | undefined): ThemeChoice {
  return raw === 'light' || raw === 'dark' ? raw : 'auto';
}

export function parseColor(raw: string | null | undefined): Color {
  return COLORS.find((c) => c.value === raw)?.value ?? 'lime';
}

/** Which palette to show for a choice, given whether the phone is in dark mode. */
export function resolveTheme(choice: ThemeChoice, systemDark: boolean): Theme {
  if (choice === 'auto') return systemDark ? 'dark' : 'light';
  return choice;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // private mode or blocked storage: fall back to auto and lime
  }
}

/** Keep a choice; the default is kept as nothing at all. */
function keep(key: string, value: string, fallback: string): void {
  const s = storage();
  try {
    if (value === fallback) s?.removeItem(key);
    else s?.setItem(key, value);
  } catch {
    // Storage full or refused: still show the choice for this visit.
  }
}

export function getThemeChoice(): ThemeChoice {
  return parseChoice(storage()?.getItem(THEME_KEY));
}

export function getColor(): Color {
  return parseColor(storage()?.getItem(COLOR_KEY));
}

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

function systemDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Put both choices on <html> (only a choice that isn't the default is written) and colour the browser's own bars. */
export function applyTheme(choice: ThemeChoice = getThemeChoice(), color: Color = getColor()): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (choice === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
  if (color === 'lime') root.removeAttribute('data-color');
  else root.setAttribute('data-color', color);
  const bar = THEME_COLOR[color][resolveTheme(choice, systemDark())];
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bar));
}

export function setThemeChoice(choice: ThemeChoice): void {
  keep(THEME_KEY, choice, 'auto');
  applyTheme(choice);
  listeners.forEach((l) => l());
}

export function setColor(color: Color): void {
  keep(COLOR_KEY, color, 'lime');
  applyTheme(getThemeChoice(), color);
  listeners.forEach((l) => l());
}

/** Follow the phone switching light/dark while the app is open (only matters for "auto"). */
export function watchSystemTheme(): void {
  if (typeof matchMedia !== 'function') return;
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
}

export const useThemeChoice = (): ThemeChoice => useSyncExternalStore(subscribe, getThemeChoice);
export const useColor = (): Color => useSyncExternalStore(subscribe, getColor);
