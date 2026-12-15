import { describe, expect, it } from 'vitest';
import {
  adviceDetail,
  adviceLine,
  adviseFrom,
  cardAdviceFor,
  defaultTuning,
  forecastE1rm,
  forecastLine,
  getJump,
  getLevel,
  isActionable,
  isLowerBody,
  progressionFor,
  setJump,
  setLevel,
  type Level,
  type Tuning,
} from './progression';
import type { HistorySession } from './history';
import { finishSession, logSet, startOrResume } from './logging';
import { getEntries } from './plans';
import { LB_PER_KG } from './units';
import { exportData, restoreBackup } from './backup';
import type { SetLog, SetPart } from './db';
import { exerciseId, freshDb, planId } from '../test/helpers';

/*
 * W-28 replaces W-21's rule (R-06.5 to R-06.7 changed; R-06.9 to R-06.12 new).
 * Rewritten under the W-28 spec: "ready"/"not yet" became add weight / add reps
 * / reset / hold; "add a set" became "add reps" (answer 3); fixed 5 lb steps
 * became NSCA increments (answer 2); the forecast's "now" is the latest real
 * estimate and its rate is Theil-Sen (answer 6).
 */

/* ---------- helpers for pure tests ---------- */

const w = (weightLb: number, reps: number): SetPart => ({ weightLb, reps, seconds: null });
let n = 0;
function set(parts: SetPart[], extra: Partial<SetLog> = {}): SetLog {
  n++;
  return { id: `l${n}`, sessionId: 's', exerciseId: 'x', planExerciseId: null, setNumber: n, parts, difficulty: null, toFailure: false, note: '', loggedAt: n, ...extra };
}
function workout(date: string, sets: SetLog[]): HistorySession {
  return { session: { id: `s-${date}`, date, time: 'morning', planName: 'Push', startedAt: 1, journalNote: '' }, sets: sets.map((s, i) => ({ ...s, setNumber: i + 1 })) };
}
/** `sets` sets of `reps` at `lb`, optional difficulty on each. */
const straight = (date: string, lb: number, reps: number[], difficulty: number | null = null) => workout(date, reps.map((r) => set([w(lb, r)], { difficulty })));
const range = { targetSets: 3, repMin: 8, repMax: 10 };
const tune = (level: Level, extra: Partial<Tuning> = {}): Tuning => ({ ...defaultTuning('lb'), level, ...extra });

/* ---------- R-06.9 quiet unless there is something to do ---------- */

describe('quiet unless there is something to do (R-06.9)', () => {
  it('a normal in-range day is a hold, not shown on the card (probe A)', () => {
    const a = adviseFrom([straight('2026-12-07', 135, [9, 8, 8])], range, 'lb')!;
    expect(a.kind).toBe('hold');
    expect(a.reason).toBe('reps');
    expect(isActionable(a)).toBe(false);
    expect(adviceDetail(a, 'lb')).toBe('On track: 135 lb, last time 9, 8, 8. Aim for 10 on every set.');
  });

  it('add weight, add reps and reset are actionable', () => {
    expect(isActionable(adviseFrom([straight('2026-12-07', 135, [10, 10, 10])], range, 'lb'))).toBe(true);
    expect(isActionable(adviseFrom([straight('2026-12-07', 15, [10, 10, 10])], range, 'lb'))).toBe(true);
    expect(isActionable(null)).toBe(false);
  });

  it('Off gives no advice at all', () => {
    expect(adviseFrom([straight('2026-12-07', 135, [10, 10, 10])], range, 'lb', tune('off'))).toBeNull();
  });
});

/* ---------- R-06.10 when to progress ---------- */

