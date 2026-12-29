import { useState, type FormEvent } from 'react';
import { useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { useSubmit } from '../../hooks/useSubmit';
import { itemsFromFoods, saveCombo } from '../../services/comboService';
import type { FoodRecord, Meal } from '../../types';
import { fmtNum } from '../../utils/format';
import { MEAL_LABELS } from '../../utils/labels';
import { sumNutrition } from '../../utils/nutrition';
import { checkText } from '../../utils/validation';

interface Props {
  open: boolean;
  onClose: () => void;
  meal: Meal;
  foods: FoodRecord[];
}

/** Save a logged meal (e.g. today's dinner) as a reusable combo. */
export function SaveComboSheet({ open, onClose, meal, foods }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="存为套餐">
      {open && <Body meal={meal} foods={foods} onDone={onClose} />}
    </Sheet>
  );
}

function Body({ meal, foods, onDone }: { meal: Meal; foods: FoodRecord[]; onDone: () => void }) {
  const toast = useToast();
  const [busy, run] = useSubmit();
  const [name, setName] = useState(`我的${MEAL_LABELS[meal]}`);
  const [error, setError] = useState<string>();
  const total = sumNutrition(foods);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = checkText(name, '套餐名称', 40);
    setError(err);
    if (err) return;
    void run(async () => {
      await saveCombo(name, meal, itemsFromFoods(foods));
      toast('套餐已保存');
      onDone();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField label="套餐名称" value={name} onChange={(e) => setName(e.target.value)} error={error} placeholder="例如 鸡胸饭晚餐" autoComplete="off" />
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface-2 px-4">
        {foods.map((f) => (
          <li key={f.id} className="flex justify-between gap-3 py-2.5 text-sm">
            <span className="min-w-0 truncate">
              {f.name}
              <span className="text-muted"> · {f.serving || '1 份'}</span>
            </span>
            <span className="shrink-0 tabular">{fmtNum(f.calories)} kcal</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted tabular">
        合计 {fmtNum(total.calories)} kcal · 蛋白 {fmtNum(total.protein, 1)} g
      </p>
      <Button type="submit" variant="primary" block loading={busy}>
        保存套餐
      </Button>
    </form>
  );
}
