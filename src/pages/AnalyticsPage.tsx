import { Activity, Flame, LineChart, Table2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Loading } from '../components/ui/Loading';
import { PageHeader } from '../components/ui/PageHeader';
import { Segmented } from '../components/ui/Segmented';
import { MACROS } from '../features/food/NutritionSummary';
import { WeightChart } from '../features/weight/WeightChart';
import { useFoodsBetween, useSettings, useWeights, useWorkouts } from '../hooks/useData';
import { useToday } from '../hooks/useToday';

import { addDays, diffDays, formatMonth, formatShortDate, isISODate, startOfMonth } from '../utils/date';
import { fmtDuration, fmtNum, fmtSigned } from '../utils/format';
import { WORKOUT_LABELS } from '../utils/labels';
import { dailyNutrition, dailyWeightSeries, monthlySummaries, nutritionStats, weeklySummaries, weightChangeInRange, workoutStats, type PeriodSummary } from '../utils/stats';

type Range = '7' | '30' | '90' | 'month' | 'custom';
const RANGES = [
  { value: '7', label: '7D' },
  { value: '30', label: '30D' },
  { value: '90', label: '90D' },
  { value: 'month', label: 'Month' },
  { value: 'custom', label: 'Custom' },
] as const;

const tooltipStyle = { background: '#1b1e26', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 12 };