describe('when to progress (R-06.10)', () => {
  it('Standard: one session with every working set at the top, lighter warm-ups ignored', () => {
    const a = adviseFrom([workout('2026-11-20', [set([w(95, 10)]), set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10)])])], range, 'lb')!;
    expect(a.kind).toBe('weight');
    expect(a.workingLb).toBe(135);
    expect(a.nextLb).toBe(140);
    expect(a.reps).toEqual([10, 10, 10]);
  });

  it('one set short is a hold at the same weight', () => {
    const a = adviseFrom([straight('2026-11-20', 135, [10, 10, 9])], range, 'lb')!;
    expect(a.kind).toBe('hold');
    expect(a.nextLb).toBe(135);
  });

  it('a set to failure, or above the effort cap, holds; a missing rating passes', () => {
    const fail = adviseFrom([workout('2026-11-20', [set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10)], { toFailure: true })])], range, 'lb')!;
    expect(fail.kind).toBe('hold');
    expect(fail.reason).toBe('effort');
    const ten = adviseFrom([workout('2026-11-20', [set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10)], { difficulty: 10 })])], range, 'lb')!;
    expect(ten.kind).toBe('hold');
    expect(adviceDetail(ten, 'lb')).toBe('Top of the range at 135 lb, but harder than 9/10 or to failure. Repeat 135 lb until it feels easier.');
    expect(adviseFrom([straight('2026-11-20', 135, [10, 10, 10])], range, 'lb')!.kind).toBe('weight');
  });

  it('the effort cap follows the level: rated 9 passes Standard, holds Conservative; rated 10 passes only Aggressive (probe G)', () => {
    const nines = [straight('2026-12-07', 225, [8, 8, 8], 9)];
    const r = { targetSets: 3, repMin: 6, repMax: 8 };
    expect(adviseFrom(nines, r, 'lb', tune('standard'))!.kind).toBe('weight');
    expect(adviseFrom(nines, r, 'lb', tune('conservative'))!.kind).toBe('hold');
    const tens = [straight('2026-12-07', 225, [8, 8, 8], 10)];
    expect(adviseFrom(tens, r, 'lb', tune('standard'))!.kind).toBe('hold');
    expect(adviseFrom(tens, r, 'lb', tune('aggressive'))!.kind).toBe('weight');
  });

  it('Conservative needs two qualifying sessions in a row at the weight (NSCA 2-for-2; probe K)', () => {
    const good = straight('2026-12-07', 135, [10, 10, 10], 8);
    const poor = straight('2026-11-30', 135, [8, 7, 7]);
    const one = adviseFrom([good, poor], range, 'lb', tune('conservative'))!;
    expect(one.kind).toBe('hold');
    expect(one.reason).toBe('waiting');
    expect(one.streak).toBe(1);
    expect(adviceDetail(one, 'lb')).toBe('On track: top of the range at 135 lb (1 of 2 sessions). One more like it, then add weight.');
    const two = adviseFrom([good, straight('2026-11-30', 135, [10, 10, 10], 7)], range, 'lb', tune('conservative'))!;
    expect(two.kind).toBe('weight');
    expect(adviceDetail(two, 'lb')).toBe('Ready to add weight: top of the range at 135 lb 2 sessions in a row (last time 10, 10, 10). Next: 140 lb.');
    // Standard takes the one good day.
    expect(adviseFrom([good, poor], range, 'lb', tune('standard'))!.kind).toBe('weight');
  });

  it('a top set with back-offs is judged on the top set (probe C)', () => {
    const r = { targetSets: 3, repMin: 5, repMax: 8 };
    const short = adviseFrom([workout('2026-12-07', [set([w(225, 5)]), set([w(185, 8)]), set([w(185, 8)]), set([w(185, 8)])])], r, 'lb')!;
    expect(short.kind).toBe('hold');
    expect(short.judgedSets).toBe(1);
    expect(adviceDetail(short, 'lb')).toBe('On track: 225 lb, last time 5. Aim for 8 on your top set.');
    const top = adviseFrom([workout('2026-12-07', [set([w(225, 8)]), set([w(185, 8)]), set([w(185, 8)]), set([w(185, 8)])])], r, 'lb')!;
    expect(top.kind).toBe('weight');
    expect(top.nextLb).toBe(235); // 230.6 rounds up to the jump
  });

  it('a pyramid is judged on its heaviest set (probe D)', () => {
    const a = adviseFrom([workout('2026-12-07', [set([w(135, 10)]), set([w(145, 10)]), set([w(155, 10)])])], range, 'lb')!;
    expect(a.kind).toBe('weight');
    expect(a.workingLb).toBe(155);
  });

  it('more sets than the target: the target number at the top is enough (W-21 case kept)', () => {
    const a = adviseFrom([straight('2026-11-20', 135, [10, 10, 10, 8])], range, 'lb')!;
    expect(a.kind).toBe('weight');
    expect(adviceLine(a, 'lb', 'Today')).toBe('Today: try 140 lb');
    expect(adviceLine(a, 'lb', 'Next time')).toBe('Next time: try 140 lb');
  });

  it('fewer sets than the target at one weight, with nothing lighter, is not enough', () => {
    expect(adviseFrom([straight('2026-12-07', 135, [10, 10])], range, 'lb')!.kind).toBe('hold');
  });

  it('counts a drop set by its first part, and uses the latest weight’s run of sessions', () => {
    const drop = adviseFrom([workout('2026-11-20', [set([w(135, 10)]), set([w(135, 10)]), set([w(135, 10), w(95, 4)])])], range, 'lb')!;
    expect(drop.kind).toBe('weight');
    const a = adviseFrom([straight('2026-11-27', 140, [8, 7, 6]), straight('2026-11-20', 135, [10, 10, 10])], range, 'lb')!;
    expect(a.kind).toBe('hold');
    expect(a.workingLb).toBe(140);
    expect(a.date).toBe('2026-11-27');
  });

  it('gives nothing with no history, no range, or no weighted set', () => {
    expect(adviseFrom([], range, 'lb')).toBeNull();
    expect(adviseFrom([straight('2026-11-20', 135, [10])], null, 'lb')).toBeNull();
    expect(adviseFrom([workout('2026-11-20', [set([{ weightLb: null, reps: 10, seconds: null }])])], range, 'lb')).toBeNull();
  });
});

