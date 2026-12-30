import { Camera, Check, ChevronRight, Layers, PenLine, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { Sheet } from '../../components/ui/Sheet';
import { FOOD_CATALOG } from '../../data/foodCatalog';
import { BUILTIN_COMBOS } from '../../data/mealCombos';
import { useMealCombos, useSavedFoods } from '../../hooks/useData';
import { useSubmit } from '../../hooks/useSubmit';
import { deleteCombo } from '../../services/comboService';
import { addFood } from '../../services/foodService';
import { FOOD_GROUPS, MEALS, type ComboItem, type FoodGroup, type Meal } from '../../types';
import { fmtNum } from '../../utils/format';
import { MEAL_LABELS } from '../../utils/labels';
import { defaultAmount, maxAmount, portion } from '../../utils/portion';
import { ComboEditor, shortName, totalOf, type Chosen } from './ComboEditor';
import { PhotoEstimate } from '../ai/PhotoEstimate';
import { getAiConfig } from '../../services/aiService';
import { FoodPicker, type PickableFood } from './FoodPicker';

interface Props {
  open: boolean;
  onClose: () => void;
  date: string;
  meal: Meal;
  /** Open the full manual form instead (custom food). */
  onManual: (meal: Meal) => void;
}

type Step = { kind: 'browse' } | { kind: 'combo'; combo: Chosen } | { kind: 'food'; food: PickableFood } | { kind: 'catalog' } | { kind: 'photo' };

export interface Added {
  name: string;
  kcal: number;
}

/** The simple way to log food: pick a combo or a food, set the amount, add. */
export function QuickAddSheet({ open, onClose, date, meal, onManual }: Props) {
  const [step, setStep] = useState<Step>({ kind: 'browse' });
  const [currentMeal, setCurrentMeal] = useState<Meal>(meal);
  const [lastOpen, setLastOpen] = useState(false);
  const [added, setAdded] = useState<Added[]>([]);
  // Reset each time the sheet opens.
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setStep({ kind: 'browse' });
      setCurrentMeal(meal);
      setAdded([]);
    }
  }
  /** Single foods: stay open so a meal can be built from several items (饭 + 肉 + 菜). */
  const addedOne = (items: Added[]) => {
    setAdded((a) => [...a, ...items]);
    setStep({ kind: 'browse' });
  };
  const back = () => setStep({ kind: 'browse' });
  const title = step.kind === 'combo' ? step.combo.name : step.kind === 'food' ? '份量' : step.kind === 'photo' ? '拍照估算' : `添加到${MEAL_LABELS[currentMeal]}`;

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open && step.kind === 'browse' && (
        <Browse
          meal={currentMeal}
          setMeal={setCurrentMeal}
          onCombo={(combo) => setStep({ kind: 'combo', combo })}
          onFood={(food) => setStep({ kind: 'food', food })}
          onCatalog={() => setStep({ kind: 'catalog' })}
          onPhoto={() => setStep({ kind: 'photo' })}
          added={added}
          onFinish={onClose}
          onManual={() => {
            onClose();
            onManual(currentMeal);
          }}
        />
      )}
      {open && step.kind === 'catalog' && <CatalogStep onPick={(food) => setStep({ kind: 'food', food })} onBack={back} />}
      {open && step.kind === 'combo' && <ComboEditor combo={step.combo} date={date} defaultMeal={currentMeal} onBack={back} onDone={onClose} />}
      {open && step.kind === 'food' && <AmountStep food={step.food} date={date} meal={currentMeal} onBack={back} onDone={(a) => addedOne([a])} />}
      {open && step.kind === 'photo' && <PhotoEstimate date={date} meal={currentMeal} onBack={back} onDone={addedOne} />}
    </Sheet>
  );
}

function CatalogStep({ onPick, onBack }: { onPick: (f: PickableFood) => void; onBack: () => void }) {
  const saved = useSavedFoods();
  return <FoodPicker saved={saved} onPick={onPick} onBack={onBack} />;
}

interface ComboRow {
  key: string;
  id?: number;
  name: string;
  meal: Meal | null;
  items: ComboItem[];
}

