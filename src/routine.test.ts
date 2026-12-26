import { describe, expect, it } from 'vitest';
import { aboutRoutine, arrive, AWAY_MS, begin, cueFor, firstOpen, leftOf, pausePlaying, resumePlaying, routineSeconds, stepsOf, tick } from './routine';
import type { WarmupMove } from './db/db';

/** One move at a time (W-33, R-22.4 to R-22.6). */
const reps = (name: string, n: number, eachSide = false): WarmupMove => ({ name, reps: n, seconds: null, ...(eachSide ? { eachSide } : {}) });
const timed = (name: string, s: number, eachSide = false): WarmupMove => ({ name, reps: null, seconds: s, ...(eachSide ? { eachSide } : {}) });
const moves = [timed('Arm circles', 30), reps('Open books', 5, true), timed('Side plank', 20, true)];

describe('steps', () => {
  it('a timed move on each side is two steps with a change of sides; reps are one', () => {
    const s = stepsOf({ moves });
    expect(s.map((x) => [x.move.name, x.side, x.lead, x.ends])).toEqual([
      ['Arm circles', null, 5, true],
      ['Open books', null, 0, true],
      ['Side plank', 1, 5, false],
      ['Side plank', 2, 5, true],
    ]);
  });
  it('rounds repeat them with positions that match the ticks; a rest goes before every move but the first', () => {
    const s = stepsOf({ moves, rounds: 2, restSeconds: 15 });
    expect(s.map((x) => x.position)).toEqual([0, 1, 2, 2, 3, 4, 5, 5]);
    expect(s.map((x) => x.lead)).toEqual([5, 15, 15, 5, 15, 15, 15, 5]);
    expect(s.map((x) => x.round)).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
  });
  it('knows about how long it takes', () => {
    // 5+30, 5 reps x 3 s x 2 sides, (5+20) x 2
    expect(routineSeconds({ moves })).toBe(35 + 30 + 50);
    expect(aboutRoutine({ moves })).toBe('about 2 min');
    expect(aboutRoutine({ moves: [reps('One', 1)] })).toBe('about 1 min');
  });
  it('says each step in words a voice could read', () => {
    const s = stepsOf({ moves: [...moves, timed('Walk', 120), reps('Jump', 1)] });
    expect(s.map(cueFor)).toEqual(['Arm circles, 30 seconds', 'Open books, 5 each side', 'Side plank, 20 seconds each side', 'Other side, 20 seconds', 'Walk, 2 minutes', 'Jump, 1 rep']);
  });
  it('picks up at the first move not ticked', () => {
    const s = stepsOf({ moves });
    expect(firstOpen(s, [])).toBe(0);
    expect(firstOpen(s, [0, 1])).toBe(2);
    expect(firstOpen(s, [0, 1, 2])).toBe(4);
    expect(firstOpen(s, [1])).toBe(2); // the first was passed over
    expect(firstOpen(s, [2])).toBe(0); // the last is ticked, the others are still open
  });
});

describe('the clock', () => {
  const s = stepsOf({ moves: [timed('A', 30), timed('B', 20, true), reps('C', 10)] });
  it('waits until you start, then get ready, do it, and on to the next by itself', () => {
    let p = arrive(s, 0, 0, false);
    expect(p.phase).toBe('wait');
    expect(tick(s, p, 99_000)).toBeNull();
    p = arrive(s, 0, 0, true);
    expect([p.phase, leftOf(p, 1000)]).toEqual(['lead', 4000]);
    expect(tick(s, p, 4999)).toBeNull();
    let t = tick(s, p, 5100)!;
    // It counts from when the lead ended, not from when it was noticed.
    expect([t.next.phase, t.next.endsAt, t.sound, t.finished]).toEqual(['work', 35_000, 'go', undefined]);
    t = tick(s, t.next, 35_050)!;
    expect([t.next.at, t.next.phase, t.sound, t.finished?.move.name]).toEqual([1, 'lead', 'end', 'A']);
  });
  it('a rep move has no clock: it stays until you say done', () => {
    const last = { at: 2, phase: 'work' as const, endsAt: 1000, pausedMs: null };
    const t = tick(s, last, 1000)!;
    expect([t.next.at, t.next.phase, t.next.endsAt]).toEqual([3, 'work', null]);
    expect(tick(s, t.next, 9_999_999)).toBeNull();
  });
  it('starting early cuts the lead short', () => {
    const p = begin(s, arrive(s, 0, 0, true), 2000);
    expect([p.phase, p.endsAt]).toEqual(['work', 32_000]);
  });
  it('pause keeps what was left', () => {
    let p = begin(s, arrive(s, 0, 0, true), 0);
    p = pausePlaying(p, 10_000);
    expect(leftOf(p, 500_000)).toBe(20_000);
    expect(tick(s, p, 500_000)).toBeNull();
    p = resumePlaying(p, 600_000);
    expect(p.endsAt).toBe(620_000);
    // Neither does anything where there is no clock.
    const none = arrive(s, 3, 0, true);
    expect(pausePlaying(none, 5)).toEqual(none);
    expect(resumePlaying(none, 5)).toEqual(none);
  });
  it('back after the phone was locked: the move counts, and the next waits for you', () => {
    const p = begin(s, arrive(s, 0, 0, true), 0);
    const t = tick(s, p, 30_000 + AWAY_MS + 1)!;
    expect([t.finished?.move.name, t.next.at, t.next.phase, t.sound]).toEqual(['A', 1, 'wait', undefined]);
    const lead = tick(s, arrive(s, 0, 0, true), 60_000)!;
    expect([lead.next.at, lead.next.phase, lead.finished]).toEqual([0, 'wait', undefined]);
  });
  it('past the last step there is nothing left to do', () => {
    const p = arrive(s, s.length, 0, true);
    expect([p.at, p.endsAt]).toEqual([s.length, null]);
  });
});
