import type { Nutrition } from '../types';

export interface Portionable extends Nutrition {
  serving: string;
  /** When set, nutrition is per 100 g / ml and `amount` is grams / ml. Otherwise `amount` is servings. */
  unit?: 'g' | 'ml';
}

export const defaultAmount = (f: Portionable) => (f.unit ? 100 : 1);
export const maxAmount = (f: Portionable) => (f.unit ? 3000 : 50);

/** Nutrition and serving text for an amount of a food. */
export function portion(f: Portionable, amount: number): { nutrition: Nutrition; serving: string } {
  const factor = f.unit ? amount / 100 : amount;
  const r1 = (n: number) => Math.round(n * factor * 10) / 10;
  return {
    nutrition: { calories: Math.round(f.calories * factor), protein: r1(f.protein), carbs: r1(f.carbs), fat: r1(f.fat) },
    serving: f.unit ? `${amount} ${f.unit}` : amount === 1 ? f.serving : `${amount} × ${f.serving || '份'}`,
  };
}
