import { Layers, X } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { useSubmit } from '../../hooks/useSubmit';
import { addComboToDiary } from '../../services/comboService';
import { MEALS, type ComboItem, type Meal } from '../../types';
import { fmtNum } from '../../utils/format';
import { MEAL_LABELS } from '../../utils/labels';
import { sumNutrition } from '../../utils/nutrition';
import { maxAmount, portion } from '../../utils/portion';

export interface Chosen {
  name: string;
  items: ComboItem[];
}

/** "燕麦片（干）Rolled Oats" → "燕麦片（干）" (drop the trailing English name). */
export const shortName = (name: string) => name.replace(/\s*[A-Za-z][A-Za-z ,'()-]*$/, '') || name;

export const totalOf = (items: { item: ComboItem; amount: number }[]) => sumNutrition(items.map(({ item, amount }) => portion(item, amount).nutrition));

export function ComboEditor({ combo, date, defaultMeal, onBack, onDone }: { combo: Chosen; date: string; defaultMeal: Meal; onBack: () => void; onDone: () => void }) {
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
                <span className="block truncate text-sm font-medium">{shortName(r.item.name)}</span>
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
