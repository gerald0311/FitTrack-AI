import { describe, expect, it } from 'vitest';
import { metFor } from '../src/data/metValues';
import { bmr, estimateBurn, planBurn, plannedTargetDate, suggestTargets } from '../src/utils/energy';
import { generatePlan } from '../src/utils/planGenerator';
import { forecastDate, movingAverage, weightTrend } from '../src/utils/trend';

describe('energy', () => {
  it('Mifflin–St Jeor BMR', () => {
    expect(bmr('male', 80, 175, 30)).toBeCloseTo(1748.75); // 800 + 1093.75 − 150 + 5
    expect(bmr('female', 60, 160, 30)).toBeCloseTo(1289); // 600 + 1000 − 150 − 161
  });
  it('MET burn: basketball game 8.0 × 80 kg × 1.5 h = 960 kcal', () => {
    expect(metFor('basketball', '', 'vigorous')).toBe(8.0);
    expect(estimateBurn('basketball', '', 'vigorous', 90, 80)).toBe(960);
    expect(estimateBurn('other', '羽毛球', 'light', 60, 70)).toBe(385); // 5.5 × 70
    expect(estimateBurn('other', '藤球 Sepak Takraw', 'moderate', 60, 70)).toBeNull(); // no Compendium value
  });
  it('suggested targets for weight loss', () => {
    const s = suggestTargets({ sex: 'male', age: 30, heightCm: 175, weightKg: 80, targetWeightKg: 72, goal: 'lose', activity: 'sedentary', weeklyPaceKg: 0.5, exerciseDailyNet: 300 });
    // maintenance = 1748.75 × 1.2 + 300 = 2398.5; deficit = 0.5 × 7700 / 7 = 550
    expect(s.maintenance).toBe(2399);
    expect(s.adjustment).toBe(550);
    expect(s.calories).toBe(1850);
    expect(s.protein).toBe(145); // 2.0 × 72 = 144 → 145
    expect(s.fat).toBe(50); // 1850 × 0.25 / 9 = 51.4 → 50
    expect(s.carbs).toBe(205); // (1850 − 580 − 450) / 4 = 205
    expect(s.waterMl).toBe(2750); // 80 × 35 = 2800 → 2750
  });
  it('never suggests below the safety floor', () => {
    const s = suggestTargets({ sex: 'female', age: 30, heightCm: 160, weightKg: 60, targetWeightKg: 55, goal: 'lose', activity: 'sedentary', weeklyPaceKg: 1, exerciseDailyNet: 0 });
    expect(s.floored).toBe(true);
    expect(s.calories).toBe(1290); // max(1200, BMR 1289) → rounded to 10
  });
  it('planned target date', () => {
    expect(plannedTargetDate(80, 76, 0.5, '2026-12-29')).toBe('2027-02-23'); // 8 weeks
  });
});

describe('weekly plan', () => {
  it('builds a basketball-focused weight-loss week', () => {
    const plan = generatePlan({ goal: 'lose', mainType: 'basketball', mainTitle: '', daysPerWeek: 4, sessionMin: 90 });
    const all = plan.flat();
    expect(plan).toHaveLength(7);
    expect(all.filter((i) => i.type === 'basketball')).toHaveLength(2);
    expect(all.filter((i) => i.type === 'strength')).toHaveLength(2);
    expect(all.filter((i) => i.type === 'walking')).toHaveLength(1);
    const burn = planBurn(plan, 80);
    expect(burn.sessions).toBe(5);
    expect(burn.weeklyGross).toBeGreaterThan(0);
  });
});

describe('weight trend', () => {
  const pts = Array.from({ length: 15 }, (_, i) => ({ date: `2026-12-${String(15 + i).padStart(2, '0')}`, weight: 80 - i * 0.1 }));
  it('7-day moving average', () => {
    const ma = movingAverage(pts);
    expect(ma[0].avg).toBe(80);
    expect(ma[6].avg).toBeCloseTo(79.7); // mean of 80 … 79.4
  });
  it('slope and forecast', () => {
    const t = weightTrend(pts, '2026-12-29')!;
    expect(t.perWeek).toBeCloseTo(-0.7);
    expect(t.current).toBeCloseTo(78.6);
    expect(forecastDate(t, 78, '2026-12-29')).toBe('2027-01-04'); // 0.6 kg at 0.1 kg/day = 6 days
    expect(forecastDate(t, 82, '2026-12-29')).toBeNull(); // moving away
  });
});
