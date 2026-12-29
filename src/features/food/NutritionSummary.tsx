import { Ring, ProgressBar } from '../../components/ui/Progress';
import type { Nutrition, UserSettings } from '../../types';
import { fmtNum } from '../../utils/format';

interface Props {
  totals: Nutrition;
  settings: UserSettings;
}

export const MACROS = [
  { key: 'protein', label: 'Protein', color: 'var(--color-protein)', target: 'proteinTarget' },
  { key: 'carbs', label: 'Carbs', color: 'var(--color-carbs)', target: 'carbTarget' },
  { key: 'fat', label: 'Fat', color: 'var(--color-fat)', target: 'fatTarget' },
] as const;

export function NutritionSummary({ totals, settings }: Props) {
  const target = settings.calorieTarget;
  const remaining = target ? target - totals.calories : null;
  return (
    <div className="flex items-center gap-5">
      <Ring value={totals.calories} target={target} size={124} stroke={11}>
        <div>
          <p className="text-2xl font-bold tabular leading-none">{fmtNum(totals.calories)}</p>
          <p className="mt-1 text-[11px] text-muted">{target ? `of ${fmtNum(target)} kcal` : 'kcal eaten'}</p>
        </div>
      </Ring>
      <div className="min-w-0 flex-1 space-y-3">
        <p className="text-sm text-muted">
          {remaining === null ? (
            'No calorie target set'
          ) : remaining >= 0 ? (
            <>
              <span className="font-semibold text-white tabular">{fmtNum(remaining)}</span> kcal left
            </>
          ) : (
            <>
              <span className="font-semibold text-rose-300 tabular">{fmtNum(-remaining)}</span> kcal over
            </>
          )}
        </p>
        {MACROS.map((m) => {
          const t = settings[m.target];
          return (
            <div key={m.key}>
              <div className="mb-1 flex items-baseline justify-between text-xs">
                <span className="flex items-center gap-1.5 text-muted">
                  <span className="size-2 rounded-full" style={{ background: m.color }} />
                  {m.label}
                </span>
                <span className="tabular">
                  <span className="font-semibold text-white">{fmtNum(totals[m.key], 1)}</span>
                  <span className="text-muted">{t ? ` / ${fmtNum(t)} g` : ' g'}</span>
                </span>
              </div>
              <ProgressBar value={totals[m.key]} target={t} color={m.color} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
