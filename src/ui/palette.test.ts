import palettes from '../palettes.css?raw';
import { describe, expect, it } from 'vitest';
import { COLORS, THEME_COLOR, type Color, type Theme } from '../theme';

/**
 * The colours, measured (decision 0010, R-16.2). Every pair the app puts together
 * has to stay readable in every colour, light and dark (WCAG 2.1 AA): 4.5 to 1 for
 * text, 3 to 1 for an edge or a shape that means something.
 */
const sheets = import.meta.glob(['../**/*.css', '!../palettes.css'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const code = import.meta.glob(['../**/*.tsx', '../**/*.ts', '!../**/*.test.ts', '!../theme.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const noNotes = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

function tokens(color: Color, mode: Theme): Record<string, string> {
  const css = noNotes(palettes);
  const from = css.indexOf(`[data-color='${color}']`);
  expect(from, `no colours for ${color}`).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf('{', from) + 1, css.indexOf('}', from));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--([\w-]+):\s*light-dark\((#[0-9A-F]{6}), (#[0-9A-F]{6})\)/g)) out[m[1]] = mode === 'light' ? m[2] : m[3];
  return out;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** What is written, on what. */
const TEXT: [string, string][] = [
  ['ink', 'bg'], ['ink', 'sheet'], ['ink', 'soft'], ['sub', 'bg'], ['sub', 'sheet'], ['sub', 'soft'], ['bg', 'ink'],
  ['on-hub', 'hub'], ['on-go', 'go'], ['on-done', 'done'], ['arc', 'plate'],
  ['note', 'tint'], ['note', 'bg'],
  ['card-ink', 'card'], ['card-sub', 'card'],
  ['danger', 'bg'], ['danger', 'sheet'], ['good', 'bg'],
];
/** What is drawn, on what. */
const SHAPE: [string, string][] = [
  ['field', 'bg'], ['field', 'sheet'], ['ring', 'bg'], ['bar', 'bg'], ['mark', 'bg'], ['iron', 'bg'], ['arc', 'card'],
];

describe('the colours (R-16.2, decision 0010)', () => {
  const lime = Object.keys(tokens('lime', 'light')).sort();

  it('measures contrast the way WCAG does', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
  });

  for (const { value: color } of COLORS) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${color}, ${mode}: everything can be read`, () => {
        const t = tokens(color, mode);
        expect(Object.keys(t).sort(), 'the same names in every colour').toEqual(lime);
        const poor: string[] = [];
        for (const [pairs, least] of [[TEXT, 4.5], [SHAPE, 3]] as const) {
          for (const [a, b] of pairs) {
            expect(t[a] && t[b], `${a} or ${b} is missing`).toBeTruthy();
            const c = contrast(t[a], t[b]);
            if (c < least) poor.push(`${a} on ${b}: ${c.toFixed(2)}, needs ${least}`);
          }
        }
        expect(poor).toEqual([]);
      });

      it(`${color}, ${mode}: the phone's own bar matches the page`, () => {
        expect(THEME_COLOR[color][mode]).toBe(tokens(color, mode).bg);
      });
    }
  }

  it('colours are written in palettes.css and nowhere else', () => {
    expect(Object.keys(sheets).length).toBeGreaterThan(4);
    const raw = [...Object.entries(sheets), ...Object.entries(code)].flatMap(([file, text]) =>
      (noNotes(text).match(/#(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b(?![\w-])/g) ?? []).map((hex) => `${file}: ${hex}`),
    );
    expect(raw).toEqual([]);
  });

  it('every colour name used exists', () => {
    const known = new Set([...lime, ...[...noNotes(palettes).matchAll(/--([\w-]+):/g)].map((m) => m[1])]);
    const all = Object.values(sheets).map(noNotes).join('\n');
    const own = new Set([...all.matchAll(/--([\w-]+):/g)].map((m) => m[1]));
    const fromCode = new Set([...Object.values(code).join('\n').matchAll(/'--([\w-]+)'/g)].map((m) => m[1]));
    const missing = [...new Set([...all.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]))].filter((n) => !known.has(n) && !own.has(n) && !fromCode.has(n));
    expect(missing).toEqual([]);
  });
});
