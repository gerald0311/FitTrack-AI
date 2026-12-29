import { CalendarRange, Dumbbell, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Loading } from '../components/ui/Loading';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkoutCard } from '../features/workout/WorkoutCard';
import { WorkoutFormSheet } from '../features/workout/WorkoutForm';
import { useExercisesByWorkout, useWorkouts } from '../hooks/useData';
import { useToday } from '../hooks/useToday';
import type { WorkoutRecord } from '../types';
import { addDays, formatDateSmart, formatShortDate, startOfWeek } from '../utils/date';
import { fmtDuration, fmtNum } from '../utils/format';
import { workoutStats } from '../utils/stats';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function WorkoutPage() {
  const today = useToday();
  const workouts = useWorkouts();
  const exercises = useExercisesByWorkout();
  const [editing, setEditing] = useState<{ record: WorkoutRecord | null } | null>(null);
  const [visibleDays, setVisibleDays] = useState(20);

  const byDate = useMemo(() => {
    const map = new Map<string, WorkoutRecord[]>();
    for (const w of workouts ?? []) map.set(w.date, [...(map.get(w.date) ?? []), w]);
    return [...map.entries()];
  }, [workouts]);

  const header = (
    <PageHeader
      title="Workout"
      subtitle="Training log"
      actions={
        <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
          Add
        </Button>
      }
    />
  );
  if (!workouts || !exercises) return <>{header}<Loading /></>;

  const weekStart = startOfWeek(today);
  const week = workoutStats(workouts, weekStart, addDays(weekStart, 6));
  const activeDates = new Set(workouts.filter((w) => w.date >= weekStart && w.date <= addDays(weekStart, 6)).map((w) => w.date));
  const pastWeeks = [1, 2, 3, 4].map((i) => {
    const from = addDays(weekStart, -7 * i);
    const to = addDays(from, 6);
    return { from, to, s: workoutStats(workouts, from, to) };
  });

  return (
    <>
      {header}
      <div className="space-y-4">
        <Card glow>
          <CardHeader title="This week" subtitle={`${formatShortDate(weekStart)} – ${formatShortDate(addDays(weekStart, 6))}`} icon={<CalendarRange size={16} />} />
          <div className="mb-4 flex justify-between">
            {DAY_LETTERS.map((l, i) => {
              const d = addDays(weekStart, i);
              const active = activeDates.has(d);
              return (
                <div key={d} className="flex flex-col items-center gap-1.5">
                  <span className={`text-[11px] ${d === today ? 'font-semibold text-white' : 'text-muted'}`}>{l}</span>
                  <span className={`grid size-9 place-items-center rounded-full text-xs ${active ? 'bg-accent-gradient font-semibold text-black' : d === today ? 'border border-accent/50 text-white' : 'bg-surface-2 text-muted'}`}>{d.slice(8)}</span>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Tile label="Sessions" value={String(week.sessions)} />
            <Tile label="Total time" value={fmtDuration(week.totalMinutes)} />
            <Tile label="Burned" value={week.sessionsWithCalories ? `${fmtNum(week.caloriesBurned)} kcal` : 'n/a'} />
          </div>
          {week.sessionsWithCalories > 0 && week.sessionsWithCalories < week.sessions && (
            <p className="mt-2 text-[11px] text-muted">Calories from {week.sessionsWithCalories} of {week.sessions} sessions (others not entered).</p>
          )}
        </Card>

        <Card>
          <CardHeader title="Previous weeks" />
          <ul className="divide-y divide-line text-sm">
            {pastWeeks.map(({ from, to, s }) => (
              <li key={from} className="flex items-center justify-between py-2.5">
                <span className="text-muted">
                  {formatShortDate(from)} – {formatShortDate(to)}
                </span>
                <span className="tabular">
                  {s.sessions} session{s.sessions === 1 ? '' : 's'} · {fmtDuration(s.totalMinutes)}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <div>
          <h2 className="mb-2 px-1 text-[15px] font-semibold">History</h2>
          {byDate.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Dumbbell size={22} />}
                title="No workouts yet"
                message="Log gym sessions, basketball, swimming, runs and more."
                action={
                  <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
                    Add workout
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {byDate.slice(0, visibleDays).map(([date, list]) => (
                <section key={date}>
                  <p className="mb-1.5 px-1 text-xs font-medium uppercase tracking-wider text-muted">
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
                <Button block onClick={() => setVisibleDays((n) => n + 20)}>
                  Show older workouts
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      <WorkoutFormSheet
        open={!!editing}
        record={editing?.record}
        exercises={editing?.record?.id !== undefined ? exercises.get(editing.record.id) : undefined}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] px-2 py-2.5">
      <p className="truncate text-sm font-semibold tabular">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}
