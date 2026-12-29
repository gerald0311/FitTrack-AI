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
import { forecastDate, movingAverage, weightTrend } from '../utils/trend';
import { plannedTargetDate } from '../utils/energy';
import { GoalSheet } from '../features/goal/GoalSheet';
import { TrendingDown } from 'lucide-react';

type Period = '7' | '30' | '90' | 'all';
const PERIODS = [
  { value: '7', label: '7天' },
  { value: '30', label: '30天' },
  { value: '90', label: '90天' },
  { value: 'all', label: '全部' },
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
    // Average uses all history so the first days of the window are not distorted.
    const all = movingAverage(dailyWeightSeries(weights, null, today));
    return from ? all.filter((p) => p.date >= from) : all;
  }, [weights, period, today]);
  const [goalOpen, setGoalOpen] = useState(false);

  const header = (
    <PageHeader
      title="体重"
      subtitle="体重记录"
      actions={
        <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
          记录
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
  const trend = weightTrend(dailyWeightSeries(weights, null, today), today);
  const eta = trend && target ? forecastDate(trend, target, today) : null;
  const planned = latest && settings.weeklyPaceKg ? plannedTargetDate(latest.weight, target, settings.weeklyPaceKg, today) : null;

  return (
    <>
      {header}
      <div className="space-y-4">
        <Card glow>
          <div className="grid grid-cols-2 gap-3">
            <Metric label="当前" value={latest ? `${fmtNum(latest.weight, 1)} kg` : '—'} big />
            <Metric
              label="较上次"
              value={changeFromPrevious !== null ? `${fmtSigned(changeFromPrevious)} kg` : '—'}
              className={changeColor(changeFromPrevious, latest?.weight, target)}
              big
            />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" onClick={() => setTargetOpen(true)} className="rounded-2xl bg-white/[0.04] px-3 py-2.5 text-left active:bg-white/[0.08]">
              <p className="flex items-center gap-1 text-[11px] text-muted">
                目标 <Pencil size={11} />
              </p>
              <p className="font-semibold tabular">{target ? `${fmtNum(target, 1)} kg` : <span className="text-accent">设置</span>}</p>
            </button>
            <div className="rounded-2xl bg-white/[0.04] px-3 py-2.5">
              <p className="text-[11px] text-muted">{remaining === null ? '距离目标' : remaining > 0 ? '还需减' : remaining < 0 ? '还需增' : '距离目标'}</p>
              <p className="truncate font-semibold tabular">{remaining === null ? '—' : remaining === 0 ? '已达标 🎉' : `${fmtNum(Math.abs(remaining), 1)} kg`}</p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] px-3 py-2.5">
              <p className="text-[11px] text-muted">BMI</p>
              <p className="font-semibold tabular">{b ? fmtNum(b, 1) : '—'}</p>
            </div>
          </div>
          {!settings.heightCm && latest && <p className="mt-2 text-[11px] text-muted">在设置中填写身高即可查看 BMI。</p>}
        </Card>

        <Card>
          <CardHeader title="进度预测" icon={<TrendingDown size={16} />} action={<button type="button" onClick={() => setGoalOpen(true)} className="text-sm text-accent">{settings.goal ? '调整目标' : '设定目标'}</button>} />
          {!trend ? (
            <p className="text-sm text-muted">至少需要 1 周内 3 天以上的体重记录才能算出趋势。建议每天早上起床、上完厕所后称一次。</p>
          ) : (
            <div className="space-y-2 text-sm">
              <p>
                最近 {trend.days} 天平均每周 <span className={`font-semibold tabular ${changeColor(trend.perWeek, latest?.weight, target)}`}>{fmtSigned(trend.perWeek, 2)} kg</span>
                <span className="text-muted">（{trend.points} 次记录）</span>
              </p>
              {target ? (
                eta ? (
                  <p>
                    按目前速度，预计 <span className="font-semibold text-accent">{formatDateSmart(eta, today)}</span> 达到 {fmtNum(target, 1)} kg
                  </p>
                ) : (
                  <p className="text-muted">按目前趋势还没有朝目标前进。</p>
                )
              ) : (
                <p className="text-muted">设定目标体重后可以预测达标日期。</p>
              )}
              {planned && settings.weeklyPaceKg && (
                <p className="text-xs text-muted">
                  计划速度每周 {settings.weeklyPaceKg} kg，预计 {formatDateSmart(planned, today)}
                </p>
              )}
            </div>
          )}
          <p className="mt-2 text-[11px] text-muted">图表里的绿色线是 7 日平均，比每天的数字更能看出真实趋势（每天会因为水分上下 0.5–1 kg）。</p>
        </Card>

        <Card>
          <CardHeader title="趋势" subtitle={periodChange !== null ? `此期间 ${fmtSigned(periodChange)} kg` : undefined} icon={<LineChart size={16} />} />
          <Segmented label="图表周期" className="mb-3" value={period} onChange={setPeriod} options={PERIODS} />
          {series.length === 0 ? (
            <EmptyState compact icon={<LineChart size={20} />} title="此期间没有记录" message={weights.length ? '试试更长的时间范围。' : '记录体重后即可看到图表。'} />
          ) : series.length === 1 ? (
            <p className="py-8 text-center text-sm text-muted">此期间只有一条记录（{fmtNum(series[0].weight, 1)} kg），多记录几次就能看到趋势。</p>
          ) : (
            <WeightChart data={series} target={target} />
          )}
        </Card>

        <Card>
          <CardHeader title="历史记录" subtitle={weights.length ? `共 ${weights.length} 条 · 点击编辑` : undefined} icon={<Scale size={16} />} />
          {weights.length === 0 ? (
            <EmptyState
              compact
              icon={<Scale size={20} />}
              title="还没有体重记录"
              action={
                <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
                  记录体重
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
      <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} />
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
