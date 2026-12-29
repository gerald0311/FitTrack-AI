import type { Meal, WorkoutType } from '../types';

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks',
};

export const WORKOUT_LABELS: Record<WorkoutType, string> = {
  strength: 'Gym / Strength',
  basketball: 'Basketball',
  swimming: 'Swimming',
  running: 'Running',
  walking: 'Walking',
  cycling: 'Cycling',
  other: 'Other',
};

/** Tailwind classes for a workout type badge. */
export const WORKOUT_COLORS: Record<WorkoutType, string> = {
  strength: 'bg-lime-400/15 text-lime-300',
  basketball: 'bg-orange-400/15 text-orange-300',
  swimming: 'bg-sky-400/15 text-sky-300',
  running: 'bg-rose-400/15 text-rose-300',
  walking: 'bg-emerald-400/15 text-emerald-300',
  cycling: 'bg-amber-400/15 text-amber-300',
  other: 'bg-violet-400/15 text-violet-300',
};

/** Suggest a meal for "now" (Malaysia time hour). */
export function suggestMeal(hour: number): Meal {
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snacks';
}