/* ---------- R-06.11 how much ---------- */

describe('how much (R-06.11)', () => {
  const ready = (lb: number, reps = 10, sets = 3) => straight('2026-11-20', lb, Array(sets).fill(reps));

  it('upper body: 2.5% (5% Aggressive), rounded up to the jump', () => {
    expect(adviseFrom([ready(135)], range, 'lb')!.nextLb).toBe(140);
    expect(adviseFrom([ready(190)], range, 'lb')!.nextLb).toBe(195);
    expect(adviseFrom([ready(300)], range, 'lb')!.nextLb).toBe(310); // 307.5 rounds up
    expect(adviseFrom([ready(300)], range, 'lb', tune('aggressive'))!.nextLb).toBe(315);
  });

  it('lower body: 5% (10% Aggressive) (probe J)', () => {
    const r = { targetSets: 1, repMin: 3, repMax: 5 };
    expect(adviseFrom([ready(405, 5, 1)], r, 'lb', tune('standard', { lower: true }))!.nextLb).toBe(430); // 425.25 rounds up
    expect(adviseFrom([ready(405, 5, 1)], r, 'lb', tune('aggressive', { lower: true }))!.nextLb).toBe(450); // 445.5 rounds up
    expect(isLowerBody('Quads')).toBe(true);
    expect(isLowerBody(' hamstrings ')).toBe(true);
    expect(isLowerBody('Chest')).toBe(false);
  });

  it('never a token increase: 139 lb goes to 145, not 140 (probe I)', () => {
    expect(adviseFrom([ready(139)], range, 'lb')!.nextLb).toBe(145);
  });

  it('a smaller jump gives a smaller step: 100 lb goes to 102.5 with 2.5 lb plates, 105 with 5 lb', () => {
    expect(adviseFrom([ready(100)], range, 'lb', tune('standard', { jump: 2.5 }))!.nextLb).toBe(102.5);
    expect(adviseFrom([ready(100)], range, 'lb')!.nextLb).toBe(105);
  });

  it('kg mode lands on the kg grid; the stored working weight is unchanged', () => {
    const a = adviseFrom([ready(60 * LB_PER_KG)], range, 'kg', defaultTuning('kg'))!; // 61.5 kg rounds up
    expect(a.nextLb).toBeCloseTo(62.5 * LB_PER_KG, 6);
    expect(adviceLine(a, 'kg', 'Today')).toBe('Today: try 62.5 kg');
    const b = adviseFrom([ready(135)], range, 'kg', defaultTuning('kg'))!; // 135 lb = 61.23 kg; 62.76 rounds up
    expect(b.workingLb).toBe(135);
    expect(b.nextLb).toBeCloseTo(65 * LB_PER_KG, 6);
  });

  it('a big jump asks for 2 extra reps first, then the jump (probes E and F)', () => {
    const r = { targetSets: 3, repMin: 12, repMax: 15 };
    const top = adviseFrom([ready(15, 15)], r, 'lb')!; // 15 → 20 is +33%
    expect(top.kind).toBe('reps');
    expect(top.targetReps).toBe(17);
    expect(top.nextLb).toBe(15);
    expect(adviceLine(top, 'lb', 'Next time')).toBe('Next time: 15 lb × 17 on every set, then go heavier');
    expect(adviceDetail(top, 'lb')).toBe('Top of the range at 15 lb (15, 15, 15), but the next weight is a big jump. Next: 17 reps on every set, then go heavier.');
    const over = adviseFrom([ready(15, 17)], r, 'lb')!;
    expect(over.kind).toBe('weight');
    expect(over.nextLb).toBe(20);
    // Never more sets: 5 sets at the top is still "add reps".
    expect(adviseFrom([ready(15, 15, 5)], r, 'lb')!.kind).toBe('reps');
  });

  it('below the top of the range with a big jump ahead, History aims for the top first (found on Taylor’s backup)', () => {
    const r = { targetSets: 3, repMin: 15, repMax: 20 };
    const a = adviseFrom([straight('2026-12-01', 35, [15, 15, 15])], r, 'lb')!; // face pulls: 5 lb is 14% of 35
    expect(a.kind).toBe('hold');
    expect(a.reason).toBe('reps');
    expect(a.targetReps).toBe(20);
    expect(adviceDetail(a, 'lb')).toBe('On track: 35 lb, last time 15, 15, 15. Aim for 20 on every set.');
    const failed = adviseFrom([straight('2026-12-01', 35, [20, 20, 20], 10)], r, 'lb')!;
    expect(failed.reason).toBe('effort');
  });

  it('a jump of exactly 10% is not big; just over is (5 lb on 50 vs 45 lb)', () => {
    expect(adviseFrom([ready(50)], range, 'lb')!.kind).toBe('weight');
    expect(adviseFrom([ready(45)], range, 'lb')!.kind).toBe('reps');
    expect(adviseFrom([ready(45)], range, 'lb', tune('standard', { jump: 2.5 }))!.kind).toBe('weight'); // 2.5 lb is 5.6%
  });
});

