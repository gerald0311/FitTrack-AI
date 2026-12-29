import type { FoodRecord } from '../../types';
import { fmtNum } from '../../utils/format';
import { shortName } from './ComboEditor';

export function FoodRow({ food, onClick, showMeal }: { food: FoodRecord; onClick: () => void; showMeal?: string }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-center justify-between gap-3 py-3 text-left active:opacity-70">
        <span className="min-w-0">
          <span className="block truncate font-medium">{shortName(food.name)}</span>
          <span className="block truncate text-xs text-muted">
            {[showMeal, food.serving].filter(Boolean).join(' · ') || '—'} · 蛋白 {fmtNum(food.protein, 1)} · 碳水 {fmtNum(food.carbs, 1)} · 脂肪 {fmtNum(food.fat, 1)}
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold tabular">
          {fmtNum(food.calories)} <span className="text-xs font-normal text-muted">kcal</span>
        </span>
      </button>
    </li>
  );
}
