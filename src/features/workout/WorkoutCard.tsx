import { ChevronRight } from 'lucide-react';
import type { WorkoutExercise, WorkoutRecord } from '../../types';
import { fmtDuration, fmtNum } from '../../utils/format';
import { WORKOUT_COLORS, WORKOUT_LABELS } from '../../utils/labels';
import { WorkoutIcon } from './workoutIcons';

export function WorkoutCard({ workout, exercises, onClick }: { workout: WorkoutRecord; exercises?: WorkoutExercise[]; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="w-full rounded-2xl border border-line bg-surface-2 p-3.5 text-left active:bg-surface-3">
        <div className="flex items-center gap-3">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${WORKOUT_COLORS[workout.type]}`}>
            <WorkoutIcon type={workout.type} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{workout.title || WORKOUT_LABELS[workout.type]}</span>
            <span className="block truncate text-xs text-muted">
              {workout.title ? `${WORKOUT_LABELS[workout.type]} · ` : ''}
              {fmtDuration(workout.durationMin)} · {workout.caloriesBurned !== null ? `${fmtNum(workout.caloriesBurned)} kcal` : 'kcal n/a'}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-muted" />
        </div>
        {exercises && exercises.length > 0 && (
          <ul className="mt-3 space-y-1 border-t border-line pt-2.5 text-[13px]">
            {exercises.map((e) => (
              <li key={e.id} className="flex justify-between gap-3">
                <span className="truncate text-white/85">{e.name}</span>
                <span className="shrink-0 text-muted tabular">
                  {[e.sets !== null && e.reps !== null ? `${e.sets}×${e.reps}` : e.sets !== null ? `${e.sets} sets` : e.reps !== null ? `${e.reps} reps` : null, e.weightKg !== null ? `${fmtNum(e.weightKg, 1)} kg` : null]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </span>
              </li>
            ))}
          </ul>
        )}
        {workout.notes && <p className="mt-2 line-clamp-2 text-xs text-muted">{workout.notes}</p>}
      </button>
    </li>
  );
}