function Browse({ meal, setMeal, onCombo, onFood, onCatalog, onManual, onPhoto, added, onFinish }: { meal: Meal; setMeal: (m: Meal) => void; onCombo: (c: Chosen) => void; onFood: (f: PickableFood) => void; onCatalog: () => void; onManual: () => void; onPhoto: () => void; added: Added[]; onFinish: () => void }) {
  const [group, setGroup] = useState<FoodGroup | 'all'>('all');
  const aiReady = !!getAiConfig().apiKey;
  const mine = useMealCombos();
  const saved = useSavedFoods();
  const confirm = useConfirm();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const combos: ComboRow[] = useMemo(() => {
    const all: ComboRow[] = [...(mine ?? []).map((c) => ({ key: `m${c.id}`, id: c.id, name: c.name, meal: c.meal, items: c.items })), ...BUILTIN_COMBOS.map((c) => ({ key: c.key, name: c.name, meal: c.meal, items: c.items }))];
    // This meal's combos first, then the rest.
    return all.sort((a, b) => Number(b.meal === meal) - Number(a.meal === meal));
  }, [mine, meal]);

  // My food list: my own foods (incl. AI-saved) + built-in staples, filterable by group.
  const usual: PickableFood[] = useMemo(() => {
    const all: PickableFood[] = [...(saved ?? []).map((f) => ({ ...f, group: f.group ?? ('其他' as const) })), ...FOOD_CATALOG.filter((f) => f.group)];
    return group === 'all' ? all : all.filter((f) => f.group === group);
  }, [saved, group]);

  const results = useMemo(() => {
    if (!q) return null;
    const match = (n: string) => n.toLowerCase().includes(q);
    return {
      combos: combos.filter((c) => match(c.name)),
      foods: [...(saved ?? []), ...FOOD_CATALOG].filter((f) => match(f.name)).slice(0, 40),
    };
  }, [q, combos, saved]);

  const removeCombo = async (c: ComboRow) => {
    if (c.id === undefined) return;
    if (!(await confirm({ title: `删除套餐“${c.name}”？`, message: '已经记录的饮食不受影响。', confirmLabel: '删除', destructive: true }))) return;
    await deleteCombo(c.id);
    toast('套餐已删除');
  };

  const comboList = (list: ComboRow[]) => (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
      {list.map((c) => {
        const t = totalOf(c.items.map((item) => ({ item, amount: item.amount })));
        return (
          <li key={c.key} className="flex items-stretch">
            <button type="button" onClick={() => onCombo({ name: c.name, items: c.items })} className="flex min-w-0 flex-1 items-center gap-3 bg-surface-2 px-4 py-3 text-left active:bg-surface-3">
              <Layers size={18} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{c.name}</span>
                <span className="block truncate text-xs text-muted">{c.items.map((i) => shortName(i.name)).join(' + ')}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular">{fmtNum(t.calories)}</span>
            </button>
            {c.id !== undefined && (
              <button type="button" onClick={() => void removeCombo(c)} aria-label={`删除套餐 ${c.name}`} className="grid w-10 shrink-0 place-items-center border-l border-line bg-surface-2 text-muted active:bg-surface-3">
                <Trash2 size={15} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );

  const foodList = (list: PickableFood[]) => (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
      {list.map((f, i) => (
        <li key={f.id ?? `${i}-${f.name}`}>
          <button type="button" onClick={() => onFood(f)} className="flex w-full items-center justify-between gap-3 bg-surface-2 px-4 py-3 text-left active:bg-surface-3">
            <span className="min-w-0">
              <span className="block truncate font-medium">{shortName(f.name)}</span>
              <span className="block truncate text-xs text-muted">每 {f.unit ? `100 ${f.unit}` : f.serving || '份'}</span>
            </span>
            <span className="shrink-0 text-sm font-semibold tabular">{fmtNum(f.calories)}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label="餐次">
        {MEALS.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={meal === m} onClick={() => setMeal(m)} className={`h-10 rounded-xl text-[13px] font-medium transition ${meal === m ? 'bg-accent-gradient text-black' : 'text-muted'}`}>
            {MEAL_LABELS[m]}
          </button>
        ))}
      </div>
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索食物或套餐" aria-label="搜索食物或套餐" className="h-12 w-full rounded-2xl border border-line bg-surface-2 pl-11 pr-4 outline-none focus:border-accent/60" />
      </div>

      {!results && (
        <button type="button" onClick={onPhoto} className="flex w-full items-center gap-3 rounded-2xl border border-accent/25 bg-accent/[0.07] px-4 py-3 text-left active:scale-[0.99]">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-gradient text-black">
            <Camera size={20} />
          </span>
          <span className="flex-1">
            <span className="block font-semibold">拍照估算热量</span>
            <span className="block text-xs text-muted">{aiReady ? 'AI 帮你拆成 饭 / 肉 / 菜，估算份量和热量' : '需要先在「设置」里填入 Google Gemini API key'}</span>
          </span>
          <ChevronRight size={18} className="text-muted" />
        </button>
      )}

      {results ? (
        <>
          {results.combos.length > 0 && comboList(results.combos)}
          {results.foods.length > 0 ? foodList(results.foods) : results.combos.length === 0 && <p className="py-6 text-center text-sm text-muted">找不到「{query}」，可以用下面的「自己输入」。</p>}
        </>
      ) : (
        <>
          <section>
            <h3 className="mb-1.5 text-xs font-medium text-muted">套餐 · 一次加入整顿饭</h3>
            {comboList(combos)}
          </section>
          <section>
            <h3 className="mb-1.5 text-xs font-medium text-muted">我的食物单 · 可以一样一样加，自由组合</h3>
            <div className="no-scrollbar -mx-5 mb-2 flex gap-1.5 overflow-x-auto px-5" role="radiogroup" aria-label="食物分类">
              {(['all', ...FOOD_GROUPS] as const).map((g) => (
                <button key={g} type="button" role="radio" aria-checked={group === g} onClick={() => setGroup(g)} className={`h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium ${group === g ? 'bg-accent-gradient text-black' : 'bg-surface-2 text-muted'}`}>
                  {g === 'all' ? '全部' : g}
                </button>
              ))}
            </div>
            {usual.length ? foodList(usual) : <p className="py-4 text-center text-sm text-muted">这个分类还没有食物</p>}
          </section>
          <button type="button" onClick={onCatalog} className="flex w-full items-center justify-between rounded-2xl bg-surface-2 px-4 py-3 text-left text-sm active:bg-surface-3">
            <span>
              更多食物
              <span className="block text-xs text-muted">椰浆饭、炒粿条、云吞面等 80 多种</span>
            </span>
            <ChevronRight size={18} className="text-muted" />
          </button>
        </>
      )}

      <Button block icon={<PenLine size={16} />} onClick={onManual}>
        自己输入（自定义食物）
      </Button>

      {added.length > 0 && (
        <div className="sticky bottom-0 -mx-5 -mb-4 flex items-center gap-3 border-t border-line bg-surface/95 px-5 py-3 backdrop-blur">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-gradient text-black">
            <Check size={16} />
          </span>
          <span className="min-w-0 flex-1 text-sm">
            已加入 {added.length} 项 · {fmtNum(added.reduce((a, x) => a + x.kcal, 0))} kcal
            <span className="block truncate text-xs text-muted">{added.map((a) => shortName(a.name)).join('、')}</span>
          </span>
          <Button variant="primary" size="sm" onClick={onFinish}>
            完成
          </Button>
        </div>
      )}
    </div>
  );
}

function AmountStep({ food, date, meal, onBack, onDone }: { food: PickableFood; date: string; meal: Meal; onBack: () => void; onDone: (a: Added) => void }) {
  const toast = useToast();
  const [busy, run] = useSubmit();
  const [text, setText] = useState(String(defaultAmount(food)));
  const n = Number(text.replace(',', '.'));
  const ok = Number.isFinite(n) && n > 0 && n <= maxAmount(food);
  const p = ok ? portion(food, n) : null;
  const chips = food.unit ? [50, 100, 150, 200] : [0.5, 1, 1.5, 2];

  const add = () =>
    void run(async () => {
      if (!p) return;
      await addFood({ date, meal, name: food.name, serving: p.serving, ...p.nutrition, savedFoodId: food.id });
      toast(`已加入${MEAL_LABELS[meal]}`);
      onDone({ name: food.name, kcal: p.nutrition.calories });
    });

  return (
    <div className="space-y-4">
      <div>
        <p className="text-lg font-semibold">{shortName(food.name)}</p>
        <p className="text-xs text-muted">每 {food.unit ? `100 ${food.unit}` : food.serving || '份'}：{fmtNum(food.calories)} kcal</p>
      </div>
      <label className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 px-4">
        <span className="text-sm text-muted">{food.unit ? (food.unit === 'ml' ? '多少毫升' : '多少克') : '几份'}</span>
        <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} aria-label="数量" className={`h-14 min-w-0 flex-1 bg-transparent text-right text-2xl font-bold outline-none tabular ${ok ? '' : 'text-rose-300'}`} />
        <span className="w-8 text-muted">{food.unit ?? '份'}</span>
      </label>
      <div className="grid grid-cols-4 gap-2">
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => setText(String(c))} className={`h-10 rounded-xl text-sm font-medium ${n === c ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-muted'}`}>
            {c}
            {food.unit ?? ''}
          </button>
        ))}
      </div>
      <div className="rounded-2xl bg-accent/[0.06] p-4 text-center">
        <p className="text-3xl font-bold tabular">{p ? fmtNum(p.nutrition.calories) : '—'}</p>
        <p className="text-xs text-muted">kcal</p>
        {p && (
          <p className="mt-1 text-xs text-muted tabular">
            蛋白质 {fmtNum(p.nutrition.protein, 1)} g · 碳水 {fmtNum(p.nutrition.carbs, 1)} g · 脂肪 {fmtNum(p.nutrition.fat, 1)} g
          </p>
        )}
      </div>
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button onClick={onBack}>返回</Button>
        <Button variant="primary" onClick={add} disabled={!ok} loading={busy}>
          加入{MEAL_LABELS[meal]}
        </Button>
      </div>
    </div>
  );
}
