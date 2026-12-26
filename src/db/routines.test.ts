import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { WorkoutDB, type Focus, type Plan } from './db';
import { AREAS, MOVES } from './moveData';
import { PRESET_ROUTINES } from './routineData';
import { FOCUS_NAME, FOCUSES, focusOf, NEAREST, type FocusEntry } from './focus';
import { bestFit, focusOfEntries, kindOf, routineDone, sessionRoutine, setFitsByItself, setSessionRoutine, tickMove, toggleMove } from './routines';
import { addExtraExercise, finishSession, logSet, startOrResume, swapForSession, topUpRoutines } from './logging';
import { addMove, checkMove, createWarmup, deleteWarmup, duplicateWarmup, moveAmount, plansUsingWarmup, setPlanRoutine, setWarmupFits, setWarmupRest } from './warmups';
import { addEntry, createPlan, getEntries, removeEntry } from './plans';
import { startNow } from './startNow';
import { backupParts, exportData, readBackup, restoreBackup } from './backup';
import { ensureSeeded } from './seed';
import { exerciseId, freshDb, planId } from '../test/helpers';
import { routineSeconds } from '../routine';
import { takeExercise } from './library';

/** Warm-ups and cool-downs that fit the day (W-33). */
const DAY = '2026-12-28';
const start = async (db: WorkoutDB, plan: string, date = DAY) => (await db.sessions.get(await startOrResume(db, { date, planId: plan, time: 'morning' })))!;
const ex = (name: string, muscleGroup: string, equipment = 'Barbell', kind: FocusEntry['kind'] = 'weight', sets = 3): FocusEntry => ({ name, muscleGroup, equipment, kind, sets });

describe('the moves and the ready-made routines', () => {
  it('every move has one dose, a place, and a plain sentence on how to do it', () => {
    expect(new Set(MOVES.map((m) => m.id)).size).toBe(MOVES.length);
    expect(new Set(MOVES.map((m) => `${m.use} ${m.name.toLowerCase()}`)).size).toBe(MOVES.length);
    for (const m of MOVES) {
      expect(() => checkMove(m), m.name).not.toThrow();
      expect(AREAS, m.name).toContain(m.area);
      expect(m.how, m.name).toMatch(/^[A-Z].{12,140}[.]$/);
      expect(m.how, m.name).not.toMatch(/·|—|–/);
    }
  });
  it('warms up without long holds: nothing held longer than 30 seconds in one place before training', () => {
    const cardio = new Set(['easy-cardio', 'easy-walk', 'jumping-jacks', 'march', 'jump-rope', 'shadow-boxing', 'roll-upper-back']);
    for (const m of MOVES.filter((x) => x.use === 'ready' && x.seconds !== null && !cardio.has(x.id))) expect(m.seconds, m.name).toBeLessThanOrEqual(30);
    for (const w of PRESET_ROUTINES.filter((r) => r.kind === 'warmup')) {
      for (const m of w.moves) expect(MOVES.find((x) => x.id === m.moveId)?.use, `${w.name}: ${m.name}`).toBe('ready');
    }
  });
  it('a warm-up takes 4 to 9 minutes, a cool-down 3 to 9, a session on its own 5 to 20; the quick ones under 4', () => {
    for (const w of PRESET_ROUTINES) {
      const min = routineSeconds(w) / 60;
      const [lo, hi] = w.id.endsWith('quick') ? [1.5, 4] : w.kind === 'stretch' ? [5, 20] : w.kind === 'cooldown' ? [3, 9.5] : [4, 9.5];
      expect(min, w.name).toBeGreaterThanOrEqual(lo);
      expect(min, w.name).toBeLessThanOrEqual(hi);
    }
  });
  it('there is one warm-up and one cool-down for every kind of day, and they differ', () => {
    for (const part of ['warmup', 'cooldown'] as const) {
      const of = FOCUSES.map((f) => PRESET_ROUTINES.filter((w) => w.kind === part && w.fits === f));
      expect(of.every((l) => l.length === 1), part).toBe(true);
      expect(new Set(of.map(([w]) => w.moves.map((m) => m.name).join())).size).toBe(FOCUSES.length);
    }
    expect(new Set(PRESET_ROUTINES.map((w) => w.id)).size).toBe(PRESET_ROUTINES.length);
  });
});

