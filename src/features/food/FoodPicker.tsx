import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Segmented';
import { FOOD_CATALOG, FOOD_CATEGORIES, type FoodCategory } from '../../data/foodCatalog';
import type { FoodGroup, Nutrition, SavedFood } from '../../types';
import { fmtNum } from '../../utils/format';

/** Anything that can prefill the food form. `id` is set only for the user's own saved foods. */
export interface PickableFood extends Nutrition {
  id?: number;
  name: string;
  serving: string;
  /** Nutrition is per 100 g / ml. */
  unit?: 'g' | 'ml';
  group?: FoodGroup;
}

interface Props {
  saved: SavedFood[] | undefined;
  onPick: (food: PickableFood) => void;
  onBack: () => void;
}

type Tab = 'common' | 'mine';

export function FoodPicker({ saved, onPick, onBack }: Props) {
  const [tab, setTab] = useState<Tab>(saved && saved.length > 0 ? 'mine' : 'common');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'all'>('all');

  const q = query.trim().toLowerCase();
  const list: PickableFood[] = useMemo(() => {
    if (tab === 'mine') return (saved ?? []).filter((f) => !q || f.name.toLowerCase().includes(q));
    return FOOD_CATALOG.filter((f) => (category === 'all' || f.category === category) && (!q || f.name.toLowerCase().includes(q)));
  }, [tab, saved, q, category]);

  return (
    <div className="space-y-3">
      <Segmented
        label="食物来源"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'common', label: '常见食物' },
          { value: 'mine', label: `我的常用${saved?.length ? ` (${saved.length})` : ''}` },
        ]}
      />
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tab === 'common' ? '搜索，例如 椰浆饭 / laksa' : '搜索我的常用食物'}
          aria-label="搜索食物"
          className="h-12 w-full rounded-2xl border border-line bg-surface-2 pl-11 pr-4 outline-none focus:border-accent/60"
        />
      </div>
      {tab === 'common' && (
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5" role="radiogroup" aria-label="食物分类">
          {(['all', ...FOOD_CATEGORIES] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={category === c}
              onClick={() => setCategory(c)}
              className={`h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition ${category === c ? 'bg-accent-gradient text-black' : 'bg-surface-2 text-muted'}`}
            >
              {c === 'all' ? '全部' : c}
            </button>
          ))}
        </div>
      )}

      {tab === 'mine' && saved === undefined ? null : list.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          {tab === 'mine' && saved?.length === 0 ? '常用食物库是空的。添加食物时勾选“保存到常用食物”，或在「常用食物」页新增。' : '没有匹配的食物。'}
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {list.map((f, i) => (
            <li key={f.id ?? `c-${i}-${f.name}`}>
              <button type="button" onClick={() => onPick(f)} className="flex w-full items-center justify-between gap-3 bg-surface-2 px-4 py-3 text-left active:bg-surface-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{f.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {f.serving || '1 份'} · 蛋白 {fmtNum(f.protein, 1)} · 碳水 {fmtNum(f.carbs, 1)} · 脂肪 {fmtNum(f.fat, 1)}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular">{fmtNum(f.calories)} kcal</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {tab === 'common' && (
        <p className="text-[11px] leading-relaxed text-muted">
          数值为参考值，主要来自 SingHealth HealthXchange 营养师数据、USDA 食物数据库和产品标签；蛋白粉、V-Soy 无糖豆奶和部分饮料为估算，请按你买的品牌包装修改。选好后都可以自行修改。
        </p>
      )}

      <Button block onClick={onBack}>
        返回表单
      </Button>
    </div>
  );
}
