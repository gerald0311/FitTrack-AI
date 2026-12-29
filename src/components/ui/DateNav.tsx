import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatDateSmart, isISODate } from '../../utils/date';

interface Props {
  date: string;
  today: string;
  onChange: (d: string) => void;
}

/** Previous / next day with a native date picker in the middle. */
export function DateNav({ date, today, onChange }: Props) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Previous day" onClick={() => onChange(addDays(date, -1))} className="grid size-11 place-items-center rounded-2xl bg-surface-2 active:scale-95">
        <ChevronLeft size={20} />
      </button>
      <label className="relative flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-surface-2 font-medium">
        <CalendarDays size={16} className="text-muted" />
        {formatDateSmart(date, today)}
        <input
          type="date"
          value={date}
          aria-label="Pick date"
          onChange={(e) => isISODate(e.target.value) && onChange(e.target.value)}
          className="absolute inset-0 opacity-0"
        />
      </label>
      <button type="button" aria-label="Next day" onClick={() => onChange(addDays(date, 1))} disabled={date >= today} className="grid size-11 place-items-center rounded-2xl bg-surface-2 active:scale-95 disabled:opacity-30">
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
