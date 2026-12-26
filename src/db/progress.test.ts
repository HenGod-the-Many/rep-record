import { describe, expect, it } from 'vitest';
import type { SetPart, WorkoutDB } from './db';
import { activityChoices, addCardio, openOn } from './addDay';
import { logActivity } from './activities';
import { saveEntry } from './body';
import { addDays } from './dates';
import { dayInfo } from './dayInfo';
import { saveDayNote, setDayKind } from './journal';
import { discardSession, finishSession, logSet, startOrResume } from './logging';
import { against, averagePct, cardioInDepth, cardioKinds, feltOf, graphed, lastSevenPlan, liftForWeight, liftLine, liftsShown, loadOf, loadProgress, mainLiftsOf, metricChange, minutesByBucket, MOST_LIFTS, musclesNow, pctOf, periodOf, restAndCare, setLifts, shortNames, stuckFor, totals, waistToHeight, weightTrend, worthKnowing, type LiftDay } from './progress';
import { addWorkoutToDate } from './schedule';
import { exerciseId, freshDb, planId } from '../test/helpers';

/** W-34: the numbers behind Progress. A Monday, because that is when the old page was empty. */
const TODAY = '2026-12-21';
const back = (days: number) => addDays(TODAY, -days);
const W = (weightLb: number | null, reps: number | null): SetPart => ({ weightLb, reps, seconds: null });

interface Opts { minutes?: number; effort?: number; plan?: string }
async function train(db: WorkoutDB, date: string, sets: [string, SetPart][], { minutes = 60, effort, plan = 'Push' }: Opts = {}) {
  const s = await startOrResume(db, { date, planId: await planId(db, plan), time: 'morning', plannedTimes: ['morning'], today: TODAY });
  const n = new Map<string, number>();
  for (const [name, part] of sets) {
    n.set(name, (n.get(name) ?? 0) + 1);
    await logSet(db, { sessionId: s, exerciseId: await exerciseId(db, name), planExerciseId: null, setNumber: n.get(name)!, parts: [part], difficulty: effort ?? null });
  }
  await finishSession(db, s);
  await db.sessions.update(s, { timeOverrideMs: minutes * 60_000 });
  return s;
}
const run = (db: WorkoutDB, date: string, minutes: number, miles: number, effort: number | null = null, avgHr: number | null = null) =>
  addCardio(db, date, TODAY, { exerciseId: 'activity-run', seconds: minutes * 60, distanceMi: miles, effort, avgHr });
const three = periodOf('3m', TODAY);