/* ---------- R-06.12 stall and reset ---------- */

describe('stall and reset (R-06.12)', () => {
  const stuck = (k: number) => Array.from({ length: k }, (_, i) => straight(`2026-12-${String(20 - i * 3).padStart(2, '0')}`, 135, [10, 9, 8]));

  it('3 sessions at one weight with no more reps: reset to a range 10–15% lighter (probe B)', () => {
    const a = adviseFrom(stuck(3), range, 'lb')!;
    expect(a.kind).toBe('reset');
    expect(a.nextLb).toBe(120); // 121.5 down to 2.5 lb
    expect(a.resetLowLb).toBe(112.5); // 114.75 down to 2.5 lb
    expect(adviceLine(a, 'lb', 'Today')).toBe('Today: reset to 112.5–120 lb and build back');
    expect(adviceDetail(a, 'lb')).toBe('Stalled: 3 sessions at 135 lb without more reps (last time 10, 9, 8). Next: 112.5–120 lb (10–15% lighter, whatever your equipment allows), then build back.');
    expect(adviseFrom(stuck(2), range, 'lb')!.kind).toBe('hold');
  });

  it('more reps in a later session is progress, not a stall', () => {
    const h = [straight('2026-12-20', 135, [10, 9, 8]), straight('2026-12-17', 135, [10, 10, 8]), straight('2026-12-14', 135, [10, 9, 8])];
    expect(adviseFrom(h, range, 'lb')!.kind).toBe('hold');
  });

  it('light dumbbells stuck below the extra reps get a reset too, not "add reps" forever', () => {
    const r = { targetSets: 3, repMin: 12, repMax: 15 };
    const h = ['2026-12-20', '2026-12-17', '2026-12-14'].map((d) => straight(d, 15, [15, 15, 15]));
    expect(adviseFrom(h.slice(0, 2), r, 'lb')!.kind).toBe('reps');
    const a = adviseFrom(h, r, 'lb')!;
    expect(a.kind).toBe('reset');
    expect(a.nextLb).toBe(12.5); // a cable's 2.5 lb step, not a whole 5 lb dumbbell jump (Taylor, 2026-12-14)
    expect(a.resetLowLb).toBe(12.5);
    expect(adviceLine(a, 'lb', 'Next time')).toBe('Next time: reset to 12.5 lb and build back');
  });

  it('Conservative with a big jump: a first session at the extra reps waits for the second', () => {
    const r = { targetSets: 3, repMin: 12, repMax: 15 };
    const a = adviseFrom([straight('2026-12-20', 15, [17, 17, 17]), straight('2026-12-17', 15, [15, 15, 15])], r, 'lb', tune('conservative'))!;
    expect(a.kind).toBe('hold');
    expect(a.reason).toBe('waiting');
  });

  it('the range in kg rounds down to 1.25 kg; stored pounds are not rounded', () => {
    const h = ['2026-12-20', '2026-12-17', '2026-12-14'].map((d) => straight(d, 100 * LB_PER_KG, [10, 9, 8]));
    const a = adviseFrom(h, range, 'kg', defaultTuning('kg'))!;
    expect(a.nextLb).toBeCloseTo(90 * LB_PER_KG, 6);
    expect(a.resetLowLb).toBeCloseTo(85 * LB_PER_KG, 6);
    expect(adviceLine(a, 'kg', 'Today')).toBe('Today: reset to 85–90 kg and build back');
  });

  it('Use fills the nearest multiple of the smallest jump within or below the range (Taylor, 2026-12-14)', () => {
    const at = (lb: number, tuning = defaultTuning('lb')) =>
      adviseFrom(['2026-12-20', '2026-12-17', '2026-12-14'].map((d) => straight(d, lb, [10, 9, 8])), range, 'lb', tuning)!;
    const sixty = at(60);
    expect(adviceLine(sixty, 'lb', 'Today')).toBe('Today: reset to 50–52.5 lb and build back');
    expect(sixty.useLb).toBe(50);
    expect(at(135).useLb).toBe(120); // already a multiple of 5
    expect(at(15).useLb).toBe(10); // range is 12.5; 10 is the nearest multiple of 5 below
    expect(at(15, tune('standard', { jump: 2.5 })).useLb).toBe(12.5);
    expect(at(2.5).kind).not.toBe('reset'); // nothing lighter fits: no reset
  });

  it('Use for add weight is the next weight', () => {
    expect(adviseFrom([straight('2026-12-07', 135, [10, 10, 10])], range, 'lb')!.useLb).toBe(140);
  });

  it('the level sets how long: Aggressive 2 sessions, Conservative 4', () => {
    expect(adviseFrom(stuck(2), range, 'lb', tune('aggressive'))!.kind).toBe('reset');
    expect(adviseFrom(stuck(3), range, 'lb', tune('conservative'))!.kind).toBe('hold');
    expect(adviseFrom(stuck(4), range, 'lb', tune('conservative'))!.kind).toBe('reset');
  });
});

