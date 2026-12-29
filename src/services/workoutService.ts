import { db } from '../db/database';
import type { WorkoutExercise, WorkoutRecord } from '../types';

export type WorkoutInput = Omit<WorkoutRecord, 'id' | 'createdAt' | 'updatedAt'>;
export type ExerciseInput = Omit<WorkoutExercise, 'id' | 'workoutId' | 'order'>;

function cleanExercises(workoutId: number, list: ExerciseInput[]): WorkoutExercise[] {
  return list
    .filter((e) => e.name.trim())
    .map((e, i) => ({ ...e, name: e.name.trim(), notes: e.notes.trim(), workoutId, order: i }));
}

export async function addWorkout(input: WorkoutInput, exercises: ExerciseInput[]): Promise<number> {
  return db.transaction('rw', db.workouts, db.exercises, async () => {
    const now = Date.now();
    const id = (await db.workouts.add({ ...input, title: input.title.trim(), notes: input.notes.trim(), createdAt: now, updatedAt: now })) as number;
    if (input.type === 'strength') await db.exercises.bulkAdd(cleanExercises(id, exercises));
    return id;
  });
}

export async function updateWorkout(id: number, input: WorkoutInput, exercises: ExerciseInput[]): Promise<void> {
  await db.transaction('rw', db.workouts, db.exercises, async () => {
    await db.workouts.update(id, { ...input, title: input.title.trim(), notes: input.notes.trim(), updatedAt: Date.now() });
    await db.exercises.where('workoutId').equals(id).delete();
    if (input.type === 'strength') await db.exercises.bulkAdd(cleanExercises(id, exercises));
  });
}

export async function deleteWorkout(id: number): Promise<void> {
  await db.transaction('rw', db.workouts, db.exercises, async () => {
    await db.exercises.where('workoutId').equals(id).delete();
    await db.workouts.delete(id);
  });
}
