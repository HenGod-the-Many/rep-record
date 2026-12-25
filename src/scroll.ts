import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { arrivedBy, useHash } from './router';

/**
 * Scroll position per screen (W-31). A new screen opens at the top; going back
 * reopens a screen where it was left. Only `.content` scrolls, so the browser
 * can't do this by itself.
 */
const positions = new Map<string, number>();
/** Screens load from the database after they open, so keep trying this long for the page to be tall enough. */
const SETTLE_MS = 1500;

export function useScrollMemory(content: RefObject<HTMLElement | null>) {
  const hash = useHash();

  useLayoutEffect(() => {
    const el = content.current;
    if (!el) return;
    const want = arrivedBy() === 'back' ? (positions.get(hash) ?? 0) : 0;
    el.scrollTop = want;
    if (want === 0) return;
    let frame = 0;
    let stop = false;
    const until = performance.now() + SETTLE_MS;
    const cancel = () => {
      stop = true;
    };
    const step = () => {
      if (stop) return;
      if (Math.abs(el.scrollTop - want) > 1) el.scrollTop = want;
      if (Math.abs(el.scrollTop - want) > 1 && performance.now() < until) frame = requestAnimationFrame(step);
      else stop = true;
    };
    frame = requestAnimationFrame(step);
    // A finger on the screen wins over us.
    el.addEventListener('pointerdown', cancel, { once: true, passive: true });
    el.addEventListener('wheel', cancel, { once: true, passive: true });
    return () => {
      stop = true;
      cancelAnimationFrame(frame);
      el.removeEventListener('pointerdown', cancel);
      el.removeEventListener('wheel', cancel);
    };
  }, [hash, content]);

  useEffect(() => {
    const el = content.current;
    if (!el) return;
    // Saved on real scrolling only. Reading it at the moment of leaving would be too late: the screen is already gone.
    const save = () => {
      if (el.scrollHeight > el.clientHeight) positions.set(hash, el.scrollTop);
    };
    let ready = false;
    const id = window.setTimeout(() => (ready = true), 0);
    const onScroll = () => ready && save();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(id);
      el.removeEventListener('scroll', onScroll);
    };
  }, [hash, content]);
}

export const prefersLessMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
