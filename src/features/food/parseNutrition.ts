import type { Nutrition } from '../../types';
import { checkNumber, LIMITS } from '../../utils/validation';
import type { NutritionText } from './NutritionFields';

/** Validate nutrition text fields. Calories required; macros default to 0 when blank. */
export function parseNutrition(t: NutritionText): { value: Nutrition | null; errors: Partial<Record<keyof NutritionText, string>> } {
  const [calories, cErr] = checkNumber(t.calories, { label: 'Calories', required: true, ...LIMITS.calories });
  const [protein, pErr] = checkNumber(t.protein, { label: 'Protein', ...LIMITS.macro });
  const [carbs, cbErr] = checkNumber(t.carbs, { label: 'Carbs', ...LIMITS.macro });
  const [fat, fErr] = checkNumber(t.fat, { label: 'Fat', ...LIMITS.macro });
  const errors = { calories: cErr, protein: pErr, carbs: cbErr, fat: fErr };
  if (cErr || pErr || cbErr || fErr || calories === null) return { value: null, errors };
  const r = (n: number | null) => Math.round((n ?? 0) * 10) / 10;
  return { value: { calories: Math.round(calories), protein: r(protein), carbs: r(carbs), fat: r(fat) }, errors };
}

export const nutritionToText = (n: Nutrition): NutritionText => ({
  calories: String(n.calories),
  protein: String(n.protein),
  carbs: String(n.carbs),
  fat: String(n.fat),
});
