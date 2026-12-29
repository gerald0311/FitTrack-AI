import { NumberField } from '../../components/ui/Field';

export interface NutritionText {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}

export const emptyNutritionText: NutritionText = { calories: '', protein: '', carbs: '', fat: '' };

interface Props {
  value: NutritionText;
  onChange: (v: NutritionText) => void;
  errors: Partial<Record<keyof NutritionText, string>>;
}

export function NutritionFields({ value, onChange, errors }: Props) {
  const set = (k: keyof NutritionText) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid grid-cols-2 gap-3">
      <NumberField label="Calories" suffix="kcal" value={value.calories} onChange={set('calories')} error={errors.calories} placeholder="0" />
      <NumberField label="Protein" suffix="g" value={value.protein} onChange={set('protein')} error={errors.protein} placeholder="0" />
      <NumberField label="Carbs" suffix="g" value={value.carbs} onChange={set('carbs')} error={errors.carbs} placeholder="0" />
      <NumberField label="Fat" suffix="g" value={value.fat} onChange={set('fat')} error={errors.fat} placeholder="0" />
    </div>
  );
}
