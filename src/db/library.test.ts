import { describe, expect, it } from 'vitest';
import { LEVEL_NAME, LIBRARY, libraryByName, libraryEntry, PATHS, pathsOf, startingTargets, isSkill } from './exerciseData';
import { goalOf, notMine, placeOnPath, takeExercise } from './library';
import { SEED_EXERCISES } from './seedData';
import { BUILT_IN_ACTIVITIES } from './activityData';
import { createExercise, setArchived } from './exercises';
import { logSet, startOrResume } from './logging';
import { exerciseId, freshDb, planId } from '../test/helpers';

/** The exercise library and the skill paths (W-33). */
describe('what is in it', () => {
  it('each exercise once, with a level and a plain sentence on how to do it', () => {
    expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
    expect(new Set(LIBRARY.map((e) => e.name.toLowerCase())).size).toBe(LIBRARY.length);
    const builtIn = new Set(BUILT_IN_ACTIVITIES.map((a) => a.name.toLowerCase()));
    for (const e of LIBRARY) {
      expect(e.id, e.name).toMatch(/^lib-[a-z0-9-]+$/);
      expect(LEVEL_NAME[e.level], e.name).toBeTruthy();
      expect(e.how, e.name).toMatch(/^[A-Z0-9].{9,140}[.]$/);
      expect(e.how, e.name).not.toMatch(/·|—|–/);
      expect(builtIn.has(e.name.toLowerCase()), e.name).toBe(false);
      if (e.kind === 'activity') expect(e.met, e.name).toBeGreaterThan(1);
    }
  });
  it('goes well past the basics', () => {
    const own = LIBRARY.filter((e) => ['Bodyweight', 'Rings', 'Ab wheel', 'Band'].includes(e.equipment));
    expect(own.length).toBeGreaterThan(110);
    expect(own.filter((e) => e.level === 3).length).toBeGreaterThan(45);
    for (const n of ['Full planche', 'Front lever', 'Back lever', 'One-arm pull-up', 'Ring muscle-up', 'Human flag', 'Manna', '90-degree push-up', 'One-arm handstand', 'Dragon pistol squat', 'Middle split']) expect(libraryByName(n), n).toBeDefined();
  });
  it('the exercises you already had are described in it, measured the same way', () => {
    for (const s of SEED_EXERCISES) expect(libraryEntry({ id: 'any', name: s.name }), s.name).toMatchObject({ muscleGroup: s.muscleGroup, equipment: s.equipment, kind: s.kind });
  });
});

