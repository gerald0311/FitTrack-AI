import { db } from '../db/database';
import type { ComboItem, FoodRecord, ISODate, Meal } from '../types';
import { portion } from '../utils/portion';

export async function saveCombo(name: string, meal: Meal | null, items: ComboItem[]): Promise<number> {
  const now = Date.now();
  return (await db.mealCombos.add({ name: name.trim(), meal, items, createdAt: now, updatedAt: now })) as number;
}

export async function deleteCombo(id: number): Promise<void> {
  await db.mealCombos.delete(id);
}

/** Add each item of a combo (with the chosen amounts) as its own food entry. */
export async function addComboToDiary(date: ISODate, meal: Meal, items: { item: ComboItem; amount: number }[]): Promise<number> {
  const now = Date.now();
  const rows = items.map(({ item, amount }, i) => {
    const p = portion(item, amount);
    return { date, meal, name: item.name, serving: p.serving, ...p.nutrition, createdAt: now + i, updatedAt: now + i };
  });
  await db.foods.bulkAdd(rows);
  return rows.length;
}

/** Turn logged food entries into combo items (each entry = 1 serving as logged). */
export const itemsFromFoods = (foods: readonly FoodRecord[]): ComboItem[] =>
  foods.map((f) => ({ name: f.name, serving: f.serving || '1 份', amount: 1, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat }));
