import { db } from '../db/database';
import type { UserSettings } from '../types';

export const DEFAULT_SETTINGS: UserSettings = {
  id: 'default',
  targetWeight: null,
  heightCm: null,
  age: null,
  calorieTarget: null,
  proteinTarget: null,
  carbTarget: null,
  fatTarget: null,
  weightUnit: 'kg',
  updatedAt: 0,
};

export async function getSettings(): Promise<UserSettings> {
  return (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
}

export async function saveSettings(patch: Partial<Omit<UserSettings, 'id' | 'updatedAt'>>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
    await db.settings.put({ ...current, ...patch, id: 'default', updatedAt: Date.now() });
  });
}
