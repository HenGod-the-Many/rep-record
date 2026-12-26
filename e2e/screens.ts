import type { App } from './app';

/** Every screen, with believable data in it. */
export async function screens(app: App): Promise<Record<string, string>> {
  const id = async (table: string, name?: string) => (await app.rows<{ id: string; name?: string }>(table)).find((r) => !name || r.name === name)!.id;
  const push = await id('plans', 'Push');
  const bench = await id('exercises', 'Bench press');
  // A lifting workout, not one of the runs.
  const sessions = (await app.rows<{ id: string; date: string }>('sessions')).filter((x) => !x.id.startsWith('s-c-')).sort((a, b) => (a.date < b.date ? 1 : -1));
  const entry = (await app.rows<{ id: string; planId: string }>('planExercises')).find((e) => e.planId === push)!.id;
  return {
    home: '/today',
    calendar: '/calendar',
    day: '/day/2026-12-08',
    log: `/log/${sessions[0].id}`,
    done: `/done/${sessions[0].id}?back=/workouts`,
    workouts: '/workouts',
    progress: '/body',
    strength: '/body?p=strength',
    cardio: '/body?p=cardio',
    body: '/body?p=body',
    recovery: '/body?p=recovery',
    waist: '/body/waist',
    bodyweight: '/body/bodyweight',
    history: `/exercises/${bench}/history`,
    exercise: `/exercises/${bench}`,
    exercises: '/exercises',
    allExercises: '/exercises/all',
    libraryExercise: '/exercises/lib-tuck-planche/history',
    skills: '/skills',
    skill: '/skills/planche',
    plans: '/plans',
    plan: `/plans/${push}`,
    entry: `/plans/${push}/entry/${entry}`,
    picker: `/pick?mode=add&plan=${push}`,
    programs: '/splits',
    program: `/splits/${await id('splits')}`,
    warmups: '/warmups',
    warmup: `/warmups/${await id('warmups')}`,
    addMoves: `/warmups/${await id('warmups')}/add`,
    stretching: '/warmups/stretch-hips/go',
    move: '/move/2026-12-22',
    settings: '/settings',
    measurements: '/settings/body',
  };
}