describe('what a day trains', () => {
  it("Taylor's own seven workouts", async () => {
    const db = await freshDb();
    const want: Record<string, Focus> = {
      Push: 'push', Pull: 'pull', 'Legs & Abs': 'legs', 'Chest, Back, Arms': 'upper', 'Shoulders & Legs': 'whole',
      'Calisthenics (general)': 'calisthenics', 'Kettlebell (general)': 'kettlebell',
    };
    for (const [name, focus] of Object.entries(want)) expect(await focusOfEntries(db, await getEntries(db, await planId(db, name))), name).toBe(focus);
  });
  it('others people have', () => {
    const cases: [string, FocusEntry[], Focus | null][] = [
      ['nothing', [], null],
      ['a run', [ex('Running', 'Cardio', '', 'activity', 1)], 'cardio'],
      ['a run after lifting legs', [ex('Squat', 'Quads'), ex('Running', 'Cardio', '', 'activity', 1)], 'legs'],
      ['arms', [ex('Curl', 'Biceps'), ex('Pushdown', 'Triceps')], 'upper'],
      ['glutes', [ex('Hip thrust', 'Glutes'), ex('Hip abduction', 'Glutes'), ex('Plank', 'Abs', 'Bodyweight', 'timed')], 'legs'],
      ['bodyweight basics', [ex('Push-up', 'Chest', 'Bodyweight', 'bodyweight'), ex('Pull-up', 'Back', 'Bodyweight', 'bodyweight'), ex('Pistol squat', 'Quads', 'Bodyweight', 'bodyweight')], 'calisthenics'],
      ['skills', [ex('Tuck planche', 'Shoulders', 'Bodyweight', 'timed'), ex('Pull-up', 'Back', 'Bodyweight', 'bodyweight'), ex('Dip', 'Chest', 'Bodyweight', 'bodyweight')], 'skills'],
      ['pull day with rear delts', [ex('Row', 'Back'), ex('Rear delt fly', 'Shoulders', 'Machine'), ex('Face pulls', 'Shoulders', 'Cable'), ex('Curl', 'Biceps')], 'pull'],
      ['kettlebell', [ex('Kettlebell swing', 'Glutes', 'Kettlebell'), ex('Kettlebell press', 'Shoulders', 'Kettlebell'), ex('Plank', 'Abs', 'Bodyweight', 'timed', 1)], 'kettlebell'],
      ['olympic lifts', [ex('Power clean', 'Full body'), ex('Thruster', 'Full body'), ex('Front squat', 'Quads')], 'whole'],
      ['only abs', [ex('Cable crunch', 'Abs', 'Cable')], 'whole'],
      ['a muscle group of your own', [ex('Neck curl', 'Neck', 'Plate')], 'whole'],
    ];
    for (const [what, list, focus] of cases) expect(focusOf(list), what).toBe(focus);
  });
  it('every focus has a name and somewhere to turn', () => {
    for (const f of FOCUSES) {
      expect(FOCUS_NAME[f]).toMatch(/days$/);
      expect(NEAREST[f][0]).toBe(f);
    }
  });
});

