import { describe, expect, it } from 'vitest';
import { EXERCISE_GROUPS } from '../src/data/exerciseCatalog';
import { FOOD_CATALOG } from '../src/data/foodCatalog';

describe('built-in food list', () => {
  it('has unique names and sane values', () => {
    const names = FOOD_CATALOG.map((f) => f.name);
    expect(new Set(names).size).toBe(names.length);
    for (const f of FOOD_CATALOG) {
      expect(f.calories).toBeGreaterThanOrEqual(0);
      expect(f.serving.length).toBeGreaterThan(0);
    }
  });
  it('calories roughly match 4P + 4C + 9F (catches typos)', () => {
    const off = FOOD_CATALOG.filter((f) => {
      const est = 4 * f.protein + 4 * f.carbs + 9 * f.fat;
      return Math.abs(est - f.calories) > Math.max(30, f.calories * 0.2);
    }).map((f) => `${f.name}: ${f.calories} vs ${4 * f.protein + 4 * f.carbs + 9 * f.fat}`);
    expect(off).toEqual([]);
  });
});

describe('built-in exercise list', () => {
  it('has unique Chinese names', () => {
    const zh = EXERCISE_GROUPS.flatMap((g) => g.items.map((i) => i.split(' ')[0]));
    expect(new Set(zh).size).toBe(zh.length);
  });
});