export function AnalyticsPage() {
  const today = useToday();
  const [range, setRange] = useState<Range>('30');
  const [customFrom, setCustomFrom] = useState(addDays(today, -13));
  const [customTo, setCustomTo] = useState(today);
  const [summaryMode, setSummaryMode] = useState<'week' | 'month'>('week');

  const { from, to } = useMemo(() => {
    if (range === 'month') return { from: startOfMonth(today), to: today };
    if (range === 'custom') {
      const f = isISODate(customFrom) ? customFrom : today;
      const t = isISODate(customTo) ? customTo : today;
      return f <= t ? { from: f, to: t } : { from: t, to: f };
    }
    return { from: addDays(today, -(Number(range) - 1)), to: today };
  }, [range, today, customFrom, customTo]);

  // Food for the selected range plus enough history for 12 weeks / 6 months of summaries.
  const summaryFrom = useMemo(() => {
    const sixMonths = startOfMonth(addDays(startOfMonth(today), -160));
    const twelveWeeks = addDays(today, -7 * 12);
    return [from, sixMonths, twelveWeeks].sort()[0];
  }, [from, today]);

  const settings = useSettings();
  const weights = useWeights();
  const workouts = useWorkouts();
  const foods = useFoodsBetween(summaryFrom, today > to ? today : to);

  const data = useMemo(() => {
    if (!weights || !workouts || !foods) return null;
    const days = dailyNutrition(foods, from, to);
    return {
      days,
      nutrition: nutritionStats(days),
      workouts: workoutStats(workouts, from, to),
      weight: weightChangeInRange(weights, from, to),
      weightSeries: dailyWeightSeries(weights, from, to),
      weeks: weeklySummaries(today, 12, foods, workouts, weights),
      months: monthlySummaries(today, 6, foods, workouts, weights),
    };
  }, [weights, workouts, foods, from, to, today]);

  const header = <PageHeader title="Analytics" subtitle="Your progress" />;
  if (!data || !settings) return <>{header}<Loading /></>;

  const span = diffDays(to, from) + 1;
  const { nutrition: n, workouts: w } = data;
  const calorieChart = data.days.map((d) => ({ date: d.date, calories: d.entries ? d.calories : null }));

  return (
    <>
      {header}
      <div className="space-y-4">
        <div className="space-y-2">
          <Segmented label="Date range" value={range} onChange={setRange} options={RANGES} />
          {range === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <input type="date" aria-label="From date" value={customFrom} max={today} onChange={(e) => setCustomFrom(e.target.value)} className="h-11 rounded-2xl border border-line bg-surface-2 px-3 outline-none" />
              <input type="date" aria-label="To date" value={customTo} max={today} onChange={(e) => setCustomTo(e.target.value)} className="h-11 rounded-2xl border border-line bg-surface-2 px-3 outline-none" />
            </div>
          )}
          <p className="px-1 text-xs text-muted">
            {formatShortDate(from)} – {formatShortDate(to)} · {span} day{span > 1 ? 's' : ''}
          </p>
        </div>

        <Card glow>
          <CardHeader title="Weight progress" icon={<LineChart size={16} />} />
          {!data.weight ? (
            <EmptyState compact icon={<LineChart size={20} />} title="No weight records in this range" />
          ) : (
            <>
              <div className="mb-3 grid grid-cols-3 gap-2">
                <Tile label="Start" value={`${fmtNum(data.weight.first.weight, 1)} kg`} />
                <Tile label="Latest" value={`${fmtNum(data.weight.last.weight, 1)} kg`} />
                <Tile label="Change" value={data.weight.change !== null ? `${fmtSigned(data.weight.change)} kg` : '—'} />
              </div>
              {data.weightSeries.length > 1 && <WeightChart data={data.weightSeries} target={settings.targetWeight} height={180} />}
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Nutrition" subtitle={n.loggedDays ? `${n.loggedDays} of ${span} days logged · averages per logged day` : undefined} icon={<Flame size={16} />} />
          {n.loggedDays === 0 || !n.avg ? (
            <EmptyState compact icon={<Flame size={20} />} title="No food logged in this range" />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Tile label="Total calories" value={`${fmtNum(n.total.calories)} kcal`} />
                <Tile label="Avg daily calories" value={`${fmtNum(n.avg.calories)} kcal`} sub={settings.calorieTarget ? `target ${fmtNum(settings.calorieTarget)}` : undefined} />
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {MACROS.map((m) => (
                  <div key={m.key} className="rounded-2xl bg-white/[0.04] px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[11px] text-muted">
                      <span className="size-2 rounded-full" style={{ background: m.color }} />
                      Avg {m.label.toLowerCase()}
                    </p>
                    <p className="font-semibold tabular">{fmtNum(n.avg![m.key], 1)} g</p>
                    {settings[m.target] ? <p className="text-[10px] text-muted">target {fmtNum(settings[m.target])} g</p> : null}
                  </div>
                ))}
              </div>
              <div className="-mx-2 mt-4 h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={calorieChart} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fill: '#8b90a0', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                    <YAxis tick={{ fill: '#8b90a0', fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
                    {settings.calorieTarget ? <ReferenceLine y={settings.calorieTarget} stroke="#c6f432" strokeDasharray="4 4" strokeOpacity={0.7} /> : null}
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={tooltipStyle} labelStyle={{ color: '#8b90a0' }} labelFormatter={(l) => formatShortDate(String(l))} formatter={(v) => [`${fmtNum(Number(v))} kcal`, 'Calories']} />
                    <Bar dataKey="calories" fill="#2ee6c5" radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Workouts" icon={<Activity size={16} />} />
          {w.sessions === 0 ? (
            <EmptyState compact icon={<Activity size={20} />} title="No workouts in this range" />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Tile label="Sessions" value={String(w.sessions)} />
                <Tile label="Active days" value={String(w.activeDays)} />
                <Tile label="Per week" value={fmtNum((w.sessions / span) * 7, 1)} />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Tile label="Total duration" value={fmtDuration(w.totalMinutes)} />
                <Tile label="Calories burned" value={w.sessionsWithCalories ? `${fmtNum(w.caloriesBurned)} kcal` : 'n/a'} sub={w.sessionsWithCalories && w.sessionsWithCalories < w.sessions ? `${w.sessionsWithCalories}/${w.sessions} sessions entered` : undefined} />
              </div>
              <ul className="mt-3 space-y-2">
                {Object.entries(w.byType)
                  .sort((a, b) => b[1].minutes - a[1].minutes)
                  .map(([type, s]) => (
                    <li key={type}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span>{WORKOUT_LABELS[type as keyof typeof WORKOUT_LABELS]}</span>
                        <span className="text-muted tabular">
                          {s.sessions}× · {fmtDuration(s.minutes)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="bg-accent-gradient h-full rounded-full" style={{ width: `${(s.minutes / w.totalMinutes) * 100}%` }} />
                      </div>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Summaries" icon={<Table2 size={16} />} />
          <Segmented
            label="Summary period"
            className="mb-3"
            value={summaryMode}
            onChange={setSummaryMode}
            options={[
              { value: 'week', label: 'Weekly' },
              { value: 'month', label: 'Monthly' },
            ]}
          />
          <SummaryTable rows={summaryMode === 'week' ? data.weeks : data.months} mode={summaryMode} />
        </Card>
      </div>
    </>
  );
}

function SummaryTable({ rows, mode }: { rows: PeriodSummary[]; mode: 'week' | 'month' }) {
  const label = (r: PeriodSummary) => (mode === 'month' ? formatMonth(r.from) : `${formatShortDate(r.from)} – ${formatShortDate(r.to)}`);
  return (
    <>
      <ul className="-mb-1 divide-y divide-line">
        {rows.map((r) => {
          const avg = r.nutrition.avg;
          return (
            <li key={r.key} className="py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">{label(r)}</span>
                <span className="text-sm font-semibold tabular">{avg ? `${fmtNum(avg.calories)} kcal/day` : '—'}</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted tabular">
                <span>{avg ? `P ${fmtNum(avg.protein)} · C ${fmtNum(avg.carbs)} · F ${fmtNum(avg.fat)} g` : 'No food logged'}</span>
                <span>{r.workouts.sessions ? `${r.workouts.sessions} workout${r.workouts.sessions > 1 ? 's' : ''} · ${fmtDuration(r.workouts.totalMinutes)}` : 'No workouts'}</span>
                {r.weight?.change != null && <span>Weight {fmtSigned(r.weight.change)} kg</span>}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] text-muted">Averages use days with food logged. Weight change = last − first reading within the period.</p>
    </>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] px-3 py-2.5">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="truncate font-semibold tabular">{value}</p>
      {sub && <p className="truncate text-[10px] text-muted">{sub}</p>}
    </div>
  );
}

