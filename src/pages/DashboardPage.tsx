import { ChevronRight, Dumbbell, Plus, Scale, Settings, Target, TrendingDown, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonCard } from '../components/ui/Loading';
import { FoodFormSheet } from '../features/food/FoodForm';
import { FoodRow } from '../features/food/FoodRow';
import { NutritionSummary } from '../features/food/NutritionSummary';
import { WeightChart } from '../features/weight/WeightChart';
import { WeightFormSheet } from '../features/weight/WeightForm';
import { changeColor, toTargetText } from '../features/weight/weightText';
import { WorkoutCard } from '../features/workout/WorkoutCard';
import { WorkoutFormSheet, type WorkoutPrefill } from '../features/workout/WorkoutForm';
import { GoalSheet } from '../features/goal/GoalSheet';
import { PlanCard } from '../features/plan/PlanCard';
import { WaterCard } from '../features/water/WaterCard';
import { forecastDate, weightTrend } from '../utils/trend';
import { dailyWeightSeries } from '../utils/stats';
import { GOAL_LABELS } from '../utils/energy';
import type { UserSettings } from '../types';
import { useExercisesByWorkout, useFoodsOn, useSettings, useWeights, useWorkouts } from '../hooks/useData';
import { useToday } from '../hooks/useToday';
import type { FoodRecord, WeightRecord, WorkoutRecord } from '../types';
import { MEALS } from '../types';
import { formatDateSmart, formatLongDate, greeting } from '../utils/date';
import { fmtDuration, fmtNum, fmtSigned } from '../utils/format';
import { MEAL_LABELS } from '../utils/labels';
import { groupByMeal, sumNutrition } from '../utils/nutrition';
import { weightSummary } from '../utils/stats';

type Editing =
  | { kind: 'weight'; record: WeightRecord | null }
  | { kind: 'food'; record: FoodRecord | null }
  | { kind: 'workout'; record: WorkoutRecord | null; prefill?: WorkoutPrefill }
  | { kind: 'goal' }
  | null;