describe('the paths', () => {
  it('every step is an exercise in the library, never easier than the one two before it, with a goal to reach', () => {
    for (const p of PATHS) {
      expect(p.steps.length, p.name).toBeGreaterThanOrEqual(5);
      p.steps.forEach(([name, goal], i) => {
        const e = libraryByName(name);
        expect(e, `${p.name}: ${name}`).toBeDefined();
        const last = i === p.steps.length - 1;
        expect(goalOf(goal) === null, `${p.name}: ${name}`).toBe(last);
        if (!last) expect('seconds' in goalOf(goal)!, `${p.name}: ${name}`).toBe(e!.kind === 'timed');
        if (i > 1) expect(e!.level, `${p.name}: ${name}`).toBeGreaterThanOrEqual(libraryByName(p.steps[i - 2][0])!.level - 1);
      });
      // The first step is within reach, or its own path leads there.
      expect(libraryByName(p.steps[0][0])!.level, p.name).toBeLessThan(3);
      expect(libraryByName(p.steps[p.steps.length - 1][0])!.level, p.name).toBeGreaterThanOrEqual(2);
    }
    expect(pathsOf('pull-up').map((x) => x.path.id)).toEqual(['pull-up', 'muscle-up', 'front-lever']);
    expect(pathsOf('Bench press')).toEqual([]);
  });
  it('knows a skill from plain strength', () => {
    for (const n of ['Tuck planche', 'Handstand', 'L-sit', 'Bar muscle-up', 'Skin the cat', 'Human flag', 'Elbow lever']) expect(isSkill(n), n).toBe(true);
    for (const n of ['Pull-up', 'Dip', 'Push-up', 'Side plank', 'Bench press', 'Hanging leg raise']) expect(isSkill(n), n).toBe(false);
  });
  it('shows where you are: the step after the last goal you met', async () => {
    const db = await freshDb();
    const path = PATHS.find((p) => p.id === 'front-lever')!;
    expect(await placeOnPath(db, path)).toMatchObject({ now: 0 });
    const lever = await takeExercise(db, 'lib-tuck-front-lever');
    const s = await startOrResume(db, { date: '2026-12-28', planId: await planId(db, 'Pull'), time: 'morning' });
    const hold = (setNumber: number, seconds: number) => logSet(db, { sessionId: s, exerciseId: lever, planExerciseId: null, setNumber, parts: [{ weightLb: null, reps: null, seconds }] });
    await hold(1, 9);
    let at = await placeOnPath(db, path);
    expect([at.now, [...at.tried], at.ids[1]]).toEqual([0, [1], lever]);
    await hold(2, 15); // the steps before it go without saying
    at = await placeOnPath(db, path);
    expect(at.now).toBe(2);
    const rows = await takeExercise(db, 'lib-tuck-front-lever-row');
    const row = (setNumber: number, reps: number) => logSet(db, { sessionId: s, exerciseId: rows, planExerciseId: null, setNumber, parts: [{ weightLb: null, reps, seconds: null }] });
    await row(1, 8);
    await row(2, 8);
    expect((await placeOnPath(db, path)).now).toBe(2);
    await row(3, 9);
    expect((await placeOnPath(db, path)).now).toBe(3);
  });
  it('reads its goals', () => {
    expect(goalOf('3 × 8 a side')).toEqual({ sets: 3, reps: 8 });
    expect(goalOf('3 × 5, 5 s down')).toEqual({ sets: 3, reps: 5 });
    expect(goalOf('30 s a side')).toEqual({ seconds: 30 });
    expect(goalOf('')).toBeNull();
  });
});

describe('using one', () => {
  it('it joins yours, once, and leaves the library list', async () => {
    const db = await freshDb();
    const before = notMine(await db.exercises.toArray()).length;
    const id = await takeExercise(db, 'lib-front-lever');
    expect(await takeExercise(db, 'lib-front-lever')).toBe(id);
    expect(await db.exercises.get(id)).toEqual({ id: 'lib-front-lever', name: 'Front lever', muscleGroup: 'Back', equipment: 'Bodyweight', kind: 'timed', archived: false });
    expect(notMine(await db.exercises.toArray())).toHaveLength(before - 1);
    await takeExercise(db, 'lib-rucking');
    expect(await db.exercises.get('lib-rucking')).toMatchObject({ kind: 'activity', hasDistance: true, met: 7 });
    await expect(takeExercise(db, 'nothing')).rejects.toThrow('no longer exists');
  });
  it('one you already have by that name is used, history and all; an archived one comes back', async () => {
    const db = await freshDb();
    const bench = await exerciseId(db, 'Bench press');
    expect(await takeExercise(db, 'lib-bench-press')).toBe(bench);
    const mine = await createExercise(db, { name: 'pistol  SQUAT', muscleGroup: 'Legs', equipment: '', kind: 'bodyweight' });
    expect(notMine(await db.exercises.toArray()).some((c) => c.id === 'lib-pistol-squat')).toBe(false);
    await setArchived(db, mine, true);
    expect(notMine(await db.exercises.toArray()).some((c) => c.id === 'lib-pistol-squat')).toBe(true);
    expect(await takeExercise(db, 'lib-pistol-squat')).toBe(mine);
    expect((await db.exercises.get(mine))?.archived).toBe(false);
  });
  it('starts with sets that suit it: short holds for a hard skill, long ones for a plank', () => {
    const t = (name: string) => startingTargets(libraryByName(name)!);
    expect(t('Full planche')).toEqual({ targetSets: 4, repMin: 5, repMax: 10 });
    expect(t('Plank')).toEqual({ targetSets: 3, repMin: 30, repMax: 60 });
    expect(t('One-arm pull-up')).toEqual({ targetSets: 4, repMin: 3, repMax: 5 });
    expect(t('Bench press')).toBeUndefined();
    expect(startingTargets({ id: 'x', name: 'My own hold', kind: 'timed' })).toEqual({ targetSets: 3, repMin: 30, repMax: 60 });
  });
});
