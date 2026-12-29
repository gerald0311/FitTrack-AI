import type { FoodRecord, Meal, Nutrition } from '../types';
import { MEALS } from '../types';

export const ZERO: Nutrition = { calories: 0, protein: 0, carbs: 0, fat: 0 };

export function sumNutrition(items: readonly Nutrition[]): Nutrition {
  return items.reduce<Nutrition>(
    (acc, f) => ({
      calories: acc.calories + f.calories,
      protein: acc.protein + f.protein,
      carbs: acc.carbs + f.carbs,
      fat: acc.fat + f.fat,
    }),
    { ...ZERO },
  );
}

export function groupByMeal(foods: readonly FoodRecord[]): Record<Meal, FoodRecord[]> {
  const out = Object.fromEntries(MEALS.map((m) => [m, [] as FoodRecord[]])) as Record<Meal, FoodRecord[]>;
  for (const f of foods) out[f.meal].push(f);
  for (const m of MEALS) out[m].sort((a, b) => a.createdAt - b.createdAt);
  return out;
}

/** Progress 0..1+ against a target; null when no target is set. */
export function progress(value: number, target: number | null | undefined): number | null {
  if (!target || target <= 0) return null;
  return value / target;
}