describe('how far back', () => {
  it('ends today, in whole weeks', () => {
    const p = periodOf('4w', TODAY);
    expect(p.buckets).toHaveLength(4);
    expect(p.buckets[3]).toEqual({ from: '2026-12-15', to: TODAY, weeks: 1 });
    expect(p.from).toBe('2026-11-24');
    expect(three.buckets).toHaveLength(13);
    expect(three.from).toBe('2026-09-22');
  });
  it('a long time takes more weeks for each point, never more than 26 points', () => {
    const year = periodOf('1y', TODAY);
    expect(year.buckets).toHaveLength(26);
    expect(year.buckets[25]).toEqual({ from: '2026-12-08', to: TODAY, weeks: 2 });
    const all = periodOf('all', TODAY, '2023-12-21'); // three years
    expect(all.buckets.length).toBeLessThanOrEqual(26);
    expect(all.from <= '2023-12-21').toBe(true);
    // Every day is in exactly one of them.
    all.buckets.slice(1).forEach((b, i) => expect(b.from).toBe(addDays(all.buckets[i].to, 1)));
    // Started seven weeks ago: a year shows those seven, not 45 empty ones.
    expect(periodOf('1y', TODAY, back(48)).buckets.map((b) => b.weeks)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(periodOf('3m', TODAY, back(400)).buckets).toHaveLength(13);
    // New here: still room for a line.
    expect(periodOf('all', TODAY, TODAY).buckets).toHaveLength(4);
    expect(periodOf('all', TODAY, null).buckets).toHaveLength(4);
  });
});

describe('lifts on one graph', () => {
  it('in percent since each one started, by the estimated best for one rep', async () => {
    const db = await freshDb();
    await train(db, back(70), [['Squat', W(200, 1)], ['Bench press', W(100, 1)]]);
    await train(db, back(35), [['Squat', W(210, 1)], ['Squat', W(150, 5)]]);
    await train(db, back(1), [['Squat', W(220, 1)], ['Bench press', W(130, 1)]]);
    const data = await loadProgress(db, TODAY);
    const squat = liftLine(data, three, await exerciseId(db, 'Squat'));
    expect(squat).toMatchObject({ measure: 'e1rm', first: 200, last: 220 });
    expect(squat.pct).toBeCloseTo(10);
    expect(pctOf(squat).filter((v) => v !== null).map((v) => Math.round(v!))).toEqual([0, 5, 10]);
    const bench = liftLine(data, three, await exerciseId(db, 'Bench press'));
    expect(bench.pct).toBeCloseTo(30);
    const avg = averagePct([squat, bench]);
    expect(avg[0]).toBe(0);
    expect(avg[12]).toBeCloseTo(20); // the mean of 10 and 30
    // A lift only counts from the period's own start.
    expect(liftLine(data, periodOf('4w', TODAY), squat.id)).toMatchObject({ first: 220, last: 220, pct: null });
  });

  it('sets of more than 12 reps have no estimate, so the weight itself is followed', async () => {
    const db = await freshDb();
    await train(db, back(20), [['Leg extension', W(100, 15)]]);
    await train(db, back(6), [['Leg extension', W(110, 15)]]);
    expect(liftLine(await loadProgress(db, TODAY), three, await exerciseId(db, 'Leg extension'))).toMatchObject({ measure: 'heaviestLb', first: 100, last: 110 });
  });

  it('bodyweight moves count reps and stay off the graph, unless there is nothing else', async () => {
    const db = await freshDb();
    await train(db, back(20), [['Ab wheel', W(null, 8)]]);
    await train(db, back(6), [['Ab wheel', W(null, 10)]]);
    const abs = liftLine(await loadProgress(db, TODAY), three, await exerciseId(db, 'Ab wheel'));
    expect(abs).toMatchObject({ measure: 'reps', first: 8, last: 10 });
    expect(graphed([abs])).toEqual([abs]);
    await train(db, back(5), [['Squat', W(200, 5)]]);
    const squat = liftLine(await loadProgress(db, TODAY), three, await exerciseId(db, 'Squat'));
    expect(graphed([abs, squat]).map((l) => l.name)).toEqual(['Squat']);
  });

  it('picks one lift for each movement in a fixed order, not whatever was heaviest or newest', async () => {
    const db = await freshDb();
    for (const d of [40, 33, 26]) await train(db, back(d), [['Leg extension', W(300, 5)], ['Squat', W(200, 5)], ['Romanian deadlift', W(180, 5)], ['Barbell row', W(130, 5)], ['Bench press', W(150, 5)], ['Machine fly', W(200, 5)], ['Shoulder press', W(50, 5)], ['Preacher curl', W(60, 5)], ['Hanging leg raise', W(null, 10)]]);
    await train(db, back(1), [['Machine fly', W(210, 5)], ['Wrist curls', W(40, 5)]]);
    await run(db, back(2), 30, 3); // nothing to add weight to
    const data = await loadProgress(db, TODAY);
    const names = (ids: string[]) => ids.map((id) => data.exercises.get(id)!.name);
    expect(names(mainLiftsOf(data))).toEqual(['Squat', 'Bench press', 'Romanian deadlift', 'Barbell row', 'Shoulder press', 'Hanging leg raise']);
    // Your own choice, in your own order, whatever you do most.
    const own = [await exerciseId(db, 'Preacher curl'), await exerciseId(db, 'Squat')];
    await setLifts(db, own);
    expect(liftsShown(await loadProgress(db, TODAY))).toEqual(own);
    // None left: Progress picks again rather than showing nothing.
    await setLifts(db, []);
    expect(names(liftsShown(await loadProgress(db, TODAY)))[0]).toBe('Squat');
    await setLifts(db, [...data.exercises.keys()]);
    expect((await loadProgress(db, TODAY)).chosen).toHaveLength(MOST_LIFTS);
  });

  it('short names fit beside a line and stay apart', () => {
    expect(shortNames(['Squat', 'Bench press', 'Romanian deadlift', 'Barbell row', 'Shoulder press'])).toEqual(['Squat', 'Bench press', 'Deadlift', 'Barbell row', 'Shoulder']);
    const two = shortNames(['Incline dumbbell press', 'Incline barbell press', 'Incline curl', 'Lat pulldown', 'Overhead cable tricep extension']);
    expect(new Set(two).size).toBe(5);
    expect(two[0]).toBe('Incline');
    for (const n of two) expect(n.length).toBeLessThanOrEqual(11);
  });

  it('says a lift is stuck only when you kept at it', () => {
    const day = (ago: number, e1rm: number): LiftDay => ({ date: back(ago), e1rm, heaviestLb: e1rm, reps: 1, seconds: null, sets: 3 });
    expect(stuckFor([day(60, 190), day(43, 200), day(36, 198), day(29, 200), day(8, 199)], TODAY)).toBe(6);
    expect(stuckFor([day(43, 200), day(36, 198), day(29, 200), day(8, 205)], TODAY)).toBeNull(); // better last week
    expect(stuckFor([day(43, 200), day(8, 199)], TODAY)).toBeNull(); // hardly done
    expect(stuckFor([day(80, 200), day(60, 198), day(50, 200), day(40, 199)], TODAY)).toBeNull(); // not trained any more
  });
});

describe('the last 7 days against your usual', () => {
  it('sets by muscle, leaving out weeks away', async () => {
    const db = await freshDb();
    const bench = (n: number) => Array.from({ length: n }, (): [string, SetPart] => ['Bench press', W(135, 5)]);
    await train(db, back(3), bench(3));
    await train(db, back(10), [...bench(8), ['Squat', W(200, 5)]]);
    await train(db, back(24), bench(4)); // nothing in the week between
    const m = musclesNow(await loadProgress(db, TODAY));
    expect(m).toEqual([{ muscle: 'Chest', sets: 3, usual: 6 }, { muscle: 'Quads', sets: 0, usual: 1 }]);
  });
  it('there is no usual after one week', async () => {
    const db = await freshDb();
    await train(db, back(3), [['Bench press', W(135, 5)]]);
    await train(db, back(10), [['Bench press', W(135, 5)]]);
    expect(musclesNow(await loadProgress(db, TODAY))).toEqual([{ muscle: 'Chest', sets: 1, usual: null }]);
  });

  it('a Monday is not empty, and minutes add up to minutes exercised', async () => {
    const db = await freshDb();
    await train(db, back(2), [['Bench press', W(100, 10)]], { minutes: 45 });
    await run(db, back(1), 30, 3);
    await run(db, TODAY, 20, 2);
    const data = await loadProgress(db, TODAY);
    expect(totals(data, { from: back(6), to: TODAY })).toEqual({ workouts: 3, sets: 1, volumeLb: 1000, strengthMin: 45, cardioMin: 50 });
    expect(totals(data, { from: '2026-12-21', to: '2026-12-27' })).toMatchObject({ workouts: 1, strengthMin: 0, cardioMin: 20 });
    // Longer stretches are per 7 days, so they compare with the weekly goal.
    expect(minutesByBucket(data, periodOf('1y', TODAY))[25]).toEqual({ strengthMin: 23, cardioMin: 25 });
  });

  it('workouts done of those planned: sick days and the rest of today are not held against you', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    for (const d of [0, 2, 4, 5]) await addWorkoutToDate(db, back(d), push, 'morning');
    await train(db, back(2), [['Bench press', W(100, 5)]]);
    await setDayKind(db, back(5), 'sick');
    expect(await lastSevenPlan(db, await loadProgress(db, TODAY))).toEqual({ done: 1, planned: 2, more: 0 });
    await train(db, TODAY, [['Bench press', W(100, 5)]]);
    expect(await lastSevenPlan(db, await loadProgress(db, TODAY))).toEqual({ done: 2, planned: 3, more: 0 });
    // One you did on a day with nothing planned comes on top.
    const extra = await train(db, back(1), [['Squat', W(200, 5)]]);
    expect((await db.sessions.get(extra))!.date).toBe(back(1));
    expect(await lastSevenPlan(db, await loadProgress(db, TODAY))).toEqual({ done: 2, planned: 3, more: 1 });
  });
});

