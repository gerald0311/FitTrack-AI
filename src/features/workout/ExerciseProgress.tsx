import { Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import type { WorkoutExercise, WorkoutRecord } from '../../types';
import { formatDateSmart, formatShortDate } from '../../utils/date';
import { exerciseHistory } from '../../utils/exerciseHistory';
import { fmtNum } from '../../utils/format';

/** Heaviest weight per session for one exercise, plus personal best. */
export function ExerciseProgress({ workouts, exercises }: { workouts: WorkoutRecord[]; exercises: Map<number, WorkoutExercise[]> }) {
  const history = useMemo(() => exerciseHistory(workouts, exercises), [workouts, exercises]);
  // Exercises with at least one weighted set, most frequent first.
  const options = useMemo(() => {
    const names = new Map<string, string>();
    for (const list of exercises.values()) for (const e of list) if (e.weightKg !== null && e.name.trim()) names.set(e.name.trim().toLowerCase(), e.name.trim());
    return [...names.entries()].map(([key, label]) => ({ key, label, n: history.get(key)?.length ?? 0 })).sort((a, b) => b.n - a.n);
  }, [exercises, history]);
  const [picked, setPicked] = useState<string | null>(null);
  const key = picked ?? options[0]?.key ?? null;

  const series = useMemo(() => {
    if (!key) return [];
    const byDate = new Map<string, number>();
    for (const s of history.get(key) ?? []) if (s.weightKg !== null) byDate.set(s.date, Math.max(byDate.get(s.date) ?? 0, s.weightKg));
    return [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, kg]) => ({ date, kg }));
  }, [history, key]);
  const best = series.reduce<{ date: string; kg: number } | null>((b, p) => (!b || p.kg > b.kg ? p : b), null);
  const first = series[0];
  const last = series.at(-1);

  return (
    <Card>
      <CardHeader title="动作进步" subtitle="每次训练用的最大重量" icon={<Trophy size={16} />} />
      {options.length === 0 ? (
        <EmptyState compact icon={<Trophy size={20} />} title="还没有带重量的健身记录" message="记录健身动作的重量后，这里会显示进步曲线和最佳纪录。" />
      ) : (
        <>
          <select value={key ?? ''} onChange={(e) => setPicked(e.target.value)} aria-label="选择动作" className="mb-3 h-11 w-full rounded-2xl border border-line bg-surface-2 px-4 outline-none">
            {options.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}（{o.n} 次）
              </option>
            ))}
          </select>
          <div className="mb-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white/[0.04] py-2">
              <p className="font-semibold tabular text-accent">{best ? `${fmtNum(best.kg, 1)} kg` : '—'}</p>
              <p className="text-[10px] text-muted">最佳{best ? ` · ${formatShortDate(best.date)}` : ''}</p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] py-2">
              <p className="font-semibold tabular">{last ? `${fmtNum(last.kg, 1)} kg` : '—'}</p>
              <p className="text-[10px] text-muted">最近{last ? ` · ${formatDateSmart(last.date)}` : ''}</p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] py-2">
              <p className="font-semibold tabular">{first && last && series.length > 1 ? `${last.kg - first.kg >= 0 ? '+' : ''}${fmtNum(last.kg - first.kg, 1)} kg` : '—'}</p>
              <p className="text-[10px] text-muted">比第一次</p>
            </div>
          </div>
          {series.length > 1 ? (
            <div className="-mx-2 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fill: '#8b90a0', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis tick={{ fill: '#8b90a0', fontSize: 11 }} axisLine={false} tickLine={false} width={44} domain={['dataMin - 5', 'dataMax + 5']} />
                  <Tooltip contentStyle={{ background: '#1b1e26', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 12 }} labelStyle={{ color: '#8b90a0' }} labelFormatter={(l) => formatShortDate(String(l))} formatter={(v) => [`${fmtNum(Number(v), 1)} kg`, '最大重量']} />
                  <Line type="monotone" dataKey="kg" stroke="#c6f432" strokeWidth={2.5} dot={{ r: 3, fill: '#c6f432', strokeWidth: 0 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-4 text-center text-sm text-muted">再练一次这个动作就能看到曲线。</p>
          )}
        </>
      )}
    </Card>
  );
}
