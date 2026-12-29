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
  sex: null,
  goal: null,
  activityLevel: null,
  weeklyPaceKg: null,
  waterTargetMl: null,
  weeklyPlan: null,
  updatedAt: 0,
};

/** Fill fields added in later versions so older stored settings stay valid. */
export function withDefaults(stored: Partial<UserSettings> | undefined): UserSettings {
  return { ...DEFAULT_SETTINGS, ...(stored ?? {}), id: 'default' };
}

export async function getSettings(): Promise<UserSettings> {
  return withDefaults(await db.settings.get('default'));
}

export async function saveSettings(patch: Partial<Omit<UserSettings, 'id' | 'updatedAt'>>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = withDefaults(await db.settings.get('default'));
    await db.settings.put({ ...current, ...patch, id: 'default', updatedAt: Date.now() });
  });
}