describe('cardio', () => {
  it('pace of the easy ones, the longest, heart rate, and each kind', async () => {
    const db = await freshDb();
    await run(db, back(30), 36, 3, 4, 150); // 5 mi an hour
    await run(db, back(16), 20, 3, 9, 180); // hard: 9 mi an hour, not in the easy pace
    await run(db, back(2), 60, 6, 3, 144); // 6 mi an hour
    await addCardio(db, back(1), TODAY, { exerciseId: 'activity-bike', seconds: 7200, distanceMi: 30, effort: null, avgHr: null });
    const data = await loadProgress(db, TODAY);
    expect(cardioKinds(data, three).map((k) => [k.name, k.times, k.seconds, k.distanceMi])).toEqual([['Bike', 1, 7200, 30], ['Run', 3, 6960, 12]]);
    const known = (v: (number | null)[]) => v.filter((x) => x !== null).map((x) => Math.round(x! * 100) / 100);
    const c = cardioInDepth(data, three)!;
    expect(c).toMatchObject({ name: 'Run', easy: true });
    expect(known(c.speed)).toEqual([5, 6]);
    expect(known(c.longest)).toEqual([3, 3, 6]);
    expect(known(c.heart)).toEqual([150, 144]);
  });
  it('without efforts every run counts; without distances there is nothing in depth', async () => {
    const db = await freshDb();
    await addCardio(db, back(1), TODAY, { exerciseId: 'activity-elliptical', seconds: 1800, distanceMi: null, effort: 5, avgHr: null });
    expect(cardioInDepth(await loadProgress(db, TODAY), three)).toBeNull();
    await run(db, back(2), 30, 3);
    expect(cardioInDepth(await loadProgress(db, TODAY), three)).toMatchObject({ name: 'Run', easy: false });
  });
});

