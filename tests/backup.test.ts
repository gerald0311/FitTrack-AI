import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { FitTrackDB } from '../src/db/database';
import { buildBackup, deleteAllData, parseBackup, restoreBackup } from '../src/services/backupService';
import { withDefaults } from '../src/services/settingsService';

let db: FitTrackDB;
let n = 0;

beforeEach(async () => {
  db = new FitTrackDB(`test-${n++}`);
  await db.open();
});

async function seed() {
  await db.settings.put(withDefaults({ targetWeight: 70, heightCm: 175, age: 30, calorieTarget: 2000, proteinTarget: 140, carbTarget: 200, fatTarget: 60, sex: 'male', goal: 'lose', activityLevel: 'light', weeklyPaceKg: 0.5, waterTargetMl: 2500, weeklyPlan: [[{ id: 'a', type: 'basketball', title: '篮球', durationMin: 90, intensity: 'vigorous' }], [], [], [], [], [], []], updatedAt: 1 }));
  await db.water.add({ date: '2026-12-29', time: '09:00', ml: 250, createdAt: 1 });
  await db.mealCombos.add({ name: '早餐', meal: 'breakfast', items: [{ name: '燕麦', serving: '100 g', unit: 'g', amount: 70, calories: 379, protein: 13.2, carbs: 67.7, fat: 6.5 }], createdAt: 1, updatedAt: 1 });
  await db.weights.add({ date: '2026-12-29', time: '07:30', weight: 75.2, createdAt: 1, updatedAt: 1 });
  await db.foods.add({ date: '2026-12-29', meal: 'breakfast', name: 'Oats', serving: '1 bowl', calories: 350, protein: 12, carbs: 60, fat: 6, createdAt: 1, updatedAt: 1 });
  await db.savedFoods.add({ name: 'Oats', serving: '1 bowl', calories: 350, protein: 12, carbs: 60, fat: 6, createdAt: 1, updatedAt: 1 });
  const wid = (await db.workouts.add({ date: '2026-12-29', type: 'strength', title: 'Push', durationMin: 60, caloriesBurned: null, notes: '', createdAt: 1, updatedAt: 1 })) as number;
  await db.exercises.add({ workoutId: wid, order: 0, name: 'Bench press', sets: 4, reps: 8, weightKg: 60, notes: '' });
}

describe('backup round trip', () => {
  it('exports, validates and restores every table', async () => {
    await seed();
    const backup = await buildBackup(db);
    const text = JSON.stringify(backup);

    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.counts).toEqual({ weights: 1, foods: 1, savedFoods: 1, workouts: 1, exercises: 1, water: 1, mealCombos: 1, settings: true });

    await deleteAllData(db);
    expect(await db.weights.count()).toBe(0);
    await restoreBackup(parsed.backup, db);

    const again = await buildBackup(db);
    expect(again.data).toEqual(backup.data);
  });

  it('still accepts v0.1–v0.3 backups (schemaVersion 1, no water, old settings)', async () => {
    const old = {
      app: 'FitTrack AI',
      schemaVersion: 1,
      exportedAt: '',
      data: {
        settings: [{ id: 'default', targetWeight: 70, heightCm: 175, age: 30, calorieTarget: 2000, proteinTarget: 140, carbTarget: 200, fatTarget: 60, weightUnit: 'kg', updatedAt: 1 }],
        weights: [{ id: 1, date: '2026-12-29', time: '07:00', weight: 75, createdAt: 0, updatedAt: 0 }],
        foods: [],
        savedFoods: [],
        workouts: [{ id: 1, date: '2026-12-29', type: 'basketball', title: '', durationMin: 60, caloriesBurned: null, notes: '', createdAt: 0, updatedAt: 0 }],
        exercises: [],
      },
    };
    const r = parseBackup(JSON.stringify(old));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.counts.water).toBe(0);
    await restoreBackup(r.backup, db);
    expect(await db.weights.count()).toBe(1);
  });

  it('rejects invalid files without touching data', () => {
    expect(parseBackup('not json').ok).toBe(false);
    expect(parseBackup('{"app":"Other"}').ok).toBe(false);
    const bad = {
      app: 'FitTrack AI',
      schemaVersion: 1,
      exportedAt: '',
      data: { settings: [], weights: [{ id: 1, date: '2026-13-40', time: '07:00', weight: 70, createdAt: 0, updatedAt: 0 }], foods: [], savedFoods: [], workouts: [], exercises: [] },
    };
    const r = parseBackup(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('data.weights.0.date');
  });

  it('rejects exercises pointing to missing workouts and duplicate ids', () => {
    const base = { app: 'FitTrack AI', schemaVersion: 1, exportedAt: '', data: { settings: [], weights: [], foods: [], savedFoods: [], workouts: [], exercises: [{ id: 1, workoutId: 9, order: 0, name: 'Squat', sets: 1, reps: 1, weightKg: null, notes: '' }] } };
    expect(parseBackup(JSON.stringify(base)).ok).toBe(false);
    const dup = { ...base, data: { ...base.data, exercises: [], weights: [1, 1].map((id) => ({ id, date: '2026-12-29', time: '07:00', weight: 70, createdAt: 0, updatedAt: 0 })) } };
    const r = parseBackup(JSON.stringify(dup));
    expect(r.ok).toBe(false);
  });
});
