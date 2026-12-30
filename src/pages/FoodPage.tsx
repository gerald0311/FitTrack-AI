import { ArrowLeft, BookmarkPlus, BookOpen, ChevronRight, Copy, Plus } from 'lucide-react';
import { useState } from 'react';
import { useConfirm, useToast } from '../components/feedback/context';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DateNav } from '../components/ui/DateNav';
import { EmptyState } from '../components/ui/EmptyState';
import { Loading } from '../components/ui/Loading';
import { PageHeader } from '../components/ui/PageHeader';
import { FoodFormSheet } from '../features/food/FoodForm';
import { FoodRow } from '../features/food/FoodRow';
import { NutritionSummary } from '../features/food/NutritionSummary';
import { QuickAddSheet } from '../features/food/QuickAddSheet';
import { SavedFoodSheet } from '../features/food/SavedFoodForm';
import { SaveComboSheet } from '../features/food/SaveComboSheet';
import { useFoodsOn, useSavedFoods, useSettings } from '../hooks/useData';
import { useSubmit } from '../hooks/useSubmit';
import { useToday } from '../hooks/useToday';
import { copyFoods } from '../services/foodService';
import { FOOD_GROUPS, MEALS, type FoodRecord, type Meal, type SavedFood } from '../types';
import { addDays, nowTime } from '../utils/date';
import { fmtNum } from '../utils/format';
import { MEAL_LABELS, suggestMeal } from '../utils/labels';
import { groupByMeal, sumNutrition } from '../utils/nutrition';

export function FoodPage() {
  const today = useToday();
  const [date, setDate] = useState(today);
  const [view, setView] = useState<'diary' | 'library'>('diary');
  const [quick, setQuick] = useState<Meal | null>(null);
  const [form, setForm] = useState<{ record: FoodRecord | null; meal?: Meal } | null>(null);

  if (view === 'library') return <Library onBack={() => setView('diary')} />;

  return (
    <>
      <PageHeader
        title="饮食"
        actions={
          <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setQuick(date === today ? suggestMeal(Number(nowTime().slice(0, 2))) : 'lunch')}>
            添加
          </Button>
        }
      />
      <Diary date={date} today={today} setDate={setDate} onAdd={setQuick} onEdit={(f) => setForm({ record: f })} onLibrary={() => setView('library')} />
      <QuickAddSheet open={quick !== null} onClose={() => setQuick(null)} date={date} meal={quick ?? 'lunch'} onManual={(meal) => setForm({ record: null, meal })} />
      <FoodFormSheet open={!!form} record={form?.record} defaultMeal={form?.meal} defaultDate={date} onClose={() => setForm(null)} />
    </>
  );
}