describe('body', () => {
  it('weight by its 7-day average, and how fast it moves', async () => {
    const db = await freshDb();
    for (const [d, lb] of [[100, 190], [28, 184], [27, 186], [0, 181]]) await saveEntry(db, 'bodyweight', back(d), lb);
    const t = weightTrend(await loadProgress(db, TODAY), three)!;
    expect(t.points).toHaveLength(3);
    expect([t.startLb, t.nowLb]).toEqual([184, 181]);
    expect(t.perWeekLb).toBeCloseTo(-0.75);
    expect(weightTrend(await loadProgress(db, TODAY), periodOf('4w', TODAY))!.points).toHaveLength(2);
  });
  it('nothing in the period is nothing to draw', async () => {
    const db = await freshDb();
    expect(weightTrend(await loadProgress(db, TODAY), three)).toBeNull();
    await saveEntry(db, 'bodyweight', back(100), 190);
    expect(weightTrend(await loadProgress(db, TODAY), three)).toBeNull();
  });
  it('waist to height, and a lift for your weight', async () => {
    const db = await freshDb();
    await saveEntry(db, 'height', back(400), 70);
    await saveEntry(db, 'waist', back(60), 36.4);
    await saveEntry(db, 'waist', back(3), 34.3);
    await saveEntry(db, 'bodyweight', back(60), 200);
    await saveEntry(db, 'bodyweight', back(3), 180);
    await train(db, back(60), [['Squat', W(200, 1)]]);
    await train(db, back(3), [['Squat', W(270, 1)]]);
    const data = await loadProgress(db, TODAY);
    expect(metricChange(data, three, 'waist')).toEqual({ now: 34.3, was: 36.4, date: back(3) });
    expect(waistToHeight(data, three)!.now).toBeCloseTo(0.49);
    expect(waistToHeight(data, three)!.was).toBeCloseTo(0.52);
    const s = liftForWeight([liftLine(data, three, await exerciseId(db, 'Squat'))], weightTrend(data, three))!;
    expect([s.was, s.now]).toEqual([1, 1.5]);
    expect(metricChange(data, three, 'chest')).toBeNull();
  });
});

