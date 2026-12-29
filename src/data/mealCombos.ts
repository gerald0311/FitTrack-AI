import type { ComboItem, Meal } from '../types';
import { findCatalogFood } from './foodCatalog';

/**
 * Built-in combos for common fitness meals. Amounts are defaults and can be changed before adding.
 * Raw (uncooked) weights for rice, meat and fish. Lunches include 10 g olive oil for cooking (≈ 2 tsp).
 */
const DEFS: { key: string; name: string; meal: Meal; items: [string, number][] }[] = [
  {
    key: 'oat-breakfast',
    name: '燕麦蛋白早餐',
    meal: 'breakfast',
    items: [
      ['燕麦片（干）Rolled Oats', 70],
      ['乳清蛋白粉（MMX 等）Whey Protein', 1],
      ['蓝莓 Blueberries', 50],
      ['V-Soy 多谷物豆奶（无糖）Multigrain No Sugar', 100],
    ],
  },
  {
    key: 'rice-chicken',
    name: '红米鸡胸餐',
    meal: 'lunch',
    items: [
      ['红米（生）Red Rice, raw', 70],
      ['鸡胸肉（生，去皮）Chicken Breast, raw', 160],
      ['西兰花 Broccoli', 100],
      ['橄榄油 Olive Oil', 10],
    ],
  },
  {
    key: 'noodle-salmon',
    name: 'Youmee 三文鱼餐',
    meal: 'lunch',
    items: [
      ['Youmee 无油炸面（原味）Air-Dried Noodles', 1],
      ['三文鱼（生，养殖）Salmon, raw', 200],
      ['青菜（小白菜 / 菜心）Leafy Greens', 100],
      ['橄榄油 Olive Oil', 10],
    ],
  },
  {
    key: 'rice-shrimp',
    name: '红米虾仁餐',
    meal: 'lunch',
    items: [
      ['红米（生）Red Rice, raw', 70],
      ['虾仁（生）Shrimp, raw', 150],
      ['西兰花 Broccoli', 100],
      ['橄榄油 Olive Oil', 10],
    ],
  },
  {
    key: 'rice-fish',
    name: '红米鱼片餐',
    meal: 'lunch',
    items: [
      ['红米（生）Red Rice, raw', 70],
      ['鱼片（生，白肉鱼）Fish Fillet, raw', 150],
      ['青菜（小白菜 / 菜心）Leafy Greens', 100],
      ['橄榄油 Olive Oil', 10],
    ],
  },
];

export interface BuiltinCombo {
  key: string;
  name: string;
  meal: Meal;
  items: ComboItem[];
}

export const BUILTIN_COMBOS: BuiltinCombo[] = DEFS.map((d) => ({
  key: d.key,
  name: d.name,
  meal: d.meal,
  items: d.items.map(([name, amount]) => {
    const f = findCatalogFood(name);
    if (!f) throw new Error(`Combo "${d.name}" refers to unknown food "${name}"`);
    return { name: f.name, serving: f.serving, unit: f.unit, amount, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat };
  }),
}));
