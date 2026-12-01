import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { WorkoutDB } from './db';
import { ensureSeeded } from './seed';
import { finishSession, logSet, startOrResume } from './logging';
import { backupParts, exportData, readBackup, restoreBackup } from './backup';
import { countedMs } from './timing';
import { freshDb } from '../test/helpers';

/** General calisthenics and kettlebell sessions by duration (W-27, R-18.1 to R-18.4). */

const MIN = 60_000;
const names = async (db: WorkoutDB) => ({
  plans: (await db.plans.toArray()).map((p) => p.name),
  warmups: (await db.warmups.toArray()).map((w) => w.name),
  exercises: (await db.exercises.toArray()).map((e) => e.name),
});
const count = (list: string[], name: string) => list.filter((n) => n.toLowerCase() === name.toLowerCase()).length;

describe('General activities (R-18.1)', () => {
  it('Calisthenics and Kettlebell are built-in activities logged by duration, no distance', async () => {
    const db = await freshDb();
    expect(await db.exercises.get('activity-calisthenics')).toMatchObject({ name: 'Calisthenics', kind: 'activity', hasDistance: false, met: 8.0, archived: false });
    expect(await db.exercises.get('activity-kettlebell')).toMatchObject({ name: 'Kettlebell', kind: 'activity', hasDistance: false, met: 9.8, archived: false });
  });

  it('a logged general session counts its typed-in minutes', async () => {
    const db = await freshDb();
    const id = await startOrResume(db, { date: '2026-12-01', planId: 'plan-general-kettlebell', time: 'morning' });
    await logSet(db, { sessionId: id, exerciseId: 'activity-kettlebell', planExerciseId: 'plan-general-kettlebell-1', setNumber: 1, parts: [{ weightLb: null, reps: null, seconds: 30 * 60 }] });
    await finishSession(db, id);
    const s = (await db.sessions.get(id))!;
    const logs = await db.setLogs.where('sessionId').equals(id).toArray();
    expect(countedMs(s, logs, (x) => (x === 'activity-kettlebell' ? 'activity' : 'weight'))).toBe(30 * MIN);
  });
});

describe('Ready-made workouts and warm-ups (R-18.2, R-18.3)', () => {
  it('a new install has both general workouts, each one activity with a 30-minute target', async () => {
    const db = await freshDb();
    for (const [planId, name, activity] of [
      ['plan-general-calisthenics', 'Calisthenics (general)', 'activity-calisthenics'],
      ['plan-general-kettlebell', 'Kettlebell (general)', 'activity-kettlebell'],
    ]) {
      expect(await db.plans.get(planId)).toMatchObject({ name });
      const entries = await db.planExercises.where('planId').equals(planId).toArray();
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({ exerciseId: activity, targetSets: 1, repMin: 30, repMax: 30 });
    }
  });

  it('a new install has both warm-ups with the moves in answer 4', async () => {
    const db = await freshDb();
    const cal = (await db.warmups.get('warmup-calisthenics'))!;
    const kb = (await db.warmups.get('warmup-kettlebell'))!;
    expect(cal.name).toBe('Calisthenics warm-up');
    expect(cal.moves.map((m) => [m.name, m.reps ?? `${m.seconds} s`])).toEqual([
      ['Arm circles', '30 s'], ['Leg swings (each side)', 10], ['Cat-cow', 8], ['Inchworms', 5],
      ['Bodyweight squats', 10], ['Scapular push-ups', 10], ['Glute bridges', 10],
    ]);
    expect(kb.name).toBe('Kettlebell warm-up');
    expect(kb.moves.map((m) => [m.name, m.reps ?? `${m.seconds} s`])).toEqual([
      ['Arm circles', '30 s'], ['Hip hinges (no weight)', 10], ['Halos (each way)', 5],
      ['Goblet squats (light)', 8], ['Deadlifts (light)', 8], ['Swings (light)', 10],
    ]);
  });
});

describe('Arrives on the phone without losing anything (R-18.4)', () => {
  it('existing data gets everything through the upgrade; your same-named items are left alone', async () => {
    const name = `v7-${Date.now()}`;
    const old = new WorkoutDB(name, 7);
    await old.open();
    await old.plans.add({ id: 'mine', name: 'kettlebell (general)', notes: 'my own' });
    await old.warmups.add({ id: 'my-warmup', name: 'Calisthenics Warm-up', moves: [] });
    old.close();
    const db = new WorkoutDB(name);
    await db.open();
    const n = await names(db);
    expect(count(n.plans, 'Kettlebell (general)')).toBe(1);
    expect((await db.plans.get('mine'))?.notes).toBe('my own');
    expect(await db.plans.get('plan-general-kettlebell')).toBeUndefined();
    expect(await db.plans.get('plan-general-calisthenics')).toBeDefined();
    expect(count(n.warmups, 'Calisthenics warm-up')).toBe(1);
    expect((await db.warmups.get('my-warmup'))?.moves).toEqual([]);
    expect(await db.warmups.get('warmup-kettlebell')).toBeDefined();
    expect(await db.exercises.get('activity-calisthenics')).toBeDefined();
    db.close();
    await Dexie.delete(name);
  });

  it('nothing is added twice, and something you delete does not come back', async () => {
    const db = await freshDb();
    await ensureSeeded(db);
    await ensureSeeded(db);
    let n = await names(db);
    for (const p of ['Calisthenics (general)', 'Kettlebell (general)']) expect(count(n.plans, p)).toBe(1);
    for (const w of ['Calisthenics warm-up', 'Kettlebell warm-up']) expect(count(n.warmups, w)).toBe(1);
    await db.plans.delete('plan-general-calisthenics');
    await db.warmups.delete('warmup-kettlebell');
    await ensureSeeded(db);
    n = await names(db);
    expect(count(n.plans, 'Calisthenics (general)')).toBe(0);
    expect(count(n.warmups, 'Kettlebell warm-up')).toBe(0);
  });

  it('a backup from before (version 7) restores and gains them; a current backup restores as it is', async () => {
    const db = await freshDb();
    await db.plans.delete('plan-general-calisthenics');
    const file = backupParts(await exportData(db)).join('');
    const other = await freshDb({ seed: false });
    await restoreBackup(other, readBackup(file, other.verno).backup);
    expect(await other.plans.get('plan-general-calisthenics')).toBeUndefined();
    expect(await other.plans.get('plan-general-kettlebell')).toBeDefined();

    // The same data as a version-7 backup, before W-27 existed.
    const v7 = JSON.parse(file);
    v7.dataVersion = 7;
    for (const t of ['plans', 'planExercises', 'warmups', 'exercises'] as const) {
      v7.tables[t] = v7.tables[t].filter((r: { id: string }) => !/general|warmup-calisthenics|warmup-kettlebell|activity-calisthenics|activity-kettlebell/.test(r.id));
    }
    const third = await freshDb({ seed: false });
    await restoreBackup(third, readBackup(JSON.stringify(v7), third.verno).backup);
    const n = await names(third);
    expect(count(n.plans, 'Calisthenics (general)')).toBe(1);
    expect(count(n.plans, 'Kettlebell (general)')).toBe(1);
    expect(count(n.warmups, 'Kettlebell warm-up')).toBe(1);
    expect(count(n.exercises, 'Kettlebell')).toBe(1);
  });
});