function Diary({ date, today, setDate, onAdd, onEdit, onLibrary }: { date: string; today: string; setDate: (d: string) => void; onAdd: (m: Meal) => void; onEdit: (f: FoodRecord) => void; onLibrary: () => void }) {
  const settings = useSettings();
  const foods = useFoodsOn(date);
  const prevFoods = useFoodsOn(addDays(date, -1));
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const [saveFor, setSaveFor] = useState<Meal | null>(null);
  if (!settings || !foods || !prevFoods) return <Loading />;
  const grouped = groupByMeal(foods);
  const prevGrouped = groupByMeal(prevFoods);

  const copyMeal = async (m: Meal) => {
    const list = prevGrouped[m];
    if (grouped[m].length > 0) {
      const ok = await confirm({ title: `再加一次前一天的${MEAL_LABELS[m]}？`, message: `会额外加上 ${list.length} 项。`, confirmLabel: '复制' });
      if (!ok) return;
    }
    await run(async () => {
      const n = await copyFoods(list, date);
      toast(`已复制 ${n} 项到${MEAL_LABELS[m]}`);
    });
  };

  return (
    <div className="space-y-3">
      <DateNav date={date} today={today} onChange={setDate} />
      <Card glow>
        <NutritionSummary totals={sumNutrition(foods)} settings={settings} />
      </Card>

      {MEALS.map((m) => {
        const items = grouped[m];
        const kcal = sumNutrition(items).calories;
        return (
          <Card key={m}>
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">
                {MEAL_LABELS[m]}
                {items.length > 0 && <span className="ml-2 text-sm font-normal text-muted tabular">{fmtNum(kcal)} kcal</span>}
              </h2>
              <button type="button" onClick={() => onAdd(m)} aria-label={`添加到${MEAL_LABELS[m]}`} className="flex h-9 items-center gap-1 rounded-xl bg-accent/15 px-3 text-sm font-medium text-accent active:scale-95">
                <Plus size={16} /> 添加
              </button>
            </div>
            {items.length > 0 && (
              <ul className="-mb-2 mt-1 divide-y divide-line">
                {items.map((f) => (
                  <FoodRow key={f.id} food={f} onClick={() => onEdit(f)} />
                ))}
              </ul>
            )}
            {items.length === 0 && prevGrouped[m].length > 0 && (
              <button type="button" disabled={busy} onClick={() => void copyMeal(m)} className="mt-2 flex items-center gap-1.5 text-xs text-accent active:opacity-70">
                <Copy size={13} /> 和前一天一样（{fmtNum(sumNutrition(prevGrouped[m]).calories)} kcal）
              </button>
            )}
            {items.length >= 2 && (
              <button type="button" onClick={() => setSaveFor(m)} className="mt-3 flex items-center gap-1.5 text-xs text-muted active:opacity-70">
                <BookmarkPlus size={13} /> 存为套餐
              </button>
            )}
          </Card>
        );
      })}

      <button type="button" onClick={onLibrary} className="flex w-full items-center justify-between rounded-2xl px-1 py-2 text-sm text-muted active:opacity-70">
        <span className="flex items-center gap-2">
          <BookOpen size={16} /> 管理我的常用食物
        </span>
        <ChevronRight size={16} />
      </button>

      <SaveComboSheet open={saveFor !== null} onClose={() => setSaveFor(null)} meal={saveFor ?? 'dinner'} foods={saveFor ? grouped[saveFor] : []} />
    </div>
  );
}

function Library({ onBack }: { onBack: () => void }) {
  const saved = useSavedFoods();
  const [sheet, setSheet] = useState<{ food: SavedFood | null } | null>(null);
  return (
    <>
      <header className="flex items-center gap-3 pb-4 pt-3">
        <button type="button" onClick={onBack} aria-label="返回饮食" className="grid size-11 place-items-center rounded-2xl bg-surface-2 active:scale-95">
          <ArrowLeft size={20} />
        </button>
        <h1 className="flex-1 text-[24px] font-bold">我的常用食物</h1>
        <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setSheet({ food: null })}>
          新增
        </Button>
      </header>
      {!saved ? (
        <Loading />
      ) : saved.length === 0 ? (
        <Card>
          <EmptyState icon={<BookOpen size={22} />} title="还没有自己的常用食物" message="拍照估算后勾选「存食物单」，或按右上角「新增」。存进来的食物会按 主食 / 蛋白质 / 蔬菜 分类，记饮食时可以自由组合。" />
        </Card>
      ) : (
        <div className="space-y-3">
          {FOOD_GROUPS.filter((g) => saved.some((f) => (f.group ?? '其他') === g)).map((g) => (
            <Card key={g}>
              <h2 className="mb-1 text-sm font-semibold">{g}</h2>
              <ul className="-mb-2 divide-y divide-line">
                {saved
                  .filter((f) => (f.group ?? '其他') === g)
                  .map((f) => (
                    <li key={f.id}>
                      <button type="button" onClick={() => setSheet({ food: f })} className="flex w-full items-center justify-between gap-3 py-3 text-left active:opacity-70">
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate font-medium">{f.name}</span>
                            {f.source === 'ai' && <span className="shrink-0 rounded bg-accent/15 px-1 text-[10px] text-accent">AI</span>}
                          </span>
                          <span className="block truncate text-xs text-muted">每 {f.unit ? `100 ${f.unit}` : f.serving || '1 份'}</span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular">{fmtNum(f.calories)} kcal</span>
                      </button>
                    </li>
                  ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
      <SavedFoodSheet open={!!sheet} food={sheet?.food} onClose={() => setSheet(null)} />
    </>
  );
}
