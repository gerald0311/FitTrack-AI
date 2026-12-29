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
import { WorkoutFormSheet } from '../features/workout/WorkoutForm';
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
  | { kind: 'workout'; record: WorkoutRecord | null }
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
        <Link to="/settings" aria-label="Settings" className="grid size-11 place-items-center rounded-2xl bg-surface-2 text-white/90 active:scale-95">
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
          <WeightHero weights={weights} target={settings.targetWeight} onRecord={() => setEditing({ kind: 'weight', record: null })} />

          <div className="grid grid-cols-3 gap-2.5">
            <QuickAction icon={<Scale size={20} />} label="Record Weight" onClick={() => setEditing({ kind: 'weight', record: null })} />
            <QuickAction icon={<UtensilsCrossed size={20} />} label="Add Food" onClick={() => setEditing({ kind: 'food', record: null })} />
            <QuickAction icon={<Dumbbell size={20} />} label="Add Workout" onClick={() => setEditing({ kind: 'workout', record: null })} />
          </div>

          <Card>
            <CardHeader title="Today's nutrition" subtitle={foods.length ? `${foods.length} item${foods.length > 1 ? 's' : ''} logged` : 'Nothing logged yet'} action={<SeeAll to="/food" />} />
            <NutritionSummary totals={sumNutrition(foods)} settings={settings} />
            {!settings.calorieTarget && (
              <Link to="/settings" className="mt-4 flex items-center gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-sm text-muted">
                <Target size={16} className="text-accent" /> Set your daily calorie & macro targets
                <ChevronRight size={16} className="ml-auto" />
              </Link>
            )}
          </Card>

          <TodayWorkouts workouts={workouts.filter((w) => w.date === today)} exercises={exercises} onAdd={() => setEditing({ kind: 'workout', record: null })} onEdit={(w) => setEditing({ kind: 'workout', record: w })} />

          <Card>
            <CardHeader title="Recent weight" subtitle={weights.length ? `${weights.length} record${weights.length > 1 ? 's' : ''}` : undefined} action={<SeeAll to="/weight" />} />
            {weights.length === 0 ? (
              <EmptyState compact icon={<TrendingDown size={20} />} title="No weight history yet" message="Your trend will appear here." />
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
            <CardHeader title="Today's food" action={<SeeAll to="/food" />} />
            {foods.length === 0 ? (
              <EmptyState
                compact
                icon={<UtensilsCrossed size={20} />}
                title="No food logged today"
                action={
                  <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={() => setEditing({ kind: 'food', record: null })}>
                    Add food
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
        onClose={close}
      />
    </>
  );
}

function SeeAll({ to }: { to: string }) {
  return (
    <Link to={to} className="flex items-center text-sm text-muted active:opacity-70">
      See all <ChevronRight size={16} />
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

function WeightHero({ weights, target, onRecord }: { weights: WeightRecord[]; target: number | null; onRecord: () => void }) {
  const { latest, changeFromPrevious } = weightSummary(weights);
  if (!latest) {
    return (
      <Card glow>
        <EmptyState
          compact
          icon={<Scale size={22} />}
          title="Start by recording your weight"
          message="Your current weight, trend and progress to target will appear here."
          action={
            <Button variant="primary" icon={<Plus size={16} />} onClick={onRecord}>
              Record weight
            </Button>
          }
        />
      </Card>
    );
  }
  const toTarget = toTargetText(latest.weight, target);
  return (
    <Card glow>
      <p className="text-xs font-medium uppercase tracking-wider text-muted">Current weight</p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <p className="text-5xl font-bold tracking-tight tabular">
          {fmtNum(latest.weight, 1)}
          <span className="ml-1 text-lg font-medium text-muted">kg</span>
        </p>
        {changeFromPrevious !== null && (
          <div className="pb-1.5 text-right">
            <p className={`text-lg font-semibold tabular ${changeColor(changeFromPrevious, latest.weight, target)}`}>{fmtSigned(changeFromPrevious)} kg</p>
            <p className="text-[11px] text-muted">vs previous</p>
          </div>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
          <p className="text-[11px] text-muted">Target</p>
          {target ? <p className="font-semibold tabular">{fmtNum(target, 1)} kg</p> : <Link to="/settings" className="text-sm font-medium text-accent">Set target</Link>}
        </div>
        <div className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
          <p className="text-[11px] text-muted">Remaining</p>
          <p className="font-semibold">{toTarget ?? '—'}</p>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-muted">
        Last recorded {formatDateSmart(latest.date)} at {latest.time}
      </p>
    </Card>
  );
}

function TodayWorkouts({ workouts, exercises, onAdd, onEdit }: { workouts: WorkoutRecord[]; exercises: Map<number, import('../types').WorkoutExercise[]>; onAdd: () => void; onEdit: (w: WorkoutRecord) => void }) {
  const minutes = workouts.reduce((a, w) => a + w.durationMin, 0);
  const withKcal = workouts.filter((w) => w.caloriesBurned !== null);
  const kcal = withKcal.reduce((a, w) => a + (w.caloriesBurned ?? 0), 0);
  return (
    <Card>
      <CardHeader title="Today's workout" action={<SeeAll to="/workout" />} />
      {workouts.length === 0 ? (
        <EmptyState
          compact
          icon={<Dumbbell size={20} />}
          title="No workout today"
          action={
            <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={onAdd}>
              Add workout
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2 text-center">
            <Stat label="Sessions" value={String(workouts.length)} />
            <Stat label="Duration" value={fmtDuration(minutes)} />
            <Stat label="Burned" value={withKcal.length ? `${fmtNum(kcal)} kcal` : 'n/a'} />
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
