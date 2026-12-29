import { BookmarkPlus, BookOpen, Copy, Layers, Plus, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { DateNav } from '../components/ui/DateNav';
import { EmptyState } from '../components/ui/EmptyState';
import { Loading } from '../components/ui/Loading';
import { PageHeader } from '../components/ui/PageHeader';
import { Segmented } from '../components/ui/Segmented';
import { FoodFormSheet } from '../features/food/FoodForm';
import { FoodRow } from '../features/food/FoodRow';
import { NutritionSummary } from '../features/food/NutritionSummary';
import { SavedFoodSheet } from '../features/food/SavedFoodForm';
import { WaterCard } from '../features/water/WaterCard';
import { ComboSheet } from '../features/food/ComboSheet';
import { SaveComboSheet } from '../features/food/SaveComboSheet';
import { useConfirm, useToast } from '../components/feedback/context';
import { useSubmit } from '../hooks/useSubmit';
import { copyFoods } from '../services/foodService';
import { addDays } from '../utils/date';
import { useFoodsOn, useSavedFoods, useSettings } from '../hooks/useData';
import { useToday } from '../hooks/useToday';
import { MEALS, type FoodRecord, type Meal, type SavedFood } from '../types';
import { fmtNum } from '../utils/format';
import { MEAL_LABELS } from '../utils/labels';
import { groupByMeal, sumNutrition } from '../utils/nutrition';

type Tab = 'diary' | 'library';

export function FoodPage() {
  const today = useToday();
  const [tab, setTab] = useState<Tab>('diary');
  const [date, setDate] = useState(today);
  const [foodSheet, setFoodSheet] = useState<{ record: FoodRecord | null; meal?: Meal } | null>(null);
  const [savedSheet, setSavedSheet] = useState<{ food: SavedFood | null } | null>(null);

  return (
    <>
      <PageHeader
        title="饮食"
        subtitle="饮食日记"
        actions={
          <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => (tab === 'diary' ? setFoodSheet({ record: null }) : setSavedSheet({ food: null }))}>
            {tab === 'diary' ? '添加食物' : '新增'}
          </Button>
        }
      />
      <Segmented
        label="饮食视图"
        className="mb-4"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'diary', label: '日记' },
          { value: 'library', label: '常用食物' },
        ]}
      />
      {tab === 'diary' ? (
        <Diary date={date} today={today} setDate={setDate} onAdd={(meal) => setFoodSheet({ record: null, meal })} onEdit={(f) => setFoodSheet({ record: f })} />
      ) : (
        <Library onEdit={(food) => setSavedSheet({ food })} onAdd={() => setSavedSheet({ food: null })} />
      )}
      <FoodFormSheet open={!!foodSheet} record={foodSheet?.record} defaultMeal={foodSheet?.meal} defaultDate={date} onClose={() => setFoodSheet(null)} />
      <SavedFoodSheet open={!!savedSheet} food={savedSheet?.food} onClose={() => setSavedSheet(null)} />
    </>
  );
}

