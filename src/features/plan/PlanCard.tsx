import { CalendarCheck, Check, Sparkles } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { INTENSITY_LABELS } from '../../data/metValues';
import type { PlanItem, UserSettings, WorkoutRecord } from '../../types';
import { addDays, formatShortDate, startOfWeek } from '../../utils/date';
import { estimateBurn, planBurn } from '../../utils/energy';
import { fmtDuration, fmtNum } from '../../utils/format';
import { WORKOUT_LABELS } from '../../utils/labels';
import { WEEKDAY_NAMES } from '../../utils/planGenerator';
import { workoutStats } from '../../utils/stats';
import { WorkoutIcon } from '../workout/workoutIcons';

/** A planned item counts as done when a workout of the same type was logged that day. */
export function isDone(item: PlanItem, date: string, workouts: WorkoutRecord[]) {
  return workouts.some((w) => w.date === date && w.type === item.type && (item.type !== 'other' || !item.title || w.title === item.title));
}

function ItemRow({ it, date, today, workouts, weightKg, onLog }: { it: PlanItem; date: string; today: string; workouts: WorkoutRecord[]; weightKg: number | null; onLog: (it: PlanItem, date: string) => void }) {
  const ok = isDone(it, date, workouts);
  const kcal = weightKg ? estimateBurn(it.type, it.title, it.intensity, it.durationMin, weightKg) : null;
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${ok ? 'bg-accent-gradient text-black' : 'bg-surface-3 text-white/80'}`}>{ok ? <Check size={17} /> : <WorkoutIcon type={it.type} size={16} />}</span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] ${ok ? 'text-muted line-through' : 'font-medium'}`}>{it.title || WORKOUT_LABELS[it.type]}</span>
        <span className="block truncate text-xs text-muted">
          {fmtDuration(it.durationMin)} · {INTENSITY_LABELS[it.intensity]}
          {kcal !== null ? ` · 约 ${fmtNum(kcal)} kcal` : ''}
        </span>
      </span>
      {!ok && date <= today && (
        <Button size="sm" variant="primary" onClick={() => onLog(it, date)}>
          记录
        </Button>
      )}
    </div>
  );
}

interface Common {
  settings: UserSettings;
  workouts: WorkoutRecord[];
  today: string;
  weightKg: number | null;
  onLog: (item: PlanItem, date: string) => void;
}

/** Home page: today's planned sessions only (nothing when there is no plan or it's a rest day). */
export function TodayPlan({ settings, workouts, today, weightKg, onLog }: Common) {
  const plan = settings.weeklyPlan;
  if (!plan) return null;
  const idx = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const items = plan[idx];
  if (!items.length) return null;
  return (
    <Card>
      <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-accent">
        <CalendarCheck size={14} /> 今日运动计划
      </p>
      {items.map((it) => (
        <ItemRow key={it.id} it={it} date={today} today={today} workouts={workouts} weightKg={weightKg} onLog={onLog} />
      ))}
    </Card>
  );
}

