import { CalendarCheck, Check, ChevronRight, Sparkles } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { INTENSITY_LABELS } from '../../data/metValues';
import type { PlanItem, UserSettings, WorkoutRecord } from '../../types';
import { addDays, startOfWeek } from '../../utils/date';
import { estimateBurn, planBurn } from '../../utils/energy';
import { fmtDuration, fmtNum } from '../../utils/format';
import { WORKOUT_LABELS } from '../../utils/labels';
import { WEEKDAY_NAMES } from '../../utils/planGenerator';
import { WorkoutIcon } from '../workout/workoutIcons';

interface Props {
  settings: UserSettings;
  workouts: WorkoutRecord[];
  today: string;
  weightKg: number | null;
  onEdit: () => void;
  onLog: (item: PlanItem, date: string) => void;
  /** Only today's items (for the Home page). */
  todayOnly?: boolean;
}

/** A planned item counts as done when a workout of the same type was logged that day. */
function isDone(item: PlanItem, date: string, workouts: WorkoutRecord[]) {
  return workouts.some((w) => w.date === date && w.type === item.type && (item.type !== 'other' || !item.title || w.title === item.title));
}

export function PlanCard({ settings, workouts, today, weightKg, onEdit, onLog, todayOnly }: Props) {
  const plan = settings.weeklyPlan;
  if (!plan) {
    if (todayOnly) return null;
    return (
      <Card glow>
        <CardHeader title="每周运动计划" icon={<CalendarCheck size={16} />} />
        <p className="text-sm text-muted">按你的目标和喜欢的运动（例如篮球）生成一周计划，看每次大概消耗多少热量，记录时一键带入。</p>
        <Button variant="primary" className="mt-3" icon={<Sparkles size={16} />} onClick={onEdit}>
          生成运动计划
        </Button>
      </Card>
    );
  }

  const monday = startOfWeek(today);
  const days = plan.map((items, i) => ({ items, date: addDays(monday, i), name: WEEKDAY_NAMES[i] }));
  const total = plan.flat().length;
  const done = days.reduce((a, d) => a + d.items.filter((it) => isDone(it, d.date, workouts)).length, 0);
  const burn = planBurn(plan, weightKg);
  const shown = todayOnly ? days.filter((d) => d.date === today && d.items.length) : days;
  if (todayOnly && shown.length === 0) return null;

  const row = (it: PlanItem, date: string) => {
    const ok = isDone(it, date, workouts);
    const future = date > today;
    const kcal = weightKg ? estimateBurn(it.type, it.title, it.intensity, it.durationMin, weightKg) : null;
    return (
      <div key={it.id} className="flex items-center gap-2.5 py-1.5">
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${ok ? 'bg-accent-gradient text-black' : 'bg-surface-3 text-muted'}`}>{ok ? <Check size={16} /> : <WorkoutIcon type={it.type} size={15} />}</span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm ${ok ? 'text-muted line-through' : ''}`}>{it.title || WORKOUT_LABELS[it.type]}</span>
          <span className="block truncate text-[11px] text-muted">
            {fmtDuration(it.durationMin)} · {INTENSITY_LABELS[it.intensity]}
            {kcal !== null ? ` · ~${fmtNum(kcal)} kcal` : ''}
          </span>
        </span>
        {!ok && !future && (
          <Button size="sm" variant={date === today ? 'primary' : 'secondary'} onClick={() => onLog(it, date)}>
            记录
          </Button>
        )}
      </div>
    );
  };

  if (todayOnly) {
    return (
      <div className="mb-3 rounded-2xl border border-accent/20 bg-accent/[0.05] px-3 py-1.5">
        <p className="pt-1 text-[11px] font-medium text-accent">今日计划</p>
        {shown[0].items.map((it) => row(it, today))}
      </div>
    );
  }

  return (
    <Card glow>
      <CardHeader
        title="本周计划"
        subtitle={`完成 ${done}/${total} · 计划 ${fmtDuration(burn.minutes)}${weightKg ? ` · ~${fmtNum(burn.weeklyGross)} kcal` : ''}`}
        icon={<CalendarCheck size={16} />}
        action={
          <button type="button" onClick={onEdit} className="flex items-center text-sm text-muted active:opacity-70">
            编辑 <ChevronRight size={16} />
          </button>
        }
      />
      <div className="mb-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="bg-accent-gradient h-full rounded-full transition-[width]" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
      <ul className="divide-y divide-line">
        {days.map((d) => (
          <li key={d.date} className={`py-1.5 ${d.date === today ? '-mx-2 rounded-xl bg-white/[0.03] px-2' : ''}`}>
            <p className={`pt-1 text-xs ${d.date === today ? 'font-semibold text-white' : 'text-muted'}`}>
              {d.name}
              {d.date === today ? ' · 今天' : ''}
            </p>
            {d.items.length === 0 ? <p className="py-1 text-xs text-muted/70">休息</p> : d.items.map((it) => row(it, d.date))}
          </li>
        ))}
      </ul>
    </Card>
  );
}
