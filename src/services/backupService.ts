import { z } from 'zod';
import { zhCN } from 'zod/locales';
import { db, type FitTrackDB } from '../db/database';
import { FOOD_GROUPS, MEALS, WORKOUT_TYPES, type BackupFile } from '../types';

const intensity = z.enum(['light', 'moderate', 'vigorous']);
import { isISODate, isTimeHM, todayISO } from '../utils/date';
import { LIMITS } from '../utils/validation';

// Validation messages in Chinese.
z.config(zhCN());

const id = z.number().int().positive();
const isoDate = z.string().refine(isISODate, '日期无效（应为 YYYY-MM-DD）');
const time = z.string().refine(isTimeHM, '时间无效（应为 HH:mm）');
const ts = z.number().nonnegative();
const nullableNum = (min: number, max: number) => z.number().min(min).max(max).nullable();
const macro = z.number().min(LIMITS.macro.min).max(LIMITS.macro.max);
const kcal = z.number().min(LIMITS.calories.min).max(LIMITS.calories.max);

const settingsSchema = z.object({
  id: z.literal('default'),
  targetWeight: nullableNum(LIMITS.weight.min, LIMITS.weight.max),
  heightCm: nullableNum(LIMITS.height.min, LIMITS.height.max),
  age: nullableNum(LIMITS.age.min, LIMITS.age.max),
  calorieTarget: nullableNum(LIMITS.calories.min, LIMITS.calories.max),
  proteinTarget: nullableNum(LIMITS.macro.min, LIMITS.macro.max),
  carbTarget: nullableNum(LIMITS.macro.min, LIMITS.macro.max),
  fatTarget: nullableNum(LIMITS.macro.min, LIMITS.macro.max),
  weightUnit: z.literal('kg'),
  // Added in v0.4 — optional so older backups still import.
  sex: z.enum(['male', 'female']).nullable().optional(),
  goal: z.enum(['lose', 'maintain', 'gain']).nullable().optional(),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active']).nullable().optional(),
  weeklyPaceKg: nullableNum(0, 2).optional(),
  waterTargetMl: nullableNum(0, 10000).optional(),
  weeklyPlan: z
    .array(
      z.array(
        z.object({
          id: z.string().max(40),
          type: z.enum(WORKOUT_TYPES),
          title: z.string().max(120),
          durationMin: z.number().int().min(1).max(1440),
          intensity,
        }),
      ),
    )
    .length(7)
    .nullable()
    .optional(),
  updatedAt: ts,
});

const weightSchema = z.object({
  id,
  date: isoDate,
  time,
  weight: z.number().min(LIMITS.weight.min).max(LIMITS.weight.max),
  note: z.string().max(500).optional(),
  createdAt: ts,
  updatedAt: ts,
});

const nutrition = { calories: kcal, protein: macro, carbs: macro, fat: macro };

const foodSchema = z.object({
  id,
  date: isoDate,
  meal: z.enum(MEALS),
  name: z.string().min(1).max(120),
  serving: z.string().max(60),
  savedFoodId: id.optional(),
  ...nutrition,
  createdAt: ts,
  updatedAt: ts,
});

const savedFoodSchema = z.object({
  id,
  name: z.string().min(1).max(120),
  serving: z.string().max(60),
  unit: z.enum(['g', 'ml']).optional(),
  group: z.enum(FOOD_GROUPS).optional(),
  source: z.enum(['manual', 'ai']).optional(),
  ...nutrition,
  createdAt: ts,
  updatedAt: ts,
});

const workoutSchema = z.object({
  id,
  date: isoDate,
  type: z.enum(WORKOUT_TYPES),
  title: z.string().max(120),
  durationMin: z.number().int().min(LIMITS.duration.min).max(LIMITS.duration.max),
  caloriesBurned: nullableNum(LIMITS.burned.min, LIMITS.burned.max),
  intensity: intensity.optional(),
  notes: z.string().max(2000),
  createdAt: ts,
  updatedAt: ts,
});

const exerciseSchema = z.object({
  id,
  workoutId: id,
  order: z.number().int().nonnegative(),
  name: z.string().min(1).max(120),
  sets: nullableNum(LIMITS.sets.min, LIMITS.sets.max),
  reps: nullableNum(LIMITS.reps.min, LIMITS.reps.max),
  weightKg: nullableNum(LIMITS.liftKg.min, LIMITS.liftKg.max),
  notes: z.string().max(500),
});

const waterSchema = z.object({
  id,
  date: isoDate,
  time,
  ml: z.number().int().min(1).max(5000),
  createdAt: ts,
});

const comboSchema = z.object({
  id,
  name: z.string().min(1).max(60),
  meal: z.enum(MEALS).nullable(),
  items: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        serving: z.string().max(60),
        unit: z.enum(['g', 'ml']).optional(),
        amount: z.number().positive().max(5000),
        calories: kcal,
        protein: macro,
        carbs: macro,
        fat: macro,
      }),
    )
    .min(1)
    .max(30),
  createdAt: ts,
  updatedAt: ts,
});

