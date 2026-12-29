import { BookmarkPlus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { useSubmit } from '../../hooks/useSubmit';
import { addFood, deleteFood, updateFood, upsertSavedFoodByName } from '../../services/foodService';
import { MEALS, type FoodRecord, type Meal } from '../../types';
import { nowTime, todayISO } from '../../utils/date';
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
  const [meal, setMeal] = useState<Meal>(record?.meal ?? defaultMeal ?? suggestMeal(Number(nowTime().slice(0, 2))));
  const [date, setDate] = useState(record?.date ?? defaultDate ?? todayISO());
  const [name, setName] = useState(record?.name ?? '');
  const [serving, setServing] = useState(record?.serving ?? '');
  const [nut, setNut] = useState<NutritionText>(record ? nutritionToText(record) : emptyNutritionText);
  const [saveToLibrary, setSaveToLibrary] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseNutrition(nut);
    const errs = { name: checkText(name, '食物名称'), serving: checkText(serving, '份量', 60, false), date: checkDate(date), ...parsed.errors };
    setErrors(errs);
    if (hasErrors(errs) || !parsed.value) return;
    const value = parsed.value;
    void run(async () => {
      try {
        const input = { date, meal, name, serving, ...value, savedFoodId: record?.savedFoodId };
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