/* ---------- forecast (R-06.7 as changed) ---------- */

describe('estimated 1-rep max forecast (R-06.7, W-28 answer 6)', () => {
  const single = (date: string, lb: number, reps = 1) => workout(date, [set([w(lb, reps)])]);

  it('"now" is the latest real estimate; the rate is the median slope; 4 weeks ahead with 4 sessions', () => {
    const h = [single('2026-11-22', 215), single('2026-11-15', 210), single('2026-11-08', 205), single('2026-11-01', 200)];
    const f = forecastE1rm(h, '2026-11-29')!;
    expect(f.nowLb).toBe(215);
    expect(f.nowDate).toBe('2026-11-22');
    expect(f.perWeekLb).toBeCloseTo(5, 6);
    expect(f.in4WeeksLb).toBeCloseTo(235, 6);
    expect(forecastLine(f, 'lb')).toBe('Estimated 1-rep max about 215 lb; +5 lb a week; in 4 weeks about 235 lb');
  });

  it('with only 3 sessions it gives the rate but not 4 weeks ahead', () => {
    const f = forecastE1rm([single('2026-11-15', 200), single('2026-11-08', 200), single('2026-11-01', 200)], '2026-11-15')!;
    expect(f.in4WeeksLb).toBeNull();
    expect(forecastLine(f, 'lb')).toBe('Estimated 1-rep max about 200 lb; 0 lb a week');
  });

  it('caps the rate at 2.5% of now a week, so a fast start is not projected on (probe M)', () => {
    const h = [single('2026-12-07', 200, 5), single('2026-11-30', 195, 5), single('2026-11-23', 185, 5), single('2026-11-16', 180, 5)];
    const f = forecastE1rm(h, '2026-12-14')!;
    expect(f.nowLb).toBeCloseTo(200 * (1 + 5 / 30), 6); // 233.3, not a trend value ahead of you
    expect(f.perWeekLb).toBeCloseTo(0.025 * f.nowLb, 6);
  });

  it('leaves out sets over 10 reps (probe N) and light sessions under 90% of the best (probe O)', () => {
    const n = forecastE1rm([single('2026-12-07', 135, 12), single('2026-11-30', 185, 3), single('2026-11-23', 135, 12)], '2026-12-14');
    expect(n).toBeNull(); // only one session left
    const o = forecastE1rm([single('2026-12-12', 225, 5), single('2026-12-05', 185, 5), single('2026-11-28', 225, 5), single('2026-11-21', 225, 5)], '2026-12-14')!;
    expect(o.nowLb).toBeCloseTo(262.5, 6);
    expect(o.perWeekLb).toBeCloseTo(0, 6);
    expect(o.workouts).toBe(3);
  });

  it('uses each session’s best estimate (W-21 case kept)', () => {
    const best = workout('2026-11-15', [set([w(200, 1)]), set([w(180, 5)]), set([w(150, 15)])]); // 180 × 5 = 210
    const f = forecastE1rm([best, single('2026-11-08', 210), single('2026-11-01', 210)], '2026-11-15')!;
    expect(f.nowLb).toBeCloseTo(210, 6);
  });

  it('shows a falling trend as it is', () => {
    const f = forecastE1rm([single('2026-11-15', 205), single('2026-11-08', 210), single('2026-11-01', 213)], '2026-11-15')!;
    expect(f.perWeekLb).toBeLessThan(0);
    expect(forecastLine(f, 'lb')).toBe('Estimated 1-rep max about 205 lb; −4 lb a week');
  });

  it('needs 3 sessions over at least 14 days, within the last 8 weeks', () => {
    expect(forecastE1rm([single('2026-11-15', 200), single('2026-11-01', 190)], '2026-11-15')).toBeNull();
    expect(forecastE1rm([single('2026-11-11', 200), single('2026-11-06', 195), single('2026-11-01', 190)], '2026-11-11')).toBeNull();
    expect(forecastE1rm([single('2026-11-29', 200), single('2026-11-15', 195), single('2026-09-27', 190)], '2026-11-29')).toBeNull();
    expect(forecastLine(null, 'lb')).toBe('Not enough workouts yet for a forecast (3 over 2 weeks)');
  });

  it('follows the kg setting', () => {
    const k = (kg: number) => kg * LB_PER_KG;
    const f = forecastE1rm([single('2026-11-22', k(100)), single('2026-11-15', k(99)), single('2026-11-08', k(98)), single('2026-11-01', k(97))], '2026-11-22')!;
    expect(forecastLine(f, 'kg')).toBe('Estimated 1-rep max about 100 kg; +1 kg a week; in 4 weeks about 104 kg');
  });
});

