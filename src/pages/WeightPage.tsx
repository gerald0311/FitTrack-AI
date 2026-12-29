import { LineChart, Pencil, Plus, Scale } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Loading } from '../components/ui/Loading';
import { PageHeader } from '../components/ui/PageHeader';
import { Segmented } from '../components/ui/Segmented';
import { TargetSheet } from '../features/weight/TargetSheet';
import { WeightChart } from '../features/weight/WeightChart';
import { WeightFormSheet } from '../features/weight/WeightForm';
import { changeColor } from '../features/weight/weightText';
import { useSettings, useWeights } from '../hooks/useData';
import { useToday } from '../hooks/useToday';
import type { WeightRecord } from '../types';
import { addDays, formatDateSmart } from '../utils/date';
import { fmtNum, fmtSigned } from '../utils/format';
import { bmi, dailyWeightSeries, weightSummary } from '../utils/stats';

type Period = '7' | '30' | '90' | 'all';
const PERIODS = [
  { value: '7', label: '7D' },
  { value: '30', label: '30D' },
  { value: '90', label: '90D' },
  { value: 'all', label: 'All' },
] as const;

export function WeightPage() {
  const today = useToday();
  const settings = useSettings();
  const weights = useWeights();
  const [period, setPeriod] = useState<Period>('30');
  const [editing, setEditing] = useState<{ record: WeightRecord | null } | null>(null);
  const [targetOpen, setTargetOpen] = useState(false);

  const series = useMemo(() => {
    if (!weights) return [];
    const from = period === 'all' ? null : addDays(today, -(Number(period) - 1));
    return dailyWeightSeries(weights, from, today);
  }, [weights, period, today]);

  const header = (
    <PageHeader
      title="Weight"
      subtitle="Body weight"
      actions={
        <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
          Record
        </Button>
      }
    />
  );

  if (!settings || !weights) return <>{header}<Loading /></>;

  const { latest, changeFromPrevious } = weightSummary(weights);
  const target = settings.targetWeight;
  const b = bmi(latest?.weight, settings.heightCm);
  const remaining = latest && target ? Math.round((latest.weight - target) * 10) / 10 : null;
  const periodChange = series.length > 1 ? series[series.length - 1].weight - series[0].weight : null;
  const newestFirst = [...weights].reverse();

  return (
    <>
      {header}
      <div className="space-y-4">
        <Card glow>
          <div className="grid grid-cols-2 gap-3">
            <Metric label="Current" value={latest ? `${fmtNum(latest.weight, 1)} kg` : '—'} big />
            <Metric
              label="Change vs previous"
              value={changeFromPrevious !== null ? `${fmtSigned(changeFromPrevious)} kg` : '—'}
              className={changeColor(changeFromPrevious, latest?.weight, target)}
              big
            />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setTargetOpen(true)} className="rounded-2xl bg-white/[0.04] px-3 py-2.5 text-left active:bg-white/[0.08]">
              <p className="flex items-center gap-1 text-[11px] text-muted">
                Target <Pencil size={11} />
              </p>
              <p className="font-semibold tabular">{target ? `${fmtNum(target, 1)} kg` : <span className="text-accent">Set</span>}</p>
            </button>
            <div className="rounded-2xl bg-white/[0.04] px-3 py-2.5">
              <p className="text-[11px] text-muted">{remaining === null ? 'To target' : remaining > 0 ? 'To lose' : remaining < 0 ? 'To gain' : 'To target'}</p>
              <p className="truncate font-semibold tabular">{remaining === null ? '—' : remaining === 0 ? 'Reached 🎉' : `${fmtNum(Math.abs(remaining), 1)} kg`}</p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] px-3 py-2.5">
              <p className="text-[11px] text-muted">BMI</p>
              <p className="font-semibold tabular">{b ? fmtNum(b, 1) : '—'}</p>
            </div>
          </div>
          {!settings.heightCm && latest && <p className="mt-2 text-[11px] text-muted">Add your height in Settings to see BMI.</p>}
        </Card>

        <Card>
          <CardHeader title="Trend" subtitle={periodChange !== null ? `${fmtSigned(periodChange)} kg in this period` : undefined} icon={<LineChart size={16} />} />
          <Segmented label="Chart period" className="mb-3" value={period} onChange={setPeriod} options={PERIODS} />
          {series.length === 0 ? (
            <EmptyState compact icon={<LineChart size={20} />} title="No records in this period" message={weights.length ? 'Try a longer period.' : 'Record your weight to see the chart.'} />
          ) : series.length === 1 ? (
            <p className="py-8 text-center text-sm text-muted">One record in this period ({fmtNum(series[0].weight, 1)} kg). Add more to see a trend.</p>
          ) : (
            <WeightChart data={series} target={target} />
          )}
        </Card>

        <Card>
          <CardHeader title="History" subtitle={weights.length ? `${weights.length} record${weights.length > 1 ? 's' : ''} · tap to edit` : undefined} icon={<Scale size={16} />} />
          {weights.length === 0 ? (
            <EmptyState
              compact
              icon={<Scale size={20} />}
              title="No weight records"
              action={
                <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
                  Record weight
                </Button>
              }
            />
          ) : (
            <ul className="-mb-2 divide-y divide-line">
              {newestFirst.map((w, i) => {
                const prev = newestFirst[i + 1];
                const diff = prev ? w.weight - prev.weight : null;
                return (
                  <li key={w.id}>
                    <button type="button" onClick={() => setEditing({ record: w })} className="flex w-full items-center justify-between gap-3 py-3 text-left active:opacity-70">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{formatDateSmart(w.date, today)}</span>
                        <span className="block truncate text-xs text-muted">
                          {w.time}
                          {w.note ? ` · ${w.note}` : ''}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-baseline gap-2 tabular">
                        {diff !== null && <span className={`text-xs ${changeColor(diff, w.weight, target)}`}>{fmtSigned(diff)}</span>}
                        <span className="font-semibold">{fmtNum(w.weight, 1)} kg</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <WeightFormSheet open={!!editing} record={editing?.record} suggestedWeight={latest?.weight} onClose={() => setEditing(null)} />
      <TargetSheet open={targetOpen} current={target} onClose={() => setTargetOpen(false)} />
    </>
  );
}

function Metric({ label, value, big, className = '' }: { label: string; value: string; big?: boolean; className?: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-0.5 font-bold tabular ${big ? 'text-3xl tracking-tight' : 'text-lg'} ${className}`}>{value}</p>
    </div>
  );
}
