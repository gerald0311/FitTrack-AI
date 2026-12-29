import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { useSubmit } from '../../hooks/useSubmit';
import { addSavedFood, deleteSavedFood, updateSavedFood } from '../../services/foodService';
import type { SavedFood } from '../../types';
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
  const [nut, setNut] = useState<NutritionText>(food ? nutritionToText(food) : emptyNutritionText);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseNutrition(nut);
    const errs = { name: checkText(name, '食物名称'), serving: checkText(serving, '份量', 60, false), ...parsed.errors };
    setErrors(errs);
    if (hasErrors(errs) || !parsed.value) return;
    const value = parsed.value;
    void run(async () => {
      try {
        if (food?.id !== undefined) await updateSavedFood(food.id, { name, serving, ...value });
        else await addSavedFood({ name, serving, ...value });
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
      <TextField label="份量" value={serving} onChange={(e) => setServing(e.target.value)} error={errors.serving} placeholder="例如 1 杯、150 g" />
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
