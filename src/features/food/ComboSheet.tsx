import { ChevronRight, Layers, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { Sheet } from '../../components/ui/Sheet';
import { BUILTIN_COMBOS } from '../../data/mealCombos';
import { useMealCombos } from '../../hooks/useData';
import { useSubmit } from '../../hooks/useSubmit';
import { addComboToDiary, deleteCombo } from '../../services/comboService';
import { MEALS, type ComboItem, type Meal } from '../../types';
import { fmtNum } from '../../utils/format';
import { MEAL_LABELS } from '../../utils/labels';
import { sumNutrition } from '../../utils/nutrition';
import { maxAmount, portion } from '../../utils/portion';

interface Props {
  open: boolean;
  onClose: () => void;
  date: string;
  meal: Meal;
}

interface Chosen {
  name: string;
  items: ComboItem[];
}

/** "燕麦片（干）Rolled Oats" → "燕麦片（干）" (drop the trailing English name). */
const shortName = (name: string) => name.replace(/\s*[A-Za-z][A-Za-z ,'()-]*$/, '') || name;

const totalOf = (items: { item: ComboItem; amount: number }[]) => sumNutrition(items.map(({ item, amount }) => portion(item, amount).nutrition));

export function ComboSheet({ open, onClose, date, meal }: Props) {
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const close = () => {
    setChosen(null);
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title={chosen ? chosen.name : '添加套餐'}>
      {open && (chosen ? <ComboEditor key={chosen.name} combo={chosen} date={date} defaultMeal={meal} onBack={() => setChosen(null)} onDone={close} /> : <ComboList meal={meal} onPick={setChosen} />)}
    </Sheet>
  );
}

function ComboList({ meal, onPick }: { meal: Meal; onPick: (c: Chosen) => void }) {
  const mine = useMealCombos();
  const confirm = useConfirm();
  const toast = useToast();
  // Show combos for this meal first.
  const builtin = [...BUILTIN_COMBOS].sort((a, b) => Number(b.meal === meal) - Number(a.meal === meal));

  const remove = async (id: number, name: string) => {
    if (!(await confirm({ title: `删除套餐“${name}”？`, message: '已经记录的饮食不受影响。', confirmLabel: '删除', destructive: true }))) return;
    await deleteCombo(id);
    toast('套餐已删除');
  };

  const row = (key: string | number, name: string, items: ComboItem[], tag: string | null, onDelete?: () => void) => {
    const total = totalOf(items.map((item) => ({ item, amount: item.amount })));
    return (
      <li key={key} className="flex items-stretch">
        <button type="button" onClick={() => onPick({ name, items })} className="flex min-w-0 flex-1 items-center gap-3 bg-surface-2 px-4 py-3 text-left active:bg-surface-3">
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate font-medium">{name}</span>
              {tag && <span className="shrink-0 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-muted">{tag}</span>}
            </span>
            <span className="block truncate text-xs text-muted">{items.map((i) => shortName(i.name)).join(' + ')}</span>
            <span className="block text-xs text-muted tabular">
              {fmtNum(total.calories)} kcal · 蛋白 {fmtNum(total.protein)} · 碳水 {fmtNum(total.carbs)} · 脂肪 {fmtNum(total.fat)}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-muted" />
        </button>
        {onDelete && (
          <button type="button" onClick={onDelete} aria-label={`删除套餐 ${name}`} className="grid w-11 shrink-0 place-items-center border-l border-line bg-surface-2 text-muted active:bg-surface-3">
            <Trash2 size={16} />
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">选一个套餐，可以先改份量再一次加入。在饮食日记里点某一餐的「存为套餐」，就能把常吃的组合存起来。</p>
      {mine && mine.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">我的套餐</p>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">{mine.map((c) => row(c.id!, c.name, c.items, c.meal ? MEAL_LABELS[c.meal] : null, () => void remove(c.id!, c.name)))}</ul>
        </div>
      )}
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">健身常用套餐</p>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">{builtin.map((c) => row(c.key, c.name, c.items, MEAL_LABELS[c.meal]))}</ul>
      </div>
    </div>
  );
}

function ComboEditor({ combo, date, defaultMeal, onBack, onDone }: { combo: Chosen; date: string; defaultMeal: Meal; onBack: () => void; onDone: () => void }) {
  const toast = useToast();
  const [busy, run] = useSubmit();
  const [meal, setMeal] = useState<Meal>(defaultMeal);
  const [rows, setRows] = useState(() => combo.items.map((item, i) => ({ key: i, item, text: String(item.amount), on: true })));

  const parsed = rows.map((r) => {
    const n = Number(r.text.replace(',', '.'));
    const ok = Number.isFinite(n) && n > 0 && n <= maxAmount(r.item);
    return { ...r, amount: n, ok };
  });
  const active = parsed.filter((r) => r.on);
  const invalid = active.some((r) => !r.ok);
  const total = totalOf(active.filter((r) => r.ok));

  const add = () =>
    void run(async () => {
      const n = await addComboToDiary(
        date,
        meal,
        active.map((r) => ({ item: r.item, amount: r.amount })),
      );
      toast(`已加入 ${n} 项到${MEAL_LABELS[meal]}`);
      onDone();
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label="餐次">
        {MEALS.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={meal === m} onClick={() => setMeal(m)} className={`h-10 rounded-xl text-[13px] font-medium transition ${meal === m ? 'bg-accent-gradient text-black' : 'text-muted'}`}>
            {MEAL_LABELS[m]}
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {parsed.map((r) => {
          const p = r.ok ? portion(r.item, r.amount) : null;
          return (
            <li key={r.key} className={`flex items-center gap-2 rounded-2xl border border-line bg-surface-2 p-3 ${r.on ? '' : 'opacity-40'}`}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{r.item.name}</span>
                <span className="block truncate text-[11px] text-muted tabular">{p ? `${fmtNum(p.nutrition.calories)} kcal · 蛋白 ${fmtNum(p.nutrition.protein, 1)} g` : '请输入有效数量'}</span>
              </span>
              <label className="flex shrink-0 items-center gap-1 text-sm text-muted">
                {!r.item.unit && '×'}
                <input
                  inputMode="decimal"
                  value={r.text}
                  disabled={!r.on}
                  onChange={(e) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, text: e.target.value } : x)))}
                  aria-label={`${r.item.name} 数量`}
                  className={`h-9 w-16 rounded-xl border bg-surface-3 px-2 text-center text-white outline-none ${r.ok ? 'border-line' : 'border-rose-500/60'}`}
                />
                <span className="w-5">{r.item.unit ?? ''}</span>
              </label>
              <button type="button" onClick={() => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, on: !x.on } : x)))} aria-label={r.on ? `这次不加 ${r.item.name}` : `加回 ${r.item.name}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted active:bg-surface-3">
                {r.on ? <X size={16} /> : <Layers size={15} />}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="rounded-2xl bg-accent/[0.06] px-4 py-3 text-sm tabular">
        合计 <span className="text-lg font-bold">{fmtNum(total.calories)}</span> kcal · 蛋白 {fmtNum(total.protein, 1)} · 碳水 {fmtNum(total.carbs, 1)} · 脂肪 {fmtNum(total.fat, 1)} g
      </div>
      <p className="text-[11px] text-muted">米、肉、鱼按生重（未煮）计算。加入后每样食物是单独一条记录，之后也可以分别修改。</p>

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button onClick={onBack}>返回</Button>
        <Button variant="primary" onClick={add} disabled={invalid || active.length === 0} loading={busy}>
          加入 {active.length} 项到{MEAL_LABELS[meal]}
        </Button>
      </div>
    </div>
  );
}
