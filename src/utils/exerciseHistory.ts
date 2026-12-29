import type { ISODate, WorkoutExercise, WorkoutRecord } from '../types';

export interface ExerciseSession {
  workoutId: number;
  date: ISODate;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
}

export const normName = (s: string) => s.trim().toLowerCase();

/** Every logged session per exercise name (newest first). */
export function exerciseHistory(workouts: readonly WorkoutRecord[], byWorkout: Map<number, WorkoutExercise[]>): Map<string, ExerciseSession[]> {
  const dateOf = new Map(workouts.map((w) => [w.id!, w]));
  const out = new Map<string, ExerciseSession[]>();
  for (const [wid, list] of byWorkout) {
    const w = dateOf.get(wid);
    if (!w) continue;
    for (const e of list) {
      const key = normName(e.name);
      if (!key) continue;
      const arr = out.get(key) ?? [];
      arr.push({ workoutId: wid, date: w.date, sets: e.sets, reps: e.reps, weightKg: e.weightKg });
      out.set(key, arr);
    }
  }
  for (const arr of out.values()) arr.sort((a, b) => b.date.localeCompare(a.date) || b.workoutId - a.workoutId);
  return out;
}

/** Last time this exercise was done (excluding a given workout) and the best weight ever used. */
export function lastAndBest(history: Map<string, ExerciseSession[]>, name: string, excludeWorkoutId?: number) {
  const list = (history.get(normName(name)) ?? []).filter((s) => s.workoutId !== excludeWorkoutId);
  const last = list[0] ?? null;
  const best = list.reduce<ExerciseSession | null>((b, s) => (s.weightKg !== null && (b === null || (b.weightKg ?? 0) < s.weightKg) ? s : b), null);
  return { last, best };
}

export function describeSession(s: ExerciseSession): string {
  const parts: string[] = [];
  if (s.sets !== null && s.reps !== null) parts.push(`${s.sets}×${s.reps}`);
  else if (s.sets !== null) parts.push(`${s.sets} 组`);
  else if (s.reps !== null) parts.push(`${s.reps} 次`);
  if (s.weightKg !== null) parts.push(`${s.weightKg} kg`);
  return parts.join(' · ') || '已完成';
}