/* ---------- settings ---------- */

describe('Progression setting (W-28)', () => {
  it('defaults to Standard and 5 lb / 2.5 kg; keeps a choice per unit; ignores values that are not choices', async () => {
    const db = await freshDb();
    expect(await getLevel(db)).toBe('standard');
    expect(await getJump(db, 'lb')).toBe(5);
    expect(await getJump(db, 'kg')).toBe(2.5);
    await setLevel(db, 'conservative');
    await setJump(db, 'lb', 2.5);
    await setJump(db, 'kg', 1.25);
    await setJump(db, 'lb', 7);
    expect(await getLevel(db)).toBe('conservative');
    expect(await getJump(db, 'lb')).toBe(2.5);
    expect(await getJump(db, 'kg')).toBe(1.25);
    await db.settings.put({ key: 'progressionLevel', value: 'wild' });
    expect(await getLevel(db)).toBe('standard');
  });

  it('goes into a backup and comes back; a backup without it restores as Standard', async () => {
    const db = await freshDb();
    await setLevel(db, 'aggressive');
    const file = await exportData(db);
    await setLevel(db, 'off');
    await restoreBackup(db, file);
    expect(await getLevel(db)).toBe('aggressive');
    const older = { ...file, tables: { ...file.tables, settings: (file.tables.settings as { key: string }[]).filter((s) => s.key !== 'progressionLevel') } };
    await restoreBackup(db, older);
    expect(await getLevel(db)).toBe('standard');
  });
});

