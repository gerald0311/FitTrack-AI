import { db } from '../db/database';
import type { ISODate } from '../types';
import { nowTime } from '../utils/date';

export async function addWater(date: ISODate, ml: number): Promise<void> {
  await db.water.add({ date, time: nowTime(), ml: Math.round(ml), createdAt: Date.now() });
}

/** Remove the most recent entry of the day (undo). */
export async function undoLastWater(date: ISODate): Promise<boolean> {
  const list = await db.water.where('date').equals(date).toArray();
  const last = list.sort((a, b) => b.createdAt - a.createdAt)[0];
  if (last?.id === undefined) return false;
  await db.water.delete(last.id);
  return true;
}
