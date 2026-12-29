import { db } from '../db/database';
import type { WeightRecord } from '../types';

export type WeightInput = Pick<WeightRecord, 'date' | 'time' | 'weight'> & { note?: string };

export async function addWeight(input: WeightInput): Promise<number> {
  const now = Date.now();
  return (await db.weights.add({ ...input, note: input.note?.trim() || undefined, createdAt: now, updatedAt: now })) as number;
}

export async function updateWeight(id: number, input: WeightInput): Promise<void> {
  await db.weights.update(id, { ...input, note: input.note?.trim() || undefined, updatedAt: Date.now() });
}

export async function deleteWeight(id: number): Promise<void> {
  await db.weights.delete(id);
}
