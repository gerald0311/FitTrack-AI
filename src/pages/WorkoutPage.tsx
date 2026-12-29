import { Dumbbell, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Loading } from '../components/ui/Loading';
import { PageHeader } from '../components/ui/PageHeader';
import { WeekCard } from '../features/plan/PlanCard';
import { PlanSheet } from '../features/plan/PlanSheet';
import { WorkoutCard } from '../features/workout/WorkoutCard';
import { WorkoutFormSheet, type WorkoutPrefill } from '../features/workout/WorkoutForm';
import { useExercisesByWorkout, useSettings, useWeights, useWorkouts } from '../hooks/useData';
import { useToday } from '../hooks/useToday';
import type { WorkoutRecord } from '../types';
import { formatDateSmart } from '../utils/date';
import { fmtDuration } from '../utils/format';

export function WorkoutPage() {
  const today = useToday();
  const workouts = useWorkouts();
  const exercises = useExercisesByWorkout();
  const settings = useSettings();
  const weights = useWeights();
  const [editing, setEditing] = useState<{ record: WorkoutRecord | null; prefill?: WorkoutPrefill } | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [visibleDays, setVisibleDays] = useState(14);

  const byDate = useMemo(() => {
    const map = new Map<string, WorkoutRecord[]>();
    for (const w of workouts ?? []) map.set(w.date, [...(map.get(w.date) ?? []), w]);
    return [...map.entries()];
  }, [workouts]);

  const header = (
    <PageHeader
      title="运动"
      actions={
        <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
          记运动
        </Button>
      }
    />
  );
  if (!workouts || !exercises || !settings || !weights) return <>{header}<Loading /></>;

  return (
    <>
      {header}
      <div className="space-y-4">
        <WeekCard
          settings={settings}
          workouts={workouts}
          today={today}
          weightKg={weights.at(-1)?.weight ?? null}
          onEditPlan={() => setPlanOpen(true)}
          onLog={(it, date) => setEditing({ record: null, prefill: { date, type: it.type, title: it.title, durationMin: it.durationMin, intensity: it.intensity } })}
        />

        <div>
          <h2 className="mb-2 px-1 text-[15px] font-semibold">记录</h2>
          {byDate.length === 0 ? (
            <Card>
              <EmptyState icon={<Dumbbell size={22} />} title="还没有运动记录" message="打完篮球、去健身房之后，点右上角「记运动」。" />
            </Card>
          ) : (
            <div className="space-y-4">
              {byDate.slice(0, visibleDays).map(([date, list]) => (
                <section key={date}>
                  <p className="mb-1.5 px-1 text-xs font-medium text-muted">
                    {formatDateSmart(date, today)} · {fmtDuration(list.reduce((a, w) => a + w.durationMin, 0))}
                  </p>
                  <ul className="space-y-2">
                    {list.map((w) => (
                      <WorkoutCard key={w.id} workout={w} exercises={w.id !== undefined ? exercises.get(w.id) : undefined} onClick={() => setEditing({ record: w })} />
                    ))}
                  </ul>
                </section>
              ))}
              {byDate.length > visibleDays && (
                <Button block onClick={() => setVisibleDays((n) => n + 14)}>
                  显示更早的记录
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      <WorkoutFormSheet
        open={!!editing}
        record={editing?.record}
        prefill={editing?.prefill}
        exercises={editing?.record?.id !== undefined ? exercises.get(editing.record.id) : undefined}
        onClose={() => setEditing(null)}
      />
      <PlanSheet open={planOpen} onClose={() => setPlanOpen(false)} />
    </>
  );
}