/* ---------- loading from the database ---------- */

async function benchSetup() {
  const db = await freshDb();
  const bench = await exerciseId(db, 'Bench press');
  const push = await planId(db, 'Push');
  const slot = (await getEntries(db, push)).find((e) => e.exerciseId === bench)!;
  return { db, bench, push, slot };
}

describe('progressionFor and the card (database)', () => {
  it('leaves out the workout being logged, and takes the range from the given slot', async () => {
    const { db, bench, push, slot } = await benchSetup();
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMax)] });
    await finishSession(db, first);
    const now = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: slot.id, setNumber: 1, parts: [w(140, 3)] });

    const p = await progressionFor(db, bench, { today: '2026-11-27', unit: 'lb', excludeSessionId: now, range: slot });
    expect(p.advice?.kind).toBe('weight');
    expect(p.advice?.workingLb).toBe(135);
    expect(p.advice?.nextLb).toBe(140);
  });

  it('follows the setting: Off gives no advice and no card line, but keeps the forecast slot', async () => {
    const { db, bench, push, slot } = await benchSetup();
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMax)] });
    await finishSession(db, first);
    const now = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    await setLevel(db, 'conservative');
    expect((await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb'))?.advice.kind).toBe('hold'); // 1 of 2
    await setLevel(db, 'off');
    expect(await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb')).toBeNull();
    expect((await progressionFor(db, bench, { today: '2026-11-27', unit: 'lb' })).advice).toBeNull();
  });

  it('on History, leaves out a workout still in progress today and takes the range from the slot last logged in', async () => {
    const { db, bench, push, slot } = await benchSetup();
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMin - 1)] });
    await finishSession(db, first);
    const open = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    await logSet(db, { sessionId: open, exerciseId: bench, planExerciseId: slot.id, setNumber: 1, parts: [w(200, 1)] });

    const p = await progressionFor(db, bench, { today: '2026-11-27', unit: 'lb' });
    expect(p.advice?.kind).toBe('hold');
    expect(p.advice?.workingLb).toBe(135);
    expect(p.advice?.repMax).toBe(slot.repMax);
  });

  it('a finished workout joins the forecast with no other step (R-06.8)', async () => {
    const { db, bench, push } = await benchSetup();
    for (const [date, lb] of [['2026-11-06', 200], ['2026-11-13', 205]] as const) {
      const s = await startOrResume(db, { date, planId: push, time: 'morning' });
      await logSet(db, { sessionId: s, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: [w(lb, 1)] });
      await finishSession(db, s);
    }
    expect((await progressionFor(db, bench, { today: '2026-11-20', unit: 'lb' })).forecast).toBeNull();
    const third = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    await logSet(db, { sessionId: third, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: [w(210, 1)] });
    expect((await progressionFor(db, bench, { today: '2026-11-20', unit: 'lb' })).forecast).toBeNull(); // still in progress today
    await finishSession(db, third);
    const f = (await progressionFor(db, bench, { today: '2026-11-20', unit: 'lb' })).forecast!;
    expect(f.workouts).toBe(3);
    expect(f.nowLb).toBe(210);
  });

  it('the card shows today’s aim, then next time’s advice once today’s target sets are logged (R-06.8)', async () => {
    const { db, bench, push, slot } = await benchSetup();
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMin)] });
    await finishSession(db, first);
    const now = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });

    const before = await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb');
    expect(before?.when).toBe('Today');
    expect(before?.advice.kind).toBe('hold'); // not shown on the card (R-06.9)

    for (let i = 1; i < slot.targetSets; i++) await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMax)] });
    expect((await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb'))?.when).toBe('Today');

    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: slot.id, setNumber: slot.targetSets, parts: [w(135, slot.repMax)] });
    const after = await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb');
    expect(after?.when).toBe('Next time');
    expect(after?.advice.kind).toBe('weight');
    expect(after?.advice.nextLb).toBe(140);
  });

  it('next time counts today in the sessions-in-a-row rule (Conservative)', async () => {
    const { db, bench, push, slot } = await benchSetup();
    await setLevel(db, 'conservative');
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMax)] });
    await finishSession(db, first);
    const now = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    for (let i = 1; i <= slot.targetSets; i++) await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: slot.id, setNumber: i, parts: [w(135, slot.repMax)] });
    const after = await cardAdviceFor(db, now, bench, slot, '2026-11-27', 'lb');
    expect(after?.when).toBe('Next time');
    expect(after?.advice.kind).toBe('weight');
    expect(after?.advice.streak).toBe(2);
  });

  it('a lighter warm-up set does not switch the card early', async () => {
    const { db, bench, push } = await benchSetup();
    const r = { targetSets: 3, repMin: 8, repMax: 10 };
    const first = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= 3; i++) await logSet(db, { sessionId: first, exerciseId: bench, planExerciseId: null, setNumber: i, parts: [w(135, 10)] });
    await finishSession(db, first);
    const now = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: [w(95, 10)] });
    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: null, setNumber: 2, parts: [w(140, 10)] });
    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: null, setNumber: 3, parts: [w(140, 10)] });
    expect((await cardAdviceFor(db, now, bench, r, '2026-11-27', 'lb'))?.when).toBe('Today');
    await logSet(db, { sessionId: now, exerciseId: bench, planExerciseId: null, setNumber: 4, parts: [w(140, 10)] });
    expect((await cardAdviceFor(db, now, bench, r, '2026-11-27', 'lb'))?.when).toBe('Next time');
  });

  it('a reopened older workout is judged against the workouts before it, not later ones', async () => {
    const { db, bench, push } = await benchSetup();
    const r = { targetSets: 3, repMin: 8, repMax: 10 };
    const old = await startOrResume(db, { date: '2026-11-13', planId: push, time: 'morning' });
    const later = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    for (let i = 1; i <= 3; i++) await logSet(db, { sessionId: later, exerciseId: bench, planExerciseId: null, setNumber: i, parts: [w(135, 10)] });
    await finishSession(db, later);
    expect(await cardAdviceFor(db, old, bench, r, '2026-11-27', 'lb')).toBeNull();
  });

  it('gives nothing on the card for a non-weight exercise', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const s = await startOrResume(db, { date: '2026-11-27', planId: push, time: 'morning' });
    const plank = (await db.exercises.filter((e) => e.kind === 'timed').first())!;
    expect(await cardAdviceFor(db, s, plank.id, { targetSets: 3, repMin: 30, repMax: 60 }, '2026-11-27', 'lb')).toBeNull();
  });

  it('gives only the forecast when the sets were not logged in a plan slot, and nothing for non-weight exercises', async () => {
    const { db, bench, push } = await benchSetup();
    const s = await startOrResume(db, { date: '2026-11-20', planId: push, time: 'morning' });
    await logSet(db, { sessionId: s, exerciseId: bench, planExerciseId: null, setNumber: 1, parts: [w(135, 10)] });
    await finishSession(db, s);
    const p = await progressionFor(db, bench, { today: '2026-11-27', unit: 'lb' });
    expect(p.advice).toBeNull();
    expect(p.forecast).toBeNull();
    const plank = (await db.exercises.filter((e) => e.kind === 'timed').first())!;
    expect(await progressionFor(db, plank.id, { today: '2026-11-27', unit: 'lb' })).toEqual({ advice: null, forecast: null });
  });
});
