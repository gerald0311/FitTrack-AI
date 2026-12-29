import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { FitTrackDB } from '../src/db/database';
import { buildBackup, deleteAllData, parseBackup, restoreBackup } from '../src/services/backupService';

let db: FitTrackDB;
let n = 0;

beforeEach(async () => {
  db = new FitTrackDB(`test-${n++}`);
  await db.open();
});

async function seed() {
  await db.settings.put({ id: 'default', targetWeight: 70, heightCm: 175, age: 30, calorieTarget: 2000, proteinTarget: 140, carbTarget: 200, fatTarget: 60, weightUnit: 'kg', updatedAt: 1 });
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
    expect(parsed.counts).toEqual({ weights: 1, foods: 1, savedFoods: 1, workouts: 1, exercises: 1, settings: true });

    await deleteAllData(db);
    expect(await db.weights.count()).toBe(0);
    await restoreBackup(parsed.backup, db);

    const again = await buildBackup(db);
    expect(again.data).toEqual(backup.data);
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
