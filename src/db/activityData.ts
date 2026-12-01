/**
 * Built-in activities (W-15) with fixed ids, so the first-launch seed, the
 * version-6 upgrade and restored backups agree. MET values are the standard
 * moderate-effort values; each can be changed on the exercise.
 */
export const BUILT_IN_ACTIVITIES = [
  { id: 'activity-run', name: 'Run', muscleGroup: 'Cardio', equipment: '', kind: 'activity' as const, hasDistance: true, met: 9.8 },
  { id: 'activity-walk', name: 'Walk', muscleGroup: 'Cardio', equipment: '', kind: 'activity' as const, hasDistance: true, met: 3.5 },
  { id: 'activity-bike', name: 'Bike', muscleGroup: 'Cardio', equipment: '', kind: 'activity' as const, hasDistance: true, met: 7.5 },
  { id: 'activity-hike', name: 'Hike', muscleGroup: 'Cardio', equipment: '', kind: 'activity' as const, hasDistance: true, met: 6.0 },
  { id: 'activity-swim', name: 'Swim', muscleGroup: 'Cardio', equipment: '', kind: 'activity' as const, hasDistance: true, met: 7.0 },
  { id: 'activity-row', name: 'Row', muscleGroup: 'Cardio', equipment: '', kind: 'activity' as const, hasDistance: true, met: 7.0 },
  { id: 'activity-elliptical', name: 'Elliptical', muscleGroup: 'Cardio', equipment: '', kind: 'activity' as const, hasDistance: false, met: 5.0 },
  // Added 2026-12-01 at Taylor's request. MET 9.0: stair-treadmill ergometer, general.
  { id: 'activity-stair-climber', name: 'Stair climber', muscleGroup: 'Cardio', equipment: '', kind: 'activity' as const, hasDistance: false, met: 9.0 },
  // W-27 (answer 2): general sessions by duration. MET 8.0 calisthenics, vigorous; 9.8 kettlebell.
  { id: 'activity-calisthenics', name: 'Calisthenics', muscleGroup: 'Full body', equipment: '', kind: 'activity' as const, hasDistance: false, met: 8.0 },
  { id: 'activity-kettlebell', name: 'Kettlebell', muscleGroup: 'Full body', equipment: 'Kettlebell', kind: 'activity' as const, hasDistance: false, met: 9.8 },
];

export const DEFAULT_MET = 5.0;