describe('recovery', () => {
  it('ratings against your usual', async () => {
    const db = await freshDb();
    for (let w = 1; w <= 6; w++) await saveDayNote(db, back(w * 7), { sleep: 3 });
    await saveDayNote(db, back(1), { sleep: 5 });
    await saveDayNote(db, TODAY, { sleep: 4, energy: 2 });
    const [sleep, energy, sore] = feltOf(await loadProgress(db, TODAY), three);
    expect(sleep.now).toBe(4.5);
    expect(sleep.usual).toEqual({ from: 2.8, to: 3.2 }); // never thinner than can be seen
    expect(against(4.5, sleep.usual!)).toBe('above');
    expect(energy).toMatchObject({ now: 2, usual: null });
    expect(sore).toMatchObject({ rating: 'soreness', now: null });
  });
  it('training load is minutes times effort, lifting and cardio together', async () => {
    const db = await freshDb();
    await train(db, back(2), [['Bench press', W(100, 5)], ['Bench press', W(100, 5)]], { minutes: 60, effort: 8 });
    await run(db, back(1), 30, 3, 4);
    expect(loadOf(await loadProgress(db, TODAY), three)).toMatchObject({ now: 600, usual: null, rated: true });
    // One nobody rated takes your own average.
    await train(db, back(5), [['Bench press', W(100, 5)]], { minutes: 10 });
    expect(loadOf(await loadProgress(db, TODAY), three).now).toBe(680);
  });
  it('rest days, sick days and warm-ups', async () => {
    const db = await freshDb();
    await train(db, back(2), [['Bench press', W(100, 5)]]);
    await run(db, back(2), 30, 3);
    await setDayKind(db, back(20), 'sick');
    await setDayKind(db, back(200), 'sick');
    const c = restAndCare(await loadProgress(db, TODAY), three);
    expect(c).toMatchObject({ restDays: 6, sickDays: 1 });
    // A sick day isn't a rest day.
    await setDayKind(db, back(1), 'sick');
    expect(restAndCare(await loadProgress(db, TODAY), three)).toMatchObject({ restDays: 5, sickDays: 2 });
    // The run was put in afterwards, so it had no warm-up to skip.
    expect(c.warmups.of).toBeLessThanOrEqual(1);
  });
});

describe('worth knowing', () => {
  it('says nothing when there is nothing', async () => {
    const db = await freshDb();
    expect(worthKnowing(await loadProgress(db, TODAY), three, [])).toEqual([]);
  });
  it('a record of one of your lifts comes before a newer one of another', async () => {
    const db = await freshDb();
    for (const [d, lb] of [[20, 100], [6, 110]] as const) await train(db, back(d), [['Squat', W(lb, 5)]]);
    for (const [d, lb] of [[19, 30], [1, 40]] as const) await train(db, back(d), [['Wrist curls', W(lb, 5)]]);
    const data = await loadProgress(db, TODAY);
    const [w] = worthKnowing(data, three, [await exerciseId(db, 'Squat')]);
    expect(w).toMatchObject({ kind: 'record', record: { name: 'Squat', record: 'heaviest', valueLb: 110 } });
  });
  it('a muscle well under its usual sets', async () => {
    const db = await freshDb();
    const many = (name: string, n: number) => Array.from({ length: n }, (): [string, SetPart] => [name, W(100, 5)]);
    for (const w of [1, 2, 3]) await train(db, back(w * 7 + 1), [...many('Leg curl', 8), ...many('Bench press', 8)]);
    await train(db, back(1), [...many('Leg curl', 2), ...many('Bench press', 8)]);
    await train(db, back(3), many('Bench press', 1));
    expect(worthKnowing(await loadProgress(db, TODAY), three, [])).toContainEqual({ kind: 'muscle', muscle: 'Hamstrings', sets: 2, usual: 8 });
  });
});