export function DashboardPage() {
  const today = useToday();
  const settings = useSettings();
  const weights = useWeights();
  const foods = useFoodsOn(today);
  const workouts = useWorkouts();
  const exercises = useExercisesByWorkout();
  const [editing, setEditing] = useState<Editing>(null);
  const close = () => setEditing(null);

  const loading = !settings || !weights || !foods || !workouts || !exercises;

  return (
    <>
      <header className="flex items-center justify-between pb-4 pt-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">{formatLongDate(today)}</p>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{greeting()}</h1>
        </div>
        <Link to="/settings" aria-label="设置" className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-white/90 active:scale-95">
          <Settings size={20} />
        </Link>
      </header>

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard h={160} />
          <SkeletonCard h={64} />
          <SkeletonCard h={180} />
        </div>
      ) : (
        <div className="space-y-4">
          <WeightHero weights={weights} settings={settings} today={today} onRecord={() => setEditing({ kind: 'weight', record: null })} onGoal={() => setEditing({ kind: 'goal' })} />

          {!settings.goal && weights.length > 0 && (
            <button type="button" onClick={() => setEditing({ kind: 'goal' })} className="flex w-full items-center gap-3 rounded-3xl border border-accent/25 bg-accent/[0.06] p-4 text-left active:scale-[0.99]">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-gradient text-black">
                <Target size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">设定目标</span>
                <span className="block text-xs text-muted">减重 / 维持 / 增肌，自动算出每日建议热量和蛋白质</span>
              </span>
              <ChevronRight size={18} className="text-muted" />
            </button>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <QuickAction icon={<Scale size={20} />} label="记录体重" onClick={() => setEditing({ kind: 'weight', record: null })} />
            <QuickAction icon={<UtensilsCrossed size={20} />} label="添加饮食" onClick={() => setEditing({ kind: 'food', record: null })} />
            <QuickAction icon={<Dumbbell size={20} />} label="添加运动" onClick={() => setEditing({ kind: 'workout', record: null })} />
          </div>

          <Card>
            <CardHeader title="今日营养" subtitle={foods.length ? `已记录 ${foods.length} 项` : '还没有记录'} action={<SeeAll to="/food" />} />
            <NutritionSummary totals={sumNutrition(foods)} settings={settings} />
            {!settings.calorieTarget && (
              <button type="button" onClick={() => setEditing({ kind: 'goal' })} className="mt-4 flex w-full items-center gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-left text-sm text-muted">
                <Target size={16} className="text-accent" /> 设定目标，自动算出每日热量和营养素
                <ChevronRight size={16} className="ml-auto" />
              </button>
            )}
          </Card>

          <WaterCard date={today} />

          <TodayWorkouts
            workouts={workouts.filter((w) => w.date === today)}
            exercises={exercises}
            onAdd={() => setEditing({ kind: 'workout', record: null })}
            onEdit={(w) => setEditing({ kind: 'workout', record: w })}
            plan={
              <PlanCard
                todayOnly
                settings={settings}
                workouts={workouts}
                today={today}
                weightKg={weights.at(-1)?.weight ?? null}
                onEdit={() => {}}
                onLog={(it, date) => setEditing({ kind: 'workout', record: null, prefill: { date, type: it.type, title: it.title, durationMin: it.durationMin, intensity: it.intensity } })}
              />
            }
          />

          <Card>
            <CardHeader title="最近体重" subtitle={weights.length ? `共 ${weights.length} 条记录` : undefined} action={<SeeAll to="/weight" />} />
            {weights.length === 0 ? (
              <EmptyState compact icon={<TrendingDown size={20} />} title="还没有体重记录" message="体重趋势会显示在这里。" />
            ) : (
              <>
                {weights.length > 1 && <WeightChart data={weights.slice(-14).map((w) => ({ date: w.date, weight: w.weight }))} target={settings.targetWeight} height={140} compact />}
                <ul className="mt-2 divide-y divide-line">
                  {weights
                    .slice(-4)
                    .reverse()
                    .map((w, i, arr) => {
                      const prev = arr[i + 1] ?? weights[weights.length - 5];
                      const diff = prev ? w.weight - prev.weight : null;
                      return (
                        <li key={w.id}>
                          <button type="button" onClick={() => setEditing({ kind: 'weight', record: w })} className="flex w-full items-center justify-between py-2.5 text-left active:opacity-70">
                            <span className="text-sm text-muted">
                              {formatDateSmart(w.date, today)} · {w.time}
                            </span>
                            <span className="flex items-baseline gap-2 tabular">
                              {diff !== null && <span className={`text-xs ${changeColor(diff, w.weight, settings.targetWeight)}`}>{fmtSigned(diff)}</span>}
                              <span className="font-semibold">{fmtNum(w.weight, 1)} kg</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </>
            )}
          </Card>

          <Card>
            <CardHeader title="今日饮食" action={<SeeAll to="/food" />} />
            {foods.length === 0 ? (
              <EmptyState
                compact
                icon={<UtensilsCrossed size={20} />}
                title="今天还没有记录饮食"
                action={
                  <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={() => setEditing({ kind: 'food', record: null })}>
                    添加食物
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {MEALS.flatMap((m) => groupByMeal(foods)[m]).map((f) => (
                  <FoodRow key={f.id} food={f} showMeal={MEAL_LABELS[f.meal]} onClick={() => setEditing({ kind: 'food', record: f })} />
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <WeightFormSheet open={editing?.kind === 'weight'} record={editing?.kind === 'weight' ? editing.record : null} suggestedWeight={weights?.at(-1)?.weight} onClose={close} />
      <FoodFormSheet open={editing?.kind === 'food'} record={editing?.kind === 'food' ? editing.record : null} defaultDate={today} onClose={close} />
      <WorkoutFormSheet
        open={editing?.kind === 'workout'}
        record={editing?.kind === 'workout' ? editing.record : null}
        exercises={editing?.kind === 'workout' && editing.record?.id !== undefined ? exercises?.get(editing.record.id) : undefined}
        prefill={editing?.kind === 'workout' ? editing.prefill : null}
        onClose={close}
      />
      <GoalSheet open={editing?.kind === 'goal'} onClose={close} />
    </>
  );
}

function SeeAll({ to }: { to: string }) {
  return (
    <Link to={to} className="flex items-center text-sm text-muted active:opacity-70">
      查看全部 <ChevronRight size={16} />
    </Link>
  );
}

function QuickAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-surface px-2 py-3.5 text-xs font-medium active:scale-[0.97] active:bg-surface-2">
      <span className="grid size-10 place-items-center rounded-2xl bg-accent-gradient text-black">{icon}</span>
      {label}
    </button>
  );
}

function WeightHero({ weights, settings, today, onRecord, onGoal }: { weights: WeightRecord[]; settings: UserSettings; today: string; onRecord: () => void; onGoal: () => void }) {
  const target = settings.targetWeight;
  const trend = weightTrend(dailyWeightSeries(weights, null, today), today);
  const eta = trend && target ? forecastDate(trend, target, today) : null;
  const { latest, changeFromPrevious } = weightSummary(weights);
  if (!latest) {
    return (
      <Card glow>
        <EmptyState
          compact
          icon={<Scale size={22} />}
          title="先记录一次体重吧"
          message="当前体重、趋势和目标进度会显示在这里。"
          action={
            <Button variant="primary" icon={<Plus size={16} />} onClick={onRecord}>
              记录体重
            </Button>
          }
        />
      </Card>
    );
  }
  const toTarget = toTargetText(latest.weight, target);
  return (
    <Card glow>
      <p className="text-xs font-medium uppercase tracking-wider text-muted">当前体重</p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <p className="text-5xl font-bold tracking-tight tabular">
          {fmtNum(latest.weight, 1)}
          <span className="ml-1 text-lg font-medium text-muted">kg</span>
        </p>
        {changeFromPrevious !== null && (
          <div className="pb-1.5 text-right">
            <p className={`text-lg font-semibold tabular ${changeColor(changeFromPrevious, latest.weight, target)}`}>{fmtSigned(changeFromPrevious)} kg</p>
            <p className="text-[11px] text-muted">较上次</p>
          </div>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
          <p className="text-[11px] text-muted">目标</p>
          {target ? <p className="font-semibold tabular">{fmtNum(target, 1)} kg</p> : <button type="button" onClick={onGoal} className="text-sm font-medium text-accent">设定目标</button>}
        </div>
        <div className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
          <p className="text-[11px] text-muted">距离目标</p>
          <p className="font-semibold">{toTarget ?? '—'}</p>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-muted">
        最近记录：{formatDateSmart(latest.date)} {latest.time}
        {settings.goal && <> · 目标：{GOAL_LABELS[settings.goal]}</>}
      </p>
      {trend && (
        <p className="mt-1 text-[11px] text-muted">
          最近趋势 {fmtSigned(trend.perWeek, 2)} kg/周{eta ? <span className="text-accent"> · 预计 {formatDateSmart(eta, today)} 达标</span> : target ? ' · 目前还没有朝目标前进' : ''}
        </p>
      )}
      <button type="button" onClick={onGoal} className="mt-2 text-xs font-medium text-accent">
        {settings.goal ? '调整目标' : '设定目标'} →
      </button>
    </Card>
  );
}

function TodayWorkouts({ workouts, exercises, onAdd, onEdit, plan }: { workouts: WorkoutRecord[]; exercises: Map<number, import('../types').WorkoutExercise[]>; onAdd: () => void; onEdit: (w: WorkoutRecord) => void; plan: React.ReactNode }) {
  const minutes = workouts.reduce((a, w) => a + w.durationMin, 0);
  const withKcal = workouts.filter((w) => w.caloriesBurned !== null);
  const kcal = withKcal.reduce((a, w) => a + (w.caloriesBurned ?? 0), 0);
  return (
    <Card>
      <CardHeader title="今日运动" action={<SeeAll to="/workout" />} />
      {plan}
      {workouts.length === 0 ? (
        <EmptyState
          compact
          icon={<Dumbbell size={20} />}
          title="今天还没有运动"
          action={
            <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={onAdd}>
              添加运动
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2 text-center">
            <Stat label="次数" value={String(workouts.length)} />
            <Stat label="时长" value={fmtDuration(minutes)} />
            <Stat label="消耗" value={withKcal.length ? `${fmtNum(kcal)} kcal` : '未填'} />
          </div>
          <ul className="space-y-2">
            {workouts.map((w) => (
              <WorkoutCard key={w.id} workout={w} exercises={w.id !== undefined ? exercises.get(w.id) : undefined} onClick={() => onEdit(w)} />
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 px-2 py-2.5">
      <p className="truncate text-sm font-semibold tabular">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}
