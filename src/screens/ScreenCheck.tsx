import { useEffect, useState } from 'react';

/**
 * Screen measurements (hotfix v0.12.1). The tab bar floats above the bottom of
 * the screen in the iOS 26 home-screen app, and the cause can't be seen from a
 * desktop browser. This lists the heights the phone reports, so a screenshot of
 * it gives the numbers to fix it from. Remove once the tab bar is fixed.
 */
function probe(css: Partial<CSSStyleDeclaration>): HTMLDivElement {
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'fixed', left: '0', top: '0', width: '1px', visibility: 'hidden', pointerEvents: 'none' }, css);
  document.body.appendChild(el);
  return el;
}

function heightOf(value: string): number {
  const el = probe({ height: value });
  const h = el.getBoundingClientRect().height;
  el.remove();
  return Math.round(h);
}

function insets(): { top: number; bottom: number } {
  const el = probe({ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', height: '0' });
  const cs = getComputedStyle(el);
  const out = { top: Math.round(parseFloat(cs.paddingTop)), bottom: Math.round(parseFloat(cs.paddingBottom)) };
  el.remove();
  return out;
}

function rect(selector: string): string {
  const el = document.querySelector(selector);
  if (!el) return 'none';
  const r = el.getBoundingClientRect();
  return `top ${Math.round(r.top)}, bottom ${Math.round(r.bottom)}, height ${Math.round(r.height)}`;
}

function measure(): string[] {
  const vv = window.visualViewport;
  const ins = insets();
  const standalone = window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
  return [
    `screen ${screen.width} x ${screen.height}, ratio ${window.devicePixelRatio}`,
    `inner ${window.innerWidth} x ${window.innerHeight}, outer ${window.outerHeight}`,
    `visual viewport ${vv ? `${Math.round(vv.height)} (top ${Math.round(vv.offsetTop)})` : 'none'}`,
    `document ${document.documentElement.clientHeight}, page ${document.documentElement.scrollHeight} (scrolled ${Math.round(window.scrollY)})`,
    `100vh ${heightOf('100vh')}, 100lvh ${heightOf('100lvh')}, 100dvh ${heightOf('100dvh')}, 100svh ${heightOf('100svh')}`,
    `inset top ${ins.top}, bottom ${ins.bottom}`,
    `app ${rect('.app')}`,
    `tab bar ${rect('.tabbar')}`,
    `standalone ${standalone ? 'yes' : 'no'}${iosStandalone === undefined ? '' : `, iOS ${iosStandalone ? 'yes' : 'no'}`}`,
    navigator.userAgent.replace(/^Mozilla\/5\.0 /, ''),
  ];
}

export function ScreenCheck() {
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    // After layout has settled.
    const t = setTimeout(() => setLines(measure()), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <section className="card screen-check">
      <h2>Screen measurements</h2>
      <p className="muted">For fixing the tab bar: take a screenshot of this and send it to Claude.</p>
      <pre>{lines.join('\n')}</pre>
      <button className="btn-secondary" onClick={() => setLines(measure())}>Measure again</button>
    </section>
  );
}