/** Workout page: one card for the whole week — calendar strip, totals, plan progress and today's sessions. */
export function WeekCard({ settings, workouts, today, weightKg, onLog, onEditPlan }: Common & { onEditPlan: () => void }) {
  const plan = settings.weeklyPlan;
  const monday = startOfWeek(today);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const items = plan?.[i] ?? [];
    return { date, items, logged: workouts.some((w) => w.date === date), planned: items.length > 0 };
  });
  const stats = workoutStats(workouts, monday, addDays(monday, 6));
  const total = plan?.flat().length ?? 0;
  const done = days.reduce((a, d) => a + d.items.filter((it) => isDone(it, d.date, workouts)).length, 0);
  const todayIdx = days.findIndex((d) => d.date === today);
  const next = days.slice(todayIdx + 1).find((d) => d.items.length);
  const burn = planBurn(plan, weightKg);

  return (
    <Card glow>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-[17px] font-semibold">本周</h2>
          <p className="text-xs text-muted">
            {formatShortDate(monday)} – {formatShortDate(addDays(monday, 6))}
          </p>
        </div>
        {plan && (
          <button type="button" onClick={onEditPlan} className="rounded-xl bg-surface-2 px-3 py-1.5 text-sm text-white/85 active:scale-95">
            编辑计划
          </button>
        )}
      </div>

      <div className="flex justify-between">
        {days.map((d, i) => {
          const isToday = d.date === today;
          const missed = d.planned && !d.logged && d.date < today;
          return (
            <div key={d.date} className="flex flex-col items-center gap-1">
              <span className={`text-[11px] ${isToday ? 'font-semibold text-white' : 'text-muted'}`}>{WEEKDAY_NAMES[i].slice(1)}</span>
              <span
                className={`grid size-9 place-items-center rounded-full text-xs tabular ${
                  d.logged ? 'bg-accent-gradient font-semibold text-black' : d.planned ? `border-2 border-dashed ${missed ? 'border-rose-400/50 text-rose-200/70' : 'border-accent/60 text-white'}` : isToday ? 'border border-white/40' : 'bg-surface-2 text-muted'
                }`}
              >
                {d.logged ? <Check size={15} /> : d.date.slice(8)}
              </span>
            </div>
          );
        })}
      </div>
      {plan && <p className="mt-2 text-center text-[11px] text-muted">绿色 = 已运动 · 虚线 = 计划要运动</p>}

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Tile label="次数" value={plan ? `${stats.sessions}/${total}` : String(stats.sessions)} />
        <Tile label="时长" value={fmtDuration(stats.totalMinutes)} />
        <Tile label="消耗" value={stats.sessionsWithCalories ? `${fmtNum(stats.caloriesBurned)}` : '—'} />
      </div>

      {plan ? (
        <div className="mt-3 border-t border-line pt-2">
          {days[todayIdx].items.length > 0 ? (
            <>
              <p className="pt-1 text-xs font-medium text-muted">今天</p>
              {days[todayIdx].items.map((it) => (
                <ItemRow key={it.id} it={it} date={today} today={today} workouts={workouts} weightKg={weightKg} onLog={onLog} />
              ))}
            </>
          ) : (
            <p className="py-2 text-sm text-muted">
              今天休息{next ? ` · 下次：${WEEKDAY_NAMES[days.indexOf(next)]} ${next.items.map((it) => it.title || WORKOUT_LABELS[it.type]).join('、')}` : ''}
            </p>
          )}
          {/* Missed planned sessions earlier this week can still be logged. */}
          {days.slice(0, todayIdx).some((d) => d.items.some((it) => !isDone(it, d.date, workouts))) && (
            <details className="mt-1">
              <summary className="cursor-pointer py-1 text-xs text-muted">补记本周之前的计划</summary>
              {days.slice(0, todayIdx).flatMap((d) =>
                d.items
                  .filter((it) => !isDone(it, d.date, workouts))
                  .map((it) => (
                    <div key={it.id}>
                      <p className="pt-1 text-[11px] text-muted">{WEEKDAY_NAMES[days.indexOf(d)]}</p>
                      <ItemRow it={it} date={d.date} today={today} workouts={workouts} weightKg={weightKg} onLog={onLog} />
                    </div>
                  )),
              )}
            </details>
          )}
          <p className="mt-1 text-[11px] text-muted">
            计划完成 {done}/{total}
            {weightKg ? ` · 全周约 ${fmtNum(burn.weeklyGross)} kcal` : ''}
          </p>
        </div>
      ) : (
        <div className="mt-3 rounded-2xl bg-accent/[0.06] p-3">
          <p className="text-sm">还没有运动计划。告诉 App 你的目标和喜欢的运动（例如篮球），帮你排好一周。</p>
          <Button variant="primary" className="mt-2" icon={<Sparkles size={16} />} onClick={onEditPlan}>
            生成运动计划
          </Button>
        </div>
      )}
    </Card>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] px-2 py-2">
      <p className="truncate text-sm font-semibold tabular">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}