function Diary({ date, today, setDate, onAdd, onEdit }: { date: string; today: string; setDate: (d: string) => void; onAdd: (m: Meal) => void; onEdit: (f: FoodRecord) => void }) {
  const settings = useSettings();
  const foods = useFoodsOn(date);
  const prevDate = addDays(date, -1);
  const prevFoods = useFoodsOn(prevDate);
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const [comboFor, setComboFor] = useState<Meal | null>(null);
  const [saveFor, setSaveFor] = useState<Meal | null>(null);
  if (!settings || !foods || !prevFoods) return <Loading />;
  const grouped = groupByMeal(foods);
  const prevGrouped = groupByMeal(prevFoods);

  const copyMeal = async (m: Meal) => {
    const list = prevGrouped[m];
    if (grouped[m].length > 0) {
      const ok = await confirm({ title: `再加一次前一天的${MEAL_LABELS[m]}？`, message: `${MEAL_LABELS[m]}已经有记录，复制会额外加上 ${list.length} 项。`, confirmLabel: '复制' });
      if (!ok) return;
    }
    await run(async () => {
      const n = await copyFoods(list, date);
      toast(`已复制 ${n} 项到${MEAL_LABELS[m]}`);
    });
  };
  return (
    <div className="space-y-4">
      <DateNav date={date} today={today} onChange={setDate} />
      <Card glow>
        <NutritionSummary totals={sumNutrition(foods)} settings={settings} />
      </Card>
      <WaterCard date={date} />
      {MEALS.map((m) => {
        const items = grouped[m];
        const kcal = sumNutrition(items).calories;
        return (
          <Card key={m}>
            <CardHeader
              title={MEAL_LABELS[m]}
              subtitle={items.length ? `${fmtNum(kcal)} kcal` : '暂无记录'}
              action={
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => setComboFor(m)} aria-label={`给${MEAL_LABELS[m]}添加套餐`} className="flex h-9 items-center gap-1 rounded-xl bg-surface-2 px-2.5 text-xs font-medium text-white/85 active:scale-95">
                    <Layers size={15} /> 套餐
                  </button>
                  <button type="button" onClick={() => onAdd(m)} aria-label={`添加到${MEAL_LABELS[m]}`} className="grid size-9 place-items-center rounded-xl bg-accent/15 text-accent active:scale-95">
                    <Plus size={18} />
                  </button>
                </div>
              }
            />
            {prevGrouped[m].length > 0 && items.length === 0 && (
              <button type="button" disabled={busy} onClick={() => void copyMeal(m)} className="-mt-1 flex items-center gap-1.5 text-xs font-medium text-accent active:opacity-70">
                <Copy size={13} /> 复制前一天的{MEAL_LABELS[m]}（{prevGrouped[m].length} 项 · {fmtNum(sumNutrition(prevGrouped[m]).calories)} kcal）
              </button>
            )}
            {items.length > 0 && (
              <ul className="-mb-2 -mt-1 divide-y divide-line">
                {items.map((f) => (
                  <FoodRow key={f.id} food={f} onClick={() => onEdit(f)} />
                ))}
              </ul>
            )}
            {items.length > 0 && (
              <button type="button" onClick={() => setSaveFor(m)} className="mt-3 flex items-center gap-1.5 text-xs text-muted active:opacity-70">
                <BookmarkPlus size={13} /> 存为套餐，下次一键加入
              </button>
            )}
          </Card>
        );
      })}
      <ComboSheet open={comboFor !== null} onClose={() => setComboFor(null)} date={date} meal={comboFor ?? 'breakfast'} />
      <SaveComboSheet open={saveFor !== null} onClose={() => setSaveFor(null)} meal={saveFor ?? 'dinner'} foods={saveFor ? grouped[saveFor] : []} />
    </div>
  );
}

function Library({ onEdit, onAdd }: { onEdit: (f: SavedFood) => void; onAdd: () => void }) {
  const saved = useSavedFoods();
  if (!saved) return <Loading />;
  if (saved.length === 0)
    return (
      <Card>
        <EmptyState
          icon={<BookOpen size={22} />}
          title="常用食物库是空的"
          message="把常吃的食物存起来，记录时一键选择。"
          action={
            <Button variant="primary" icon={<Plus size={16} />} onClick={onAdd}>
              添加食物
            </Button>
          }
        />
      </Card>
    );
  return (
    <Card>
      <CardHeader title="常用食物" subtitle={`${saved.length} 项 · 点击编辑`} icon={<UtensilsCrossed size={16} />} />
      <ul className="-mb-2 divide-y divide-line">
        {saved.map((f) => (
          <li key={f.id}>
            <button type="button" onClick={() => onEdit(f)} className="flex w-full items-center justify-between gap-3 py-3 text-left active:opacity-70">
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
    </Card>
  );
}
