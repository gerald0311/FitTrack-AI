import { BookOpen, Plus, UtensilsCrossed } from 'lucide-react';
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
  if (!settings || !foods) return <Loading />;
  const grouped = groupByMeal(foods);
  return (
    <div className="space-y-4">
      <DateNav date={date} today={today} onChange={setDate} />
      <Card glow>
        <NutritionSummary totals={sumNutrition(foods)} settings={settings} />
      </Card>
      {MEALS.map((m) => {
        const items = grouped[m];
        const kcal = sumNutrition(items).calories;
        return (
          <Card key={m}>
            <CardHeader
              title={MEAL_LABELS[m]}
              subtitle={items.length ? `${fmtNum(kcal)} kcal` : '暂无记录'}
              action={
                <button type="button" onClick={() => onAdd(m)} aria-label={`添加到${MEAL_LABELS[m]}`} className="grid size-9 place-items-center rounded-xl bg-accent/15 text-accent active:scale-95">
                  <Plus size={18} />
                </button>
              }
            />
            {items.length > 0 && (
              <ul className="-mb-2 -mt-1 divide-y divide-line">
                {items.map((f) => (
                  <FoodRow key={f.id} food={f} onClick={() => onEdit(f)} />
                ))}
              </ul>
            )}
          </Card>
        );
      })}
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
