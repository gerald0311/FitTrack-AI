import { BookmarkPlus, Library, Search, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { useSavedFoods } from '../../hooks/useData';
import { useSubmit } from '../../hooks/useSubmit';
import { addFood, deleteFood, updateFood, upsertSavedFoodByName } from '../../services/foodService';
import { MEALS, type FoodRecord, type Meal, type SavedFood } from '../../types';
import { nowTime, todayISO } from '../../utils/date';
import { fmtNum } from '../../utils/format';
import { MEAL_LABELS, suggestMeal } from '../../utils/labels';
import { checkDate, checkText, hasErrors } from '../../utils/validation';
import { emptyNutritionText, NutritionFields, type NutritionText } from './NutritionFields';
import { nutritionToText, parseNutrition } from './parseNutrition';

interface Props {
  open: boolean;
  onClose: () => void;
  record?: FoodRecord | null;
  defaultDate?: string;
  defaultMeal?: Meal;
}

export function FoodFormSheet({ open, onClose, record, defaultDate, defaultMeal }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={record ? '编辑食物' : '添加食物'}>
      {open && <FoodFormBody key={record?.id ?? 'new'} record={record ?? null} defaultDate={defaultDate} defaultMeal={defaultMeal} onDone={onClose} />}
    </Sheet>
  );
}

function FoodFormBody({ record, defaultDate, defaultMeal, onDone }: { record: FoodRecord | null; defaultDate?: string; defaultMeal?: Meal; onDone: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const saved = useSavedFoods();
  const [meal, setMeal] = useState<Meal>(record?.meal ?? defaultMeal ?? suggestMeal(Number(nowTime().slice(0, 2))));
  const [date, setDate] = useState(record?.date ?? defaultDate ?? todayISO());
  const [name, setName] = useState(record?.name ?? '');
  const [serving, setServing] = useState(record?.serving ?? '');
  const [nut, setNut] = useState<NutritionText>(record ? nutritionToText(record) : emptyNutritionText);
  const [saveToLibrary, setSaveToLibrary] = useState(false);
  const [picker, setPicker] = useState(false);
  const [query, setQuery] = useState('');
  const [base, setBase] = useState<SavedFood | null>(null);
  const [qty, setQty] = useState('1');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (saved ?? []).filter((f) => !q || f.name.toLowerCase().includes(q));
  }, [saved, query]);

  const applyQty = (food: SavedFood, q: number) => {
    const r1 = (n: number) => String(Math.round(n * q * 10) / 10);
    setNut({ calories: String(Math.round(food.calories * q)), protein: r1(food.protein), carbs: r1(food.carbs), fat: r1(food.fat) });
    setServing(q === 1 ? food.serving : `${q} × ${food.serving || '份'}`);
  };

  const pick = (food: SavedFood) => {
    setBase(food);
    setQty('1');
    setName(food.name);
    applyQty(food, 1);
    setPicker(false);
    setQuery('');
  };

  const changeQty = (v: string) => {
    setQty(v);
    const q = Number(v.replace(',', '.'));
    if (base && Number.isFinite(q) && q > 0 && q <= 50) applyQty(base, q);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseNutrition(nut);
    const errs = { name: checkText(name, '食物名称'), serving: checkText(serving, '份量', 60, false), date: checkDate(date), ...parsed.errors };
    setErrors(errs);
    if (hasErrors(errs) || !parsed.value) return;
    const value = parsed.value;
    void run(async () => {
      try {
        const input = { date, meal, name, serving, ...value, savedFoodId: base?.id ?? record?.savedFoodId };
        if (record?.id !== undefined) await updateFood(record.id, input);
        else await addFood(input);
        if (saveToLibrary) await upsertSavedFoodByName({ name, serving, ...value });
        toast(record ? '食物已更新' : `已添加到${MEAL_LABELS[meal]}`);
        onDone();
      } catch (err) {
        console.error(err);
        toast('保存失败，请重试。', 'error');
      }
    });
  };

  const remove = async () => {
    if (record?.id === undefined) return;
    const ok = await confirm({ title: '删除这条饮食记录？', message: `${record.name} · ${record.calories} kcal`, confirmLabel: '删除', destructive: true });
    if (!ok) return;
    await run(async () => {
      await deleteFood(record.id!);
      toast('已删除');
      onDone();
    });
  };

  if (picker) {
    return (
      <div className="space-y-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索常用食物"
            className="h-12 w-full rounded-2xl border border-line bg-surface-2 pl-11 pr-4 outline-none focus:border-accent/60"
            autoFocus
          />
        </div>
        {saved === undefined ? null : filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">{saved.length === 0 ? '常用食物库是空的。添加食物时勾选“保存到常用食物”，或在「常用食物」页新增。' : '没有匹配的食物。'}</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {filtered.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => pick(f)} className="flex w-full items-center justify-between gap-3 bg-surface-2 px-4 py-3 text-left active:bg-surface-3">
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
        <Button block onClick={() => setPicker(false)}>
          返回表单
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label="餐次">
        {MEALS.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={meal === m}
            onClick={() => setMeal(m)}
            className={`h-10 rounded-xl text-[13px] font-medium transition ${meal === m ? 'bg-accent-gradient text-black' : 'text-muted'}`}
          >
            {MEAL_LABELS[m]}
          </button>
        ))}
      </div>

      <Button block icon={<Library size={16} />} onClick={() => setPicker(true)}>
        从常用食物中选择
      </Button>

      {base && (
        <div className="flex items-center gap-3 rounded-2xl border border-accent/20 bg-accent/5 px-4 py-2.5">
          <p className="min-w-0 flex-1 truncate text-sm">
            来自常用食物：<span className="font-medium">{base.name}</span>
          </p>
          <label className="flex items-center gap-2 text-sm text-muted">
            ×
            <input inputMode="decimal" value={qty} onChange={(e) => changeQty(e.target.value)} aria-label="份数" className="h-9 w-16 rounded-xl border border-line bg-surface-2 px-2 text-center text-white outline-none" />
          </label>
        </div>
      )}

      <TextField label="食物名称" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="例如 椰浆饭" autoComplete="off" />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="份量 / 数量" value={serving} onChange={(e) => setServing(e.target.value)} error={errors.serving} placeholder="例如 1 盘、200 g" />
        <TextField label="日期" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} />
      </div>
      <NutritionFields value={nut} onChange={setNut} errors={errors} />

      <label className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
        <input type="checkbox" checked={saveToLibrary} onChange={(e) => setSaveToLibrary(e.target.checked)} className="size-5 accent-lime-400" />
        <BookmarkPlus size={16} className="text-muted" />
        保存到常用食物
      </label>

      <div className="flex gap-2 pt-1">
        {record && <Button variant="danger" onClick={remove} icon={<Trash2 size={16} />} aria-label="删除食物" disabled={busy} />}
        <Button type="submit" variant="primary" block loading={busy}>
          {record ? '保存修改' : '添加食物'}
        </Button>
      </div>
    </form>
  );
}
