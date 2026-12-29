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
import { useExercisesByWorkout, useFoodsBetween, useSettings, useWaterBetween, useWeights, useWorkouts } from '../hooks/useData';
import { ExerciseProgress } from '../features/workout/ExerciseProgress';
import { useToday } from '../hooks/useToday';

import { addDays, diffDays, formatMonth, formatShortDate, isISODate, startOfMonth } from '../utils/date';
import { fmtDuration, fmtNum, fmtSigned } from '../utils/format';
import { WORKOUT_LABELS } from '../utils/labels';
import { dailyNutrition, dailyWeightSeries, monthlySummaries, nutritionStats, weeklySummaries, weightChangeInRange, workoutStats, type PeriodSummary } from '../utils/stats';

type Range = '7' | '30' | '90' | 'month' | 'custom';
const RANGES = [
  { value: '7', label: '7天' },
  { value: '30', label: '30天' },
  { value: '90', label: '90天' },
  { value: 'month', label: '本月' },
  { value: 'custom', label: '自定义' },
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
  const water = useWaterBetween(from, to);
  const exercisesByWorkout = useExercisesByWorkout();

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

  const header = <PageHeader title="分析" subtitle="我的进度" />;
  if (!data || !settings || !water || !exercisesByWorkout) return <>{header}<Loading /></>;

  const span = diffDays(to, from) + 1;
  const waterTotal = water.reduce((a, w) => a + w.ml, 0);
  const waterDays = new Set(water.map((w) => w.date)).size;
  const { nutrition: n, workouts: w } = data;
  const calorieChart = data.days.map((d) => ({ date: d.date, calories: d.entries ? d.calories : null }));

  return (
    <>
      {header}
      <div className="space-y-4">
        <div className="space-y-2">
          <Segmented label="日期范围" value={range} onChange={setRange} options={RANGES} />
          {range === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <input type="date" aria-label="开始日期" value={customFrom} max={today} onChange={(e) => setCustomFrom(e.target.value)} className="h-11 rounded-2xl border border-line bg-surface-2 px-3 outline-none" />
              <input type="date" aria-label="结束日期" value={customTo} max={today} onChange={(e) => setCustomTo(e.target.value)} className="h-11 rounded-2xl border border-line bg-surface-2 px-3 outline-none" />
            </div>
          )}
          <p className="px-1 text-xs text-muted">
            {formatShortDate(from)} – {formatShortDate(to)} · 共 {span} 天
          </p>
        </div>

        <Card glow>
          <CardHeader title="体重进度" icon={<LineChart size={16} />} />
          {!data.weight ? (
            <EmptyState compact icon={<LineChart size={20} />} title="此范围内没有体重记录" />
          ) : (
            <>
              <div className="mb-3 grid grid-cols-3 gap-2">
                <Tile label="起始" value={`${fmtNum(data.weight.first.weight, 1)} kg`} />
                <Tile label="最新" value={`${fmtNum(data.weight.last.weight, 1)} kg`} />
                <Tile label="变化" value={data.weight.change !== null ? `${fmtSigned(data.weight.change)} kg` : '—'} />
              </div>
              {data.weightSeries.length > 1 && <WeightChart data={data.weightSeries} target={settings.targetWeight} height={180} />}
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="饮食" subtitle={n.loggedDays ? `${span} 天中有 ${n.loggedDays} 天有记录 · 平均值按有记录的天计算` : undefined} icon={<Flame size={16} />} />
          {n.loggedDays === 0 || !n.avg ? (
            <EmptyState compact icon={<Flame size={20} />} title="此范围内没有饮食记录" />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Tile label="总热量" value={`${fmtNum(n.total.calories)} kcal`} />
                <Tile label="日均热量" value={`${fmtNum(n.avg.calories)} kcal`} sub={settings.calorieTarget ? `目标 ${fmtNum(settings.calorieTarget)}` : undefined} />
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {MACROS.map((m) => (
                  <div key={m.key} className="rounded-2xl bg-white/[0.04] px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[11px] text-muted">
                      <span className="size-2 rounded-full" style={{ background: m.color }} />
                      日均{m.label}
                    </p>
                    <p className="font-semibold tabular">{fmtNum(n.avg![m.key], 1)} g</p>
                    {settings[m.target] ? <p className="text-[10px] text-muted">目标 {fmtNum(settings[m.target])} g</p> : null}
                  </div>
                ))}
              </div>
              {waterDays > 0 && (
                <p className="mt-2 text-xs text-muted">
                  日均喝水 <span className="font-semibold text-white tabular">{fmtNum(waterTotal / waterDays)} ml</span>（{waterDays} 天有记录{settings.waterTargetMl ? ` · 目标 ${fmtNum(settings.waterTargetMl)} ml` : ''}）
                </p>
              )}
              <div className="-mx-2 mt-4 h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={calorieChart} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fill: '#8b90a0', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                    <YAxis tick={{ fill: '#8b90a0', fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
                    {settings.calorieTarget ? <ReferenceLine y={settings.calorieTarget} stroke="#c6f432" strokeDasharray="4 4" strokeOpacity={0.7} /> : null}
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={tooltipStyle} labelStyle={{ color: '#8b90a0' }} labelFormatter={(l) => formatShortDate(String(l))} formatter={(v) => [`${fmtNum(Number(v))} kcal`, '热量']} />
                    <Bar dataKey="calories" fill="#2ee6c5" radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="运动" icon={<Activity size={16} />} />
          {w.sessions === 0 ? (
            <EmptyState compact icon={<Activity size={20} />} title="此范围内没有运动" />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <Tile label="次数" value={String(w.sessions)} />
                <Tile label="运动天数" value={String(w.activeDays)} />
                <Tile label="每周次数" value={fmtNum((w.sessions / span) * 7, 1)} />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Tile label="总时长" value={fmtDuration(w.totalMinutes)} />
                <Tile label="消耗热量" value={w.sessionsWithCalories ? `${fmtNum(w.caloriesBurned)} kcal` : '未填'} sub={w.sessionsWithCalories && w.sessionsWithCalories < w.sessions ? `${w.sessionsWithCalories}/${w.sessions} 次已填写` : undefined} />
              </div>
              <ul className="mt-3 space-y-2">
                {Object.entries(w.byType)
                  .sort((a, b) => b[1].minutes - a[1].minutes)
                  .map(([type, s]) => (
                    <li key={type}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span>{WORKOUT_LABELS[type as keyof typeof WORKOUT_LABELS]}</span>
                        <span className="text-muted tabular">
                          {s.sessions} 次 · {fmtDuration(s.minutes)}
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

        <ExerciseProgress workouts={workouts!} exercises={exercisesByWorkout} />

        <Card>
          <CardHeader title="周期汇总" icon={<Table2 size={16} />} />
          <Segmented
            label="汇总周期"
            className="mb-3"
            value={summaryMode}
            onChange={setSummaryMode}
            options={[
              { value: 'week', label: '每周' },
              { value: 'month', label: '每月' },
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
                <span className="text-sm font-semibold tabular">{avg ? `日均 ${fmtNum(avg.calories)} kcal` : '—'}</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted tabular">
                <span>{avg ? `蛋白 ${fmtNum(avg.protein)} · 碳水 ${fmtNum(avg.carbs)} · 脂肪 ${fmtNum(avg.fat)} g` : '无饮食记录'}</span>
                <span>{r.workouts.sessions ? `运动 ${r.workouts.sessions} 次 · ${fmtDuration(r.workouts.totalMinutes)}` : '无运动'}</span>
                {r.weight?.change != null && <span>体重 {fmtSigned(r.weight.change)} kg</span>}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] text-muted">平均值只计算有饮食记录的天数。体重变化 = 期间内最后一次 − 第一次记录。</p>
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

