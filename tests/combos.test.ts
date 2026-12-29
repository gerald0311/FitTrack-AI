import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { FOOD_CATALOG } from '../src/data/foodCatalog';
import { BUILTIN_COMBOS } from '../src/data/mealCombos';
import { db } from '../src/db/database';
import { addComboToDiary } from '../src/services/comboService';
import { sumNutrition } from '../src/utils/nutrition';
import { portion } from '../src/utils/portion';

describe('portion', () => {
  it('per-100 g foods scale by grams', () => {
    const chicken = FOOD_CATALOG.find((f) => f.name.startsWith('鸡胸肉（生'))!;
    const p = portion(chicken, 160);
    expect(p.serving).toBe('160 g');
    expect(p.nutrition).toEqual({ calories: 192, protein: 36, carbs: 0, fat: 4.2 });
  });
  it('per-serving foods scale by servings', () => {
    const noodles = FOOD_CATALOG.find((f) => f.name.startsWith('Youmee'))!;
    expect(portion(noodles, 1).serving).toBe('1 包 (70 g)');
    expect(portion(noodles, 2).nutrition.calories).toBe(508);
  });
});

describe('built-in combos', () => {
  const total = (key: string) => {
    const c = BUILTIN_COMBOS.find((x) => x.key === key)!;
    return sumNutrition(c.items.map((i) => portion(i, i.amount).nutrition));
  };
  it('oat breakfast ≈ 455 kcal / 36 g protein', () => {
    const t = total('oat-breakfast'); // 265 + 120 + 29 + 41
    expect(t.calories).toBe(455);
    expect(t.protein).toBeCloseTo(36, 0);
  });
  it('red rice + chicken lunch ≈ 563 kcal / 44 g protein (incl. 10 g olive oil)', () => {
    const t = total('rice-chicken'); // 249 + 192 + 34 + 88
    expect(t.calories).toBe(563);
    expect(t.protein).toBeCloseTo(43.7, 1);
  });
  it('adds every item as its own food entry', async () => {
    const c = BUILTIN_COMBOS.find((x) => x.key === 'noodle-salmon')!;
    const n = await addComboToDiary('2026-12-30', 'lunch', c.items.map((item) => ({ item, amount: item.amount })));
    expect(n).toBe(4);
    const rows = await db.foods.where('date').equals('2026-12-30').toArray();
    expect(rows.map((r) => r.serving)).toEqual(['1 包 (70 g)', '200 g', '100 g', '10 g']);
    expect(sumNutrition(rows).calories).toBe(254 + 416 + 13 + 88);
  });
});
