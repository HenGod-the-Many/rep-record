/** The pages of Progress (W-34), and the one last open. */
export type ProgressPage = 'all' | 'strength' | 'cardio' | 'body' | 'recovery';

export const PAGES: { value: ProgressPage; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'strength', label: 'Strength' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'body', label: 'Body' },
  { value: 'recovery', label: 'Recovery' },
];

/** One screen for all of them, so going from page to page doesn't load it again. */
export const pagePath = (p: ProgressPage) => (p === 'all' ? '/body' : `/body?p=${p}`);

const KEY = 'rr-progress';

export function rememberPage(p: ProgressPage) {
  try {
    localStorage.setItem(KEY, p);
  } catch {
    // Not kept: the tab opens on All.
  }
}

/** Where the Progress tab, and Back from a measurement, go: the page last open. */
export function lastProgressPath(): string {
  try {
    const v = localStorage.getItem(KEY);
    return pagePath(PAGES.find((p) => p.value === v)?.value ?? 'all');
  } catch {
    return pagePath('all');
  }
}