describe('a workout starts with the ones that fit', () => {
  it('each of the main workouts, with nothing chosen', async () => {
    const db = await freshDb();
    const got: string[][] = [];
    for (const name of ['Push', 'Pull', 'Legs & Abs', 'Chest, Back, Arms', 'Shoulders & Legs']) {
      const s = await start(db, await planId(db, name));
      got.push([s.warmupName!, s.cooldownName!]);
      expect(s.warmupMoves!.length).toBeGreaterThan(5);
    }
    expect(got).toEqual([
      ['Push warm-up', 'Push cool-down'],
      ['Pull warm-up', 'Pull cool-down'],
      ['Leg warm-up', 'Leg cool-down'],
      ['Upper-body warm-up', 'Upper-body cool-down'],
      ['Whole-body warm-up', 'Whole-body cool-down'],
    ]);
  });
  it('none when you chose none, and none at all with the setting off, but what you picked still comes', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    await setPlanRoutine(db, push, 'warmup', null);
    let s = await start(db, push);
    expect([s.warmupMoves, s.cooldownName]).toEqual([[], 'Push cool-down']);
    await setFitsByItself(db, false);
    const pull = await planId(db, 'Pull');
    s = await start(db, pull);
    expect([s.warmupMoves, s.cooldownMoves]).toEqual([[], []]);
    await setPlanRoutine(db, pull, 'cooldown', 'cooldown-quick');
    await topUpRoutines(db, s.id);
    expect((await db.sessions.get(s.id))?.cooldownName).toBe('Quick cool-down');
    await setPlanRoutine(db, pull, 'cooldown', undefined);
    expect('cooldownId' in (await db.plans.get(pull))!).toBe(false);
  });
  it('a routine of your own can take over a kind of day; deleting it gives the nearest one that fits', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const w = await createWarmup(db, 'My shoulders');
    await addMove(db, w, { name: 'Band work', reps: 20, seconds: null });
    await setWarmupFits(db, w, 'push');
    expect((await db.warmups.get('warmup-push'))?.fits).toBeUndefined();
    expect((await db.warmups.get('cooldown-push'))?.fits).toBe('push'); // the other kind keeps its own
    expect((await start(db, push)).warmupName).toBe('My shoulders');
    await deleteWarmup(db, w);
    expect((await start(db, push, '2026-12-29')).warmupName).toBe('Upper-body warm-up');
  });
  it('an empty one never comes up by itself', () => {
    expect(bestFit([{ id: 'a', name: 'A', moves: [], fits: 'push' }], 'warmup', 'push')).toBeUndefined();
    expect(bestFit(PRESET_ROUTINES, 'warmup', null)).toBeUndefined();
  });
  it('a workout filled in for an earlier day gets only what was picked by hand', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const id = await startOrResume(db, { date: '2026-12-01', planId: push, time: 'morning', today: DAY });
    await topUpRoutines(db, id);
    expect([(await db.sessions.get(id))?.warmupMoves, (await db.sessions.get(id))?.cooldownMoves]).toEqual([[], []]);
  });
  it('the day changed: its warm-up changes with it until you begin it', async () => {
    const db = await freshDb();
    const plan = await createPlan(db, 'Mixed');
    await addEntry(db, plan, await exerciseId(db, 'Bench press'));
    const s = await start(db, plan);
    expect(s.warmupName).toBe('Push warm-up');
    for (const e of await getEntries(db, plan)) await removeEntry(db, e.id);
    await addEntry(db, plan, await exerciseId(db, 'Leg press'));
    await topUpRoutines(db, s.id);
    expect((await db.sessions.get(s.id))?.warmupName).toBe('Leg warm-up');
    await toggleMove(db, s.id, 'warmup', 0);
    await addEntry(db, plan, await exerciseId(db, 'Lat pulldown'));
    await addEntry(db, plan, await exerciseId(db, 'Machine row'));
    await topUpRoutines(db, s.id);
    const now = (await db.sessions.get(s.id))!;
    expect([now.warmupName, now.warmupChecked, now.cooldownName]).toEqual(['Leg warm-up', [0], 'Whole-body cool-down']);
  });
  it('made up on the spot: no warm-up is sprung on you, and the cool-down fits what you added or swapped in', async () => {
    const db = await freshDb();
    const id = await startNow(db, DAY, null);
    await topUpRoutines(db, id);
    expect((await db.sessions.get(id))?.cooldownMoves).toEqual([]);
    const slot = await addExtraExercise(db, id, await exerciseId(db, 'Leg press'));
    await topUpRoutines(db, id);
    let s = (await db.sessions.get(id))!;
    expect([s.warmupMoves, s.cooldownName]).toEqual([[], 'Leg cool-down']);
    await swapForSession(db, id, s.extraEntries!.find((e) => e.id === slot)!, await exerciseId(db, 'Bench press'));
    await topUpRoutines(db, id);
    s = (await db.sessions.get(id))!;
    expect(s.cooldownName).toBe('Push cool-down');
  });
});