export const backupSchema = z.object({
  app: z.literal('FitTrack AI'),
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  exportedAt: z.string(),
  data: z.object({
    settings: z.array(settingsSchema).max(1),
    weights: z.array(weightSchema),
    foods: z.array(foodSchema),
    savedFoods: z.array(savedFoodSchema),
    workouts: z.array(workoutSchema),
    exercises: z.array(exerciseSchema),
    water: z.array(waterSchema).default([]),
    mealCombos: z.array(comboSchema).default([]),
  }),
});

export interface BackupCounts {
  weights: number;
  foods: number;
  savedFoods: number;
  workouts: number;
  exercises: number;
  water: number;
  mealCombos: number;
  settings: boolean;
}

export type ParseResult = { ok: true; backup: BackupFile; counts: BackupCounts } | { ok: false; error: string };

function uniqueIds(list: { id: number }[], table: string): string | null {
  const seen = new Set<number>();
  for (const r of list) {
    if (seen.has(r.id)) return `${table} 中有重复的 id ${r.id}`;
    seen.add(r.id);
  }
  return null;
}

/** Parse and fully validate a backup file's text. Never touches the database. */
export function parseBackup(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: '这个文件不是有效的 JSON。' };
  }
  const res = backupSchema.safeParse(json);
  if (!res.success) {
    const issue = res.error.issues[0];
    const where = issue.path.join('.');
    return { ok: false, error: `备份文件无效${where ? `（位置：${where}）` : ''}：${issue.message}` };
  }
  const { data } = res.data;
  for (const [name, list] of Object.entries({ weights: data.weights, foods: data.foods, savedFoods: data.savedFoods, workouts: data.workouts, exercises: data.exercises, water: data.water, mealCombos: data.mealCombos })) {
    const err = uniqueIds(list, name);
    if (err) return { ok: false, error: err };
  }
  const workoutIds = new Set(data.workouts.map((w) => w.id));
  const orphan = data.exercises.find((e) => !workoutIds.has(e.workoutId));
  if (orphan) return { ok: false, error: `动作“${orphan.name}”对应的运动记录不在文件里。` };

  return {
    ok: true,
    backup: res.data as BackupFile,
    counts: {
      weights: data.weights.length,
      foods: data.foods.length,
      savedFoods: data.savedFoods.length,
      workouts: data.workouts.length,
      exercises: data.exercises.length,
      water: data.water.length,
      mealCombos: data.mealCombos.length,
      settings: data.settings.length > 0,
    },
  };
}

export async function buildBackup(database: FitTrackDB = db): Promise<BackupFile> {
  return database.transaction('r', [database.settings, database.weights, database.foods, database.savedFoods, database.workouts, database.exercises, database.water, database.mealCombos], async () => ({
    app: 'FitTrack AI' as const,
    schemaVersion: 2 as const,
    exportedAt: new Date().toISOString(),
    data: {
      settings: await database.settings.toArray(),
      weights: await database.weights.toArray(),
      foods: await database.foods.toArray(),
      savedFoods: await database.savedFoods.toArray(),
      workouts: await database.workouts.toArray(),
      exercises: await database.exercises.toArray(),
      water: await database.water.toArray(),
      mealCombos: await database.mealCombos.toArray(),
    },
  }));
}

/** Replace ALL local data with the backup contents, atomically. */
export async function restoreBackup(backup: BackupFile, database: FitTrackDB = db): Promise<void> {
  const tables = [database.settings, database.weights, database.foods, database.savedFoods, database.workouts, database.exercises, database.water, database.mealCombos];
  await database.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
    const d = backup.data;
    await database.settings.bulkAdd(d.settings);
    await database.weights.bulkAdd(d.weights);
    await database.foods.bulkAdd(d.foods);
    await database.savedFoods.bulkAdd(d.savedFoods);
    await database.workouts.bulkAdd(d.workouts);
    await database.exercises.bulkAdd(d.exercises);
    await database.water.bulkAdd(d.water ?? []);
    await database.mealCombos.bulkAdd(d.mealCombos ?? []);
  });
}

export async function deleteAllData(database: FitTrackDB = db): Promise<void> {
  const tables = [database.settings, database.weights, database.foods, database.savedFoods, database.workouts, database.exercises, database.water, database.mealCombos];
  await database.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
  });
}

/** Deliver the backup to the user. Uses the share sheet on iOS (Save to Files), otherwise a download. */
export async function exportBackupFile(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const backup = await buildBackup();
  const json = JSON.stringify(backup, null, 2);
  const filename = `fittrack-backup-${todayISO()}.json`;
  const file = new File([json], filename, { type: 'application/json' });

  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const isTouchApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isTouchApple && nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'FitTrack AI 备份' });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // fall through to download
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
