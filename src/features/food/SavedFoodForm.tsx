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
    <Sheet open={open} onClose={onClose} title={food ? 'Edit saved food' : 'New saved food'}>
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
    const errs = { name: checkText(name, 'Food name'), serving: checkText(serving, 'Serving', 60, false), ...parsed.errors };
    setErrors(errs);
    if (hasErrors(errs) || !parsed.value) return;
    const value = parsed.value;
    void run(async () => {
      try {
        if (food?.id !== undefined) await updateSavedFood(food.id, { name, serving, ...value });
        else await addSavedFood({ name, serving, ...value });
        toast(food ? 'Saved food updated' : 'Added to library');
        onDone();
      } catch (err) {
        console.error(err);
        toast('Could not save. Please try again.', 'error');
      }
    });
  };

  const remove = async () => {
    if (food?.id === undefined) return;
    const ok = await confirm({ title: `Delete “${food.name}” from library?`, message: 'Past food entries are not affected.', confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    await run(async () => {
      await deleteSavedFood(food.id!);
      toast('Removed from library');
      onDone();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField label="Food name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="e.g. Greek yogurt" autoComplete="off" />
      <TextField label="Serving size" value={serving} onChange={(e) => setServing(e.target.value)} error={errors.serving} placeholder="e.g. 1 cup, 150 g" />
      <NutritionFields value={nut} onChange={setNut} errors={errors} />
      <div className="flex gap-2 pt-1">
        {food && <Button variant="danger" onClick={remove} icon={<Trash2 size={16} />} aria-label="Delete saved food" disabled={busy} />}
        <Button type="submit" variant="primary" block loading={busy}>
          {food ? 'Save changes' : 'Save food'}
        </Button>
      </div>
    </form>
  );
}
