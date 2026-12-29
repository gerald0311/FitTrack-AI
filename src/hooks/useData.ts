import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { withDefaults } from '../services/settingsService';
import type { FoodRecord, ISODate, MealCombo, SavedFood, UserSettings, WaterRecord, WeightRecord, WorkoutExercise, WorkoutRecord } from '../types';
import { sortWeights } from '../utils/stats';

/**
 * Live queries: every hook re-renders automatically whenever the underlying
 * IndexedDB tables change, so all pages update immediately after add/edit/delete.
 * `undefined` means "still loading".
 */

export function useSettings(): UserSettings | undefined {
  return useLiveQuery(async () => withDefaults(await db.settings.get('default')), []);
}

export function useWeights(): WeightRecord[] | undefined {
  return useLiveQuery(async () => sortWeights(await db.weights.toArray()), []);
}

export function useFoodsOn(date: ISODate): FoodRecord[] | undefined {
  return useLiveQuery(() => db.foods.where('date').equals(date).toArray(), [date]);
}

export function useFoodsBetween(from: ISODate, to: ISODate): FoodRecord[] | undefined {
  return useLiveQuery(() => db.foods.where('date').between(from, to, true, true).toArray(), [from, to]);
}

export function useSavedFoods(): SavedFood[] | undefined {
  return useLiveQuery(async () => (await db.savedFoods.toArray()).sort((a, b) => a.name.localeCompare(b.name)), []);
}

/** Workouts newest first. */
export function useWorkouts(): WorkoutRecord[] | undefined {
  return useLiveQuery(
    async () => (await db.workouts.toArray()).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [],
  );
}

/** Exercises grouped by workout id. */
export function useExercisesByWorkout(): Map<number, WorkoutExercise[]> | undefined {
  return useLiveQuery(async () => {
    const map = new Map<number, WorkoutExercise[]>();
    for (const e of await db.exercises.toArray()) {
      const list = map.get(e.workoutId) ?? [];
      list.push(e);
      map.set(e.workoutId, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.order - b.order);
    return map;
  }, []);
}

export function useRecordCounts() {
  return useLiveQuery(async () => ({
    weights: await db.weights.count(),
    foods: await db.foods.count(),
    savedFoods: await db.savedFoods.count(),
    workouts: await db.workouts.count(),
    exercises: await db.exercises.count(),
    water: await db.water.count(),
  }), []);
}

export function useWaterOn(date: ISODate): WaterRecord[] | undefined {
  return useLiveQuery(async () => (await db.water.where('date').equals(date).toArray()).sort((a, b) => a.createdAt - b.createdAt), [date]);
}

export function useWaterBetween(from: ISODate, to: ISODate): WaterRecord[] | undefined {
  return useLiveQuery(() => db.water.where('date').between(from, to, true, true).toArray(), [from, to]);
}

export function useMealCombos(): MealCombo[] | undefined {
  return useLiveQuery(async () => (await db.mealCombos.toArray()).sort((a, b) => b.updatedAt - a.updatedAt), []);
}