describe('in a workout', () => {
  it('moves are ticked and unticked, warm-up and cool-down apart; nothing reaches your history', async () => {
    const db = await freshDb();
    const s = await start(db, await planId(db, 'Push'));
    await tickMove(db, s.id, 'cooldown', 0);
    await tickMove(db, s.id, 'cooldown', 0);
    await toggleMove(db, s.id, 'warmup', 2);
    let now = (await db.sessions.get(s.id))!;
    expect([now.warmupChecked, now.cooldownChecked]).toEqual([[2], [0]]);
    await tickMove(db, s.id, 'cooldown', 0, false);
    now = (await db.sessions.get(s.id))!;
    expect(routineDone(sessionRoutine(now, 'cooldown'))).toBe(0);
    expect(await db.setLogs.count()).toBe(0);
  });
  it('another one, or none, for today only', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const s = await start(db, push);
    await setSessionRoutine(db, s.id, 'warmup', 'warmup-quick');
    await setSessionRoutine(db, s.id, 'cooldown', null);
    await topUpRoutines(db, s.id);
    const now = (await db.sessions.get(s.id))!;
    expect([now.warmupName, now.cooldownMoves]).toEqual(['Quick warm-up', []]);
    expect((await start(db, push, '2026-12-29')).warmupName).toBe('Push warm-up');
    await expect(setSessionRoutine(db, s.id, 'warmup', 'gone')).rejects.toThrow('no longer exists');
  });
  it('a finished workout keeps what it had', async () => {
    const db = await freshDb();
    const push = await planId(db, 'Push');
    const s = await start(db, push);
    const [e] = await getEntries(db, push);
    await logSet(db, { sessionId: s.id, exerciseId: e.exerciseId, planExerciseId: e.id, setNumber: 1, parts: [{ weightLb: 100, reps: 5, seconds: null }] });
    await finishSession(db, s.id);
    const before = await db.sessions.get(s.id);
    await setPlanRoutine(db, push, 'cooldown', 'cooldown-legs');
    await topUpRoutines(db, s.id);
    expect(await db.sessions.get(s.id)).toEqual(before);
  });
});

describe('changing routines', () => {
  it('a copy is yours to change and takes over nothing', async () => {
    const db = await freshDb();
    const id = await duplicateWarmup(db, 'cooldown-legs');
    const again = await duplicateWarmup(db, id);
    const [a, b] = [(await db.warmups.get(id))!, (await db.warmups.get(again))!];
    expect([a.name, b.name, a.fits, kindOf(a)]).toEqual(['Leg cool-down (copy)', 'Leg cool-down (copy 2)', undefined, 'cooldown']);
    expect(a.moves).toEqual((await db.warmups.get('cooldown-legs'))!.moves);
  });
  it('rest between moves, each side, and where it is used', async () => {
    const db = await freshDb();
    await setWarmupRest(db, 'stretch-hips', 15);
    expect((await db.warmups.get('stretch-hips'))?.restSeconds).toBe(15);
    await setWarmupRest(db, 'stretch-hips', 0);
    expect((await db.warmups.get('stretch-hips'))?.restSeconds).toBeUndefined();
    await expect(setWarmupRest(db, 'stretch-hips', -1)).rejects.toThrow('rest');
    expect(moveAmount({ name: 'x', reps: 8, seconds: null, eachSide: true })).toBe('8 each side');
    expect(moveAmount({ name: 'x', reps: null, seconds: 90, eachSide: true })).toBe('1 min 30 s each side');
    await setPlanRoutine(db, await planId(db, 'Push'), 'cooldown', 'cooldown-quick');
    expect(await plansUsingWarmup(db, 'cooldown-quick')).toEqual(['Push']);
  });
});

