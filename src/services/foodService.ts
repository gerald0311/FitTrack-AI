import { db } from '../db/database';
import type { FoodRecord, SavedFood } from '../types';

export type FoodInput = Omit<FoodRecord, 'id' | 'createdAt' | 'updatedAt'>;
export type SavedFoodInput = Omit<SavedFood, 'id' | 'createdAt' | 'updatedAt'>;

const clean = <T extends { name: string; serving: string }>(x: T): T => ({ ...x, name: x.name.trim(), serving: x.serving.trim() });

export async function addFood(input: FoodInput): Promise<number> {
  const now = Date.now();
  return (await db.foods.add({ ...clean(input), createdAt: now, updatedAt: now })) as number;
}

export async function updateFood(id: number, input: FoodInput): Promise<void> {
  await db.foods.update(id, { ...clean(input), updatedAt: Date.now() });
}

export async function deleteFood(id: number): Promise<void> {
  await db.foods.delete(id);
}

export async function addSavedFood(input: SavedFoodInput): Promise<number> {
  const now = Date.now();
  return (await db.savedFoods.add({ ...clean(input), createdAt: now, updatedAt: now })) as number;
}

export async function updateSavedFood(id: number, input: SavedFoodInput): Promise<void> {
  await db.savedFoods.update(id, { ...clean(input), updatedAt: Date.now() });
}

export async function deleteSavedFood(id: number): Promise<void> {
  await db.savedFoods.delete(id);
}

/** Save a food to the library, updating an existing entry with the same name (case-insensitive). */
export async function upsertSavedFoodByName(input: SavedFoodInput): Promise<number> {
  const name = input.name.trim().toLowerCase();
  const existing = await db.savedFoods.filter((f) => f.name.trim().toLowerCase() === name).first();
  if (existing?.id !== undefined) {
    await updateSavedFood(existing.id, input);
    return existing.id;
  }
  return addSavedFood(input);
}

/** Copy food entries (e.g. yesterday's lunch) to another date, keeping their meal. */
export async function copyFoods(list: readonly FoodRecord[], toDate: string): Promise<number> {
  const now = Date.now();
  const rows = list.map((f, i) => {
    const { id: _id, ...rest } = f;
    void _id;
    return { ...rest, date: toDate, createdAt: now + i, updatedAt: now + i };
  });
  await db.foods.bulkAdd(rows);
  return rows.length;
}
