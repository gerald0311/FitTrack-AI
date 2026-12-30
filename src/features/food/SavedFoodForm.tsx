import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { useSubmit } from '../../hooks/useSubmit';
import { addSavedFood, deleteSavedFood, updateSavedFood } from '../../services/foodService';
import { FOOD_GROUPS, type FoodGroup, type SavedFood } from '../../types';
import { Segmented } from '../../components/ui/Segmented';
import { checkText, hasErrors } from '../../utils/validation';
import { emptyNutritionText, NutritionFields, type NutritionText } from './NutritionFields';
import { nutritionToText, parseNutrition } from './parseNutrition';

export function SavedFoodSheet({ open, onClose, food }: { open: boolean; onClose: () => void; food?: SavedFood | null }) {
  return (
    <Sheet open={open} onClose={onClose} title={food ? '编辑常用食物' : '新增常用食物'}>
      {open && <SavedFoodBody key={food?.id ?? 'new'} food={food ?? null} onDone={onClose} />}
    </Sheet>
  );
}

function SavedFoodBody({ food, onDone }: { food: SavedFood | null; onDone: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const [name, setName] = useState(food?.name ?? '');
  const [serving, setServing] = useState(food?.serving ?? '');
  const [group, setGroup] = useState<FoodGroup>(food?.group ?? '其他');
  const [per100, setPer100] = useState<'serving' | 'g' | 'ml'>(food?.unit ?? 'serving');
  const [nut, setNut] = useState<NutritionText>(food ? nutritionToText(food) : emptyNutritionText);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseNutrition(nut);
    const errs = { name: checkText(name, '食物名称'), serving: per100 === 'serving' ? checkText(serving, '份量', 60, false) : undefined, ...parsed.errors };
    setErrors(errs);
    if (hasErrors(errs) || !parsed.value) return;
    const value = parsed.value;
    void run(async () => {
      try {
        const extra = { group, unit: per100 === 'serving' ? undefined : per100, source: food?.source ?? ('manual' as const) };
        const srv = per100 === 'serving' ? serving : `100 ${per100}`;
        if (food?.id !== undefined) await updateSavedFood(food.id, { name, serving: srv, ...value, ...extra });
        else await addSavedFood({ name, serving: srv, ...value, ...extra });
        toast(food ? '常用食物已更新' : '已加入常用食物');
        onDone();
      } catch (err) {
        console.error(err);
        toast('保存失败，请重试。', 'error');
      }
    });
  };

  const remove = async () => {
    if (food?.id === undefined) return;
    const ok = await confirm({ title: `从常用食物中删除“${food.name}”？`, message: '已记录的饮食不受影响。', confirmLabel: '删除', destructive: true });
    if (!ok) return;
    await run(async () => {
      await deleteSavedFood(food.id!);
      toast('已从常用食物移除');
      onDone();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField label="食物名称" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="例如 希腊酸奶" autoComplete="off" />
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">分类</p>
        <div className="flex flex-wrap gap-1.5">
          {FOOD_GROUPS.map((g) => (
            <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={`h-8 rounded-full px-3 text-[13px] ${group === g ? 'bg-accent-gradient font-semibold text-black' : 'bg-surface-2 text-muted'}`}>
              {g}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">下面的营养数字是</p>
        <Segmented label="营养数字的单位" value={per100} onChange={setPer100} options={[{ value: 'serving', label: '每一份' }, { value: 'g', label: '每 100 g' }, { value: 'ml', label: '每 100 ml' }]} />
      </div>
      {per100 === 'serving' && <TextField label="一份是多少" value={serving} onChange={(e) => setServing(e.target.value)} error={errors.serving} placeholder="例如 1 杯、1 包 (70 g)" />}
      <NutritionFields value={nut} onChange={setNut} errors={errors} />
      <div className="flex gap-2 pt-1">
        {food && <Button variant="danger" onClick={remove} icon={<Trash2 size={16} />} aria-label="删除常用食物" disabled={busy} />}
        <Button type="submit" variant="primary" block loading={busy}>
          {food ? '保存修改' : '保存食物'}
        </Button>
      </div>
    </form>
  );
}
