import { describe, expect, it } from 'vitest';
import type { FoodRecord, WeightRecord, WorkoutRecord } from '../src/types';
import { sumNutrition } from '../src/utils/nutrition';
import { bmi, dailyNutrition, dailyWeightSeries, monthlySummaries, nutritionStats, weeklySummaries, weightChangeInRange, weightSummary, workoutStats } from '../src/utils/stats';

const w = (date: string, time: string, weight: number, createdAt = 0): WeightRecord => ({ date, time, weight, createdAt, updatedAt: createdAt });
const f = (date: string, calories: number, protein = 0, carbs = 0, fat = 0): FoodRecord => ({ date, meal: 'lunch', name: 'x', serving: '', calories, protein, carbs, fat, createdAt: 0, updatedAt: 0 });
const wo = (date: string, durationMin: number, caloriesBurned: number | null, type: WorkoutRecord['type'] = 'running'): WorkoutRecord => ({ date, type, title: '', durationMin, caloriesBurned, notes: '', createdAt: 0, updatedAt: 0 });

describe('weight', () => {
  it('finds latest and change from previous regardless of insertion order', () => {
    const s = weightSummary([w('2026-12-28', '07:00', 80), w('2026-12-29', '07:00', 79.4), w('2026-12-28', '21:00', 80.6)]);
    expect(s.latest?.weight).toBe(79.4);
    expect(s.previous?.weight).toBe(80.6);
    expect(s.changeFromPrevious).toBeCloseTo(-1.2);
  });
  it('returns null change with a single record', () => {
    expect(weightSummary([w('2026-12-28', '07:00', 80)]).changeFromPrevious).toBeNull();
  });
  it('chart series uses the last reading per day within range', () => {
    const series = dailyWeightSeries([w('2026-12-01', '07:00', 81), w('2026-12-20', '07:00', 80), w('2026-12-20', '22:00', 80.5), w('2026-12-29', '07:00', 79)], '2026-12-10', '2026-12-29');
    expect(series).toEqual([
      { date: '2026-12-20', weight: 80.5 },
      { date: '2026-12-29', weight: 79 },
    ]);
  });
  it('range change = last − first in range', () => {
    const r = weightChangeInRange([w('2026-12-01', '07:00', 81), w('2026-12-15', '07:00', 80), w('2026-12-29', '07:00', 78.5)], '2026-12-10', '2026-12-31');
    expect(r?.change).toBeCloseTo(-1.5);
  });
  it('bmi', () => {
    expect(bmi(70, 175)).toBeCloseTo(22.86, 2);
    expect(bmi(70, null)).toBeNull();
  });
});

describe('nutrition', () => {
  it('sums macros', () => {
    expect(sumNutrition([f('2026-12-29', 500, 30, 50, 10), f('2026-12-29', 250.5, 5, 20, 12)])).toEqual({ calories: 750.5, protein: 35, carbs: 70, fat: 22 });
  });
  it('averages only over logged days', () => {
    const days = dailyNutrition([f('2026-12-27', 2000, 100), f('2026-12-29', 1000, 50), f('2026-12-29', 500, 10)], '2026-12-23', '2026-12-29');
    expect(days).toHaveLength(7);
    const s = nutritionStats(days);
    expect(s.loggedDays).toBe(2);
    expect(s.total.calories).toBe(3500);
    expect(s.avg?.calories).toBe(1750);
    expect(s.avg?.protein).toBe(80);
  });
  it('no food → null averages', () => {
    expect(nutritionStats(dailyNutrition([], '2026-12-01', '2026-12-07')).avg).toBeNull();
  });
});

describe('workouts', () => {
  it('never invents calories: only sums entered values', () => {
    const s = workoutStats([wo('2026-12-28', 60, 400), wo('2026-12-28', 30, null, 'walking'), wo('2026-12-29', 45, null)], '2026-12-28', '2026-12-29');
    expect(s.sessions).toBe(3);
    expect(s.activeDays).toBe(2);
    expect(s.totalMinutes).toBe(135);
    expect(s.caloriesBurned).toBe(400);
    expect(s.sessionsWithCalories).toBe(1);
    expect(s.byType.running).toEqual({ sessions: 2, minutes: 105 });
  });
});

describe('summaries', () => {
  it('weekly summaries are Monday-based and newest first, current week clipped to today', () => {
    const weeks = weeklySummaries('2026-12-29', 3, [f('2026-12-22', 1800)], [wo('2026-12-28', 30, null)], []);
    expect(weeks.map((x) => [x.from, x.to])).toEqual([
      ['2026-12-28', '2026-12-29'],
      ['2026-12-21', '2026-12-27'],
      ['2026-12-14', '2026-12-20'],
    ]);
    expect(weeks[0].workouts.sessions).toBe(1);
    expect(weeks[1].nutrition.avg?.calories).toBe(1800);
  });
  it('monthly summaries cover calendar months', () => {
    const months = monthlySummaries('2026-03-15', 3, [], [], []);
    expect(months.map((m) => [m.from, m.to])).toEqual([
      ['2026-03-01', '2026-03-15'],
      ['2026-02-01', '2026-02-28'],
      ['2026-01-01', '2026-01-31'],
    ]);
  });
});
