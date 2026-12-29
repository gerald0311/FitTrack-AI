import { CalendarRange, Dumbbell, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Loading } from '../components/ui/Loading';
import { PageHeader } from '../components/ui/PageHeader';
import { WorkoutCard } from '../features/workout/WorkoutCard';
import { PlanCard } from '../features/plan/PlanCard';
import { PlanSheet } from '../features/plan/PlanSheet';
import { WorkoutFormSheet, type WorkoutPrefill } from '../features/workout/WorkoutForm';
import { useExercisesByWorkout, useSettings, useWeights, useWorkouts } from '../hooks/useData';
import { useToday } from '../hooks/useToday';
import type { WorkoutRecord } from '../types';
import { addDays, formatDateSmart, formatShortDate, startOfWeek } from '../utils/date';
import { fmtDuration, fmtNum } from '../utils/format';
import { workoutStats } from '../utils/stats';

const DAY_LETTERS = ['一', '二', '三', '四', '五', '六', '日'];

export function WorkoutPage() {
  const today = useToday();
  const workouts = useWorkouts();
  const exercises = useExercisesByWorkout();
  const [editing, setEditing] = useState<{ record: WorkoutRecord | null; prefill?: WorkoutPrefill } | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const settings = useSettings();
  const weights = useWeights();
  const [visibleDays, setVisibleDays] = useState(20);

  const byDate = useMemo(() => {
    const map = new Map<string, WorkoutRecord[]>();
    for (const w of workouts ?? []) map.set(w.date, [...(map.get(w.date) ?? []), w]);
    return [...map.entries()];
  }, [workouts]);

  const header = (
    <PageHeader
      title="运动"
      subtitle="训练记录"
      actions={
        <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
          添加
        </Button>
      }
    />
  );
  if (!workouts || !exercises || !settings || !weights) return <>{header}<Loading /></>;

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
        <PlanCard
          settings={settings}
          workouts={workouts}
          today={today}
          weightKg={weights.at(-1)?.weight ?? null}
          onEdit={() => setPlanOpen(true)}
          onLog={(it, date) => setEditing({ record: null, prefill: { date, type: it.type, title: it.title, durationMin: it.durationMin, intensity: it.intensity } })}
        />
        <Card glow>
          <CardHeader title="本周" subtitle={`${formatShortDate(weekStart)} – ${formatShortDate(addDays(weekStart, 6))}`} icon={<CalendarRange size={16} />} />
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
            <Tile label="次数" value={String(week.sessions)} />
            <Tile label="总时长" value={fmtDuration(week.totalMinutes)} />
            <Tile label="消耗" value={week.sessionsWithCalories ? `${fmtNum(week.caloriesBurned)} kcal` : '未填'} />
          </div>
          {week.sessionsWithCalories > 0 && week.sessionsWithCalories < week.sessions && (
            <p className="mt-2 text-[11px] text-muted">消耗热量只统计已填写的 {week.sessionsWithCalories}/{week.sessions} 次。</p>
          )}
        </Card>

        <Card>
          <CardHeader title="前几周" />
          <ul className="divide-y divide-line text-sm">
            {pastWeeks.map(({ from, to, s }) => (
              <li key={from} className="flex items-center justify-between py-2.5">
                <span className="text-muted">
                  {formatShortDate(from)} – {formatShortDate(to)}
                </span>
                <span className="tabular">
                  {s.sessions} 次 · {fmtDuration(s.totalMinutes)}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <div>
          <h2 className="mb-2 px-1 text-[15px] font-semibold">历史记录</h2>
          {byDate.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Dumbbell size={22} />}
                title="还没有运动记录"
                message="可以记录健身、篮球、游泳、跑步等。"
                action={
                  <Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditing({ record: null })}>
                    添加运动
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

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] px-2 py-2.5">
      <p className="truncate text-sm font-semibold tabular">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}