describe('arrives on the phone without losing anything', () => {
  const v8 = async (fill: (db: WorkoutDB) => Promise<unknown>) => {
    const name = `v8-${Math.random()}`;
    const old = new WorkoutDB(name, 8);
    await old.open();
    await old.warmups.bulkAdd([
      { id: 'warmup-calisthenics', name: 'Calisthenics warm-up', moves: [{ name: 'Arm circles', reps: null, seconds: 30 }, { name: 'Leg swings (each side)', reps: 10, seconds: null }, { name: 'Cat-cow', reps: 8, seconds: null }, { name: 'Inchworms', reps: 5, seconds: null }, { name: 'Bodyweight squats', reps: 10, seconds: null }, { name: 'Scapular push-ups', reps: 10, seconds: null }, { name: 'Glute bridges', reps: 10, seconds: null }] },
      { id: 'warmup-kettlebell', name: 'Kettlebell warm-up', moves: [{ name: 'My own first move', reps: 3, seconds: null }] },
    ]);
    await fill(old);
    old.close();
    const db = new WorkoutDB(name);
    await db.open();
    return { db, done: async () => { db.close(); await Dexie.delete(name); } };
  };

  it('adds what is new once, leaves what you changed or picked, and turns "none yet" into "the one that fits"', async () => {
    const plans: Plan[] = [
      { id: 'never', name: 'Never set', notes: '' },
      { id: 'copied', name: 'Copied', notes: '', warmupId: null },
      { id: 'picked', name: 'Picked', notes: '', warmupId: 'mine' },
      { id: 'date', name: 'One date', notes: '', hidden: true, sourcePlanId: 'picked', warmupId: null, warmupChosen: true },
    ];
    const { db, done } = await v8(async (old) => {
      await old.plans.bulkAdd(plans);
      await old.warmups.add({ id: 'mine', name: 'push  Warm-up', moves: [{ name: 'Mine', reps: 1, seconds: null }] });
    });
    const at = async (id: string) => (await db.plans.get(id))!;
    expect(['warmupId' in (await at('never')), 'warmupId' in (await at('copied')), (await at('picked')).warmupId, (await at('date')).warmupId]).toEqual([false, false, 'mine', null]);
    // Yours by the same name stays, and the ready-made one is not added beside it.
    expect(await db.warmups.get('warmup-push')).toBeUndefined();
    expect((await db.warmups.get('mine'))?.moves).toHaveLength(1);
    // Untouched since W-27: the new version. Changed by you: yours, now for kettlebell days.
    expect((await db.warmups.get('warmup-calisthenics'))?.moves).toHaveLength(11);
    expect(await db.warmups.get('warmup-kettlebell')).toMatchObject({ moves: [{ name: 'My own first move' }], kind: 'warmup', fits: 'kettlebell' });
    expect(await db.warmups.count()).toBe(PRESET_ROUTINES.length); // one fewer ready-made, one of yours
    await done();
  });

  it('nothing comes back after you delete it, and a new install has each once', async () => {
    const db = await freshDb();
    expect(await db.warmups.count()).toBe(PRESET_ROUTINES.length);
    await deleteWarmup(db, 'stretch-hips');
    await ensureSeeded(db);
    expect(await db.warmups.count()).toBe(PRESET_ROUTINES.length - 1);
  });

  it('a backup from version 8 restores and gains them; a new one restores exactly', async () => {
    const db = await freshDb();
    await setWarmupRest(db, 'cooldown-legs', 10);
    const s = await start(db, await planId(db, 'Push'));
    await tickMove(db, s.id, 'cooldown', 1);
    const file = backupParts(await exportData(db)).join('');
    const same = await freshDb({ seed: false });
    await restoreBackup(same, readBackup(file, same.verno).backup);
    for (const t of ['warmups', 'plans', 'sessions'] as const) expect(await same.table(t).toArray()).toEqual(await db.table(t).toArray());

    const old = JSON.parse(file);
    old.dataVersion = 8;
    old.tables.warmups = old.tables.warmups.filter((w: { id: string }) => !w.id.includes('-'));
    old.tables.plans.forEach((p: Plan) => { p.warmupId = null; });
    const from8 = await freshDb({ seed: false });
    await restoreBackup(from8, readBackup(JSON.stringify(old), from8.verno).backup);
    expect(await from8.warmups.count()).toBe(PRESET_ROUTINES.length);
    expect((await start(from8, await planId(from8, 'Pull'), '2026-12-30')).warmupName).toBe('Pull warm-up');
  });

  it('exercises from the library count toward the focus as any other', async () => {
    const db = await freshDb();
    const plan = await createPlan(db, 'Levers');
    for (const id of ['lib-tuck-front-lever', 'lib-planche-lean', 'lib-pull-up']) await addEntry(db, plan, await takeExercise(db, id));
    expect((await start(db, plan)).warmupName).toBe('Skills warm-up');
  });
});