describe('the Add button, any day', () => {
  it('a run today is a finished workout on the calendar, and can be taken back', async () => {
    const db = await freshDb();
    const id = await run(db, TODAY, 30, 3.1, 4, 150);
    expect(await db.sessions.get(id)).toMatchObject({ planName: 'Run', date: TODAY, warmupMoves: [], cooldownMoves: [] });
    const day = await dayInfo(db, TODAY, TODAY);
    expect(day.workouts).toHaveLength(1);
    expect(day.workouts[0]).toMatchObject({ name: 'Run', state: 'done', ms: 30 * 60_000 });
    await discardSession(db, id);
    expect((await dayInfo(db, TODAY, TODAY)).workouts).toHaveLength(0);
  });
  it('a run on an earlier day keeps its time and the rest of that day', async () => {
    const db = await freshDb();
    await addWorkoutToDate(db, back(3), await planId(db, 'Push'), 'morning');
    await run(db, back(3), 42, 4);
    const day = await dayInfo(db, back(3), TODAY);
    expect(day.workouts.map((w) => [w.name, w.state])).toEqual([['Push', 'planned'], ['Run', 'done']]);
    expect(day.workouts[1].ms).toBe(42 * 60_000);
  });
  it('a mistake leaves nothing behind', async () => {
    const db = await freshDb();
    await expect(run(db, TODAY, 30, 3, 4, 999)).rejects.toThrow('heart rate');
    await expect(run(db, TODAY, 0, 3)).rejects.toThrow('minutes');
    await expect(run(db, addDays(TODAY, 1), 30, 3)).rejects.toThrow('still to come');
    expect(await db.sessions.count()).toBe(0);
    expect((await dayInfo(db, TODAY, TODAY)).workouts).toHaveLength(0);
  });
  it('a workout on an earlier day uses the one planned, and only adds one when there is none', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    await addWorkoutToDate(db, back(3), push, 'evening');
    const a = await openOn(db, back(3), TODAY, push);
    expect(await db.sessions.get(a)).toMatchObject({ time: 'evening', loggedLater: true });
    expect((await dayInfo(db, back(3), TODAY)).workouts).toHaveLength(1);
    const b = await openOn(db, back(3), TODAY, push);
    expect(b).not.toBe(a);
    expect((await dayInfo(db, back(3), TODAY)).workouts).toHaveLength(2);
    const empty = await openOn(db, back(4), TODAY, null);
    expect(await db.sessions.get(empty)).toMatchObject({ date: back(4), loggedLater: true });
    await expect(openOn(db, addDays(TODAY, 2), TODAY, push)).rejects.toThrow('still to come');
  });
  it('offers what you do most lately first', async () => {
    const db = await freshDb();
    expect((await activityChoices(db)).slice(0, 3).map((e) => e.name)).toEqual(['Run', 'Walk', 'Bike']);
    const s = await startOrResume(db, { date: back(2), planId: await planId(db, 'Push'), time: 'morning', plannedTimes: ['morning'] });
    await logActivity(db, { sessionId: s, exerciseId: 'activity-swim', planExerciseId: null, seconds: 1200, distanceMi: null });
    expect((await activityChoices(db))[0].name).toBe('Swim');
  });
});
