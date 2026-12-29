import { ChevronRight, Droplets, Dumbbell, Flame, Plus, Scale, Settings, Target, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../components/feedback/context';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { SkeletonCard } from '../components/ui/Loading';
import { FoodFormSheet } from '../features/food/FoodForm';
import { NutritionSummary } from '../features/food/NutritionSummary';
import { QuickAddSheet } from '../features/food/QuickAddSheet';
import { GoalSheet } from '../features/goal/GoalSheet';
import { WaterCard } from '../features/water/WaterCard';
import { Sheet } from '../components/ui/Sheet';
import { TodayPlan } from '../features/plan/PlanCard';
import { WeightFormSheet } from '../features/weight/WeightForm';
import { changeColor, toTargetText } from '../features/weight/weightText';
import { WorkoutFormSheet, type WorkoutPrefill } from '../features/workout/WorkoutForm';
import { useFoodsOn, useSettings, useWaterOn, useWeights, useWorkouts } from '../hooks/useData';
import { useSubmit } from '../hooks/useSubmit';
import { useToday } from '../hooks/useToday';
import { addWater } from '../services/waterService';
import type { Meal, UserSettings, WeightRecord, WorkoutRecord } from '../types';
import { formatDateSmart, formatLongDate, greeting, nowTime } from '../utils/date';
import { fmtDuration, fmtNum, fmtSigned } from '../utils/format';
import { suggestMeal } from '../utils/labels';
import { sumNutrition } from '../utils/nutrition';
import { dailyWeightSeries, weightSummary } from '../utils/stats';
import { forecastDate, weightTrend } from '../utils/trend';

type Open = { kind: 'food'; meal: Meal } | { kind: 'manualFood'; meal: Meal } | { kind: 'weight' } | { kind: 'workout'; prefill?: WorkoutPrefill } | { kind: 'goal' } | { kind: 'water' } | null;

export function DashboardPage() {
  const today = useToday();
  const settings = useSettings();
  const weights = useWeights();
  const foods = useFoodsOn(today);
  const workouts = useWorkouts();
  const water = useWaterOn(today);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const loading = !settings || !weights || !foods || !workouts || !water;
  const mealNow = suggestMeal(Number(nowTime().slice(0, 2)));

  return (
    <>
      <header className="flex items-center justify-between pb-4 pt-3">
        <div>
          <p className="text-xs font-medium text-muted">{formatLongDate(today)}</p>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{greeting()}</h1>
        </div>
        <Link to="/settings" aria-label="设置" className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-white/90 active:scale-95">
          <Settings size={20} />
        </Link>
      </header>

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard h={170} />
          <SkeletonCard h={90} />
          <SkeletonCard h={120} />
        </div>
      ) : (
        <div className="space-y-4">
          <Link to="/food" className="block">
            <Card glow>
              <NutritionSummary totals={sumNutrition(foods)} settings={settings} />
            </Card>
          </Link>

          <div className="grid grid-cols-3 gap-2.5">
            <BigAction icon={<UtensilsCrossed size={22} />} label="记饮食" onClick={() => setOpen({ kind: 'food', meal: mealNow })} />
            <BigAction icon={<Dumbbell size={22} />} label="记运动" onClick={() => setOpen({ kind: 'workout' })} />
            <BigAction icon={<Scale size={22} />} label="记体重" onClick={() => setOpen({ kind: 'weight' })} />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <WaterMini date={today} total={water.reduce((a, w) => a + w.ml, 0)} target={settings.waterTargetMl} onOpen={() => setOpen({ kind: 'water' })} />
            <ExerciseMini workouts={workouts.filter((w) => w.date === today)} />
          </div>

          <TodayPlan settings={settings} workouts={workouts} today={today} weightKg={weights.at(-1)?.weight ?? null} onLog={(it, date) => setOpen({ kind: 'workout', prefill: { date, type: it.type, title: it.title, durationMin: it.durationMin, intensity: it.intensity } })} />

          <WeightMini weights={weights} settings={settings} today={today} onRecord={() => setOpen({ kind: 'weight' })} onGoal={() => setOpen({ kind: 'goal' })} />
        </div>
      )}

      <QuickAddSheet open={open?.kind === 'food'} onClose={close} date={today} meal={open?.kind === 'food' ? open.meal : mealNow} onManual={(meal) => setOpen({ kind: 'manualFood', meal })} />
      <FoodFormSheet open={open?.kind === 'manualFood'} defaultMeal={open?.kind === 'manualFood' ? open.meal : undefined} defaultDate={today} onClose={close} />
      <WeightFormSheet open={open?.kind === 'weight'} suggestedWeight={weights?.at(-1)?.weight} onClose={close} />
      <WorkoutFormSheet open={open?.kind === 'workout'} prefill={open?.kind === 'workout' ? open.prefill : null} onClose={close} />
      <GoalSheet open={open?.kind === 'goal'} onClose={close} />
      <Sheet open={open?.kind === 'water'} onClose={close} title="喝水">
        <WaterCard date={today} />
      </Sheet>
    </>
  );
}

function BigAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-surface py-4 text-sm font-semibold active:scale-[0.97] active:bg-surface-2">
      <span className="grid size-11 place-items-center rounded-2xl bg-accent-gradient text-black">{icon}</span>
      {label}
    </button>
  );
}

function WaterMini({ date, total, target, onOpen }: { date: string; total: number; target: number | null; onOpen: () => void }) {
  const [busy, run] = useSubmit();
  const toast = useToast();
  const pct = target ? Math.min(1, total / target) : 0;
  return (
    <Card className="!p-3.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <Droplets size={14} className="text-sky-300" /> 喝水
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await addWater(date, 250);
              toast('+250 ml', 'info');
            })
          }
          aria-label="喝了一杯水（250 ml）"
          className="flex h-8 items-center gap-0.5 rounded-full bg-sky-400/15 px-2.5 text-xs font-semibold text-sky-200 active:scale-95"
        >
          <Plus size={13} /> 1 杯
        </button>
      </div>
      <button type="button" onClick={onOpen} className="block w-full text-left" aria-label="喝水详情">
        <p className="mt-1.5 text-xl font-bold tabular">
          {fmtNum(total)}
          <span className="text-xs font-medium text-muted"> / {target ? fmtNum(target) : '—'} ml</span>
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <div className="h-full rounded-full bg-sky-400 transition-[width]" style={{ width: `${pct * 100}%` }} />
        </div>
      </button>
    </Card>
  );
}

function ExerciseMini({ workouts }: { workouts: WorkoutRecord[] }) {
  const minutes = workouts.reduce((a, w) => a + w.durationMin, 0);
  const kcal = workouts.reduce((a, w) => a + (w.caloriesBurned ?? 0), 0);
  return (
    <Link to="/workout" className="block">
      <Card className="h-full !p-3.5">
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <Flame size={14} className="text-orange-300" /> 今日运动
        </span>
        {workouts.length === 0 ? (
          <p className="mt-2 text-sm text-muted">还没有运动</p>
        ) : (
          <>
            <p className="mt-1.5 text-xl font-bold tabular">
              {kcal ? fmtNum(kcal) : fmtDuration(minutes)}
              {kcal > 0 && <span className="text-xs font-medium text-muted"> kcal</span>}
            </p>
            <p className="text-[11px] text-muted">
              {workouts.length} 次 · {fmtDuration(minutes)}
            </p>
          </>
        )}
      </Card>
    </Link>
  );
}

function WeightMini({ weights, settings, today, onRecord, onGoal }: { weights: WeightRecord[]; settings: UserSettings; today: string; onRecord: () => void; onGoal: () => void }) {
  const { latest, changeFromPrevious } = weightSummary(weights);
  const target = settings.targetWeight;
  if (!latest) {
    return (
      <Card>
        <p className="font-semibold">先记录一次体重</p>
        <p className="mt-1 text-sm text-muted">记录后会显示趋势、目标进度和预计达标日期。</p>
        <Button variant="primary" className="mt-3" icon={<Plus size={16} />} onClick={onRecord}>
          记录体重
        </Button>
      </Card>
    );
  }
  const trend = weightTrend(dailyWeightSeries(weights, null, today), today);
  const eta = trend && target ? forecastDate(trend, target, today) : null;
  return (
    <Card>
      <Link to="/weight" className="flex items-center justify-between">
        <span>
          <span className="block text-xs text-muted">体重 · {formatDateSmart(latest.date, today)}</span>
          <span className="text-3xl font-bold tabular">
            {fmtNum(latest.weight, 1)}
            <span className="ml-1 text-sm font-medium text-muted">kg</span>
          </span>
          {changeFromPrevious !== null && <span className={`ml-2 text-sm font-semibold tabular ${changeColor(changeFromPrevious, latest.weight, target)}`}>{fmtSigned(changeFromPrevious)}</span>}
        </span>
        <ChevronRight size={18} className="text-muted" />
      </Link>
      {settings.goal && target ? (
        <p className="mt-2 text-sm text-white/85">
          目标 {fmtNum(target, 1)} kg · {toTargetText(latest.weight, target)}
          {eta && <span className="block text-xs text-accent">按目前速度，预计 {formatDateSmart(eta, today)} 达标</span>}
        </p>
      ) : (
        <button type="button" onClick={onGoal} className="mt-3 flex w-full items-center gap-2 rounded-2xl bg-accent/[0.08] px-3.5 py-3 text-left text-sm">
          <Target size={16} className="text-accent" />
          <span className="flex-1">设定目标，自动算出每天该吃多少</span>
          <ChevronRight size={16} className="text-muted" />
        </button>
      )}
    </Card>
  );
}
