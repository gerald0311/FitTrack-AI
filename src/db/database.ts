import Dexie, { type EntityTable } from 'dexie';
import type { FoodRecord, MealCombo, SavedFood, UserSettings, WaterRecord, WeightRecord, WorkoutExercise, WorkoutRecord } from '../types';

export class FitTrackDB extends Dexie {
  settings!: EntityTable<UserSettings, 'id'>;
  weights!: EntityTable<WeightRecord, 'id'>;
  foods!: EntityTable<FoodRecord, 'id'>;
  savedFoods!: EntityTable<SavedFood, 'id'>;
  workouts!: EntityTable<WorkoutRecord, 'id'>;
  exercises!: EntityTable<WorkoutExercise, 'id'>;
  water!: EntityTable<WaterRecord, 'id'>;
  mealCombos!: EntityTable<MealCombo, 'id'>;

  constructor(name = 'fittrack-ai') {
    super(name);
    this.version(1).stores({
      settings: 'id',
      weights: '++id, date, [date+time]',
      foods: '++id, date, meal, [date+meal]',
      savedFoods: '++id, name',
      workouts: '++id, date, type',
      exercises: '++id, workoutId',
    });
    // v0.4: water intake log. Existing data is kept as-is.
    this.version(2).stores({
      water: '++id, date',
    });
    // v0.5: saved meal combos (e.g. a usual breakfast).
    this.version(3).stores({
      mealCombos: '++id, name',
    });
  }
}

export const db = new FitTrackDB();

export const ALL_TABLES = ['settings', 'weights', 'foods', 'savedFoods', 'workouts', 'exercises', 'water', 'mealCombos'] as const;
