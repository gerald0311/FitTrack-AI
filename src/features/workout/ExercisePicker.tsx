import { Check, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { EXERCISE_GROUPS } from '../../data/exerciseCatalog';

interface Props {
  /** Exercise names already in the workout. */
  selected: string[];
  onToggle: (name: string) => void;
  onDone: () => void;
}

/** "卧推 Bench Press" → { zh: "卧推", en: "Bench Press" } */
function split(item: string) {
  const i = item.indexOf(' ');
  return i < 0 ? { zh: item, en: '' } : { zh: item.slice(0, i), en: item.slice(i + 1) };
}

export function ExercisePicker({ selected, onToggle, onDone }: Props) {
  const [group, setGroup] = useState<string>('all');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const list = useMemo(
    () =>
      EXERCISE_GROUPS.filter((g) => group === 'all' || g.group === group).flatMap((g) =>
        g.items.filter((it) => !q || it.toLowerCase().includes(q)).map((it) => ({ ...split(it), group: g.group })),
      ),
    [group, q],
  );
  const chosen = new Set(selected.map((s) => s.trim()));

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索动作，例如 深蹲 / squat"
          aria-label="搜索动作"
          className="h-12 w-full rounded-2xl border border-line bg-surface-2 pl-11 pr-4 outline-none focus:border-accent/60"
        />
      </div>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5" role="radiogroup" aria-label="部位">
        {['all', ...EXERCISE_GROUPS.map((g) => g.group)].map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={group === g}
            onClick={() => setGroup(g)}
            className={`h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition ${group === g ? 'bg-accent-gradient text-black' : 'bg-surface-2 text-muted'}`}
          >
            {g === 'all' ? '全部' : g}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">点一下加入，再点一下取消。已选 {selected.filter((s) => s.trim()).length} 个动作。</p>
      {list.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">没有匹配的动作，可以返回后手动输入。</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {list.map((it) => {
            const on = chosen.has(it.zh);
            return (
              <li key={`${it.group}-${it.zh}`}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggle(it.zh)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left ${on ? 'bg-accent/10' : 'bg-surface-2 active:bg-surface-3'}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{it.zh}</span>
                    <span className="block truncate text-xs text-muted">
                      {it.en} · {it.group}
                    </span>
                  </span>
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full ${on ? 'bg-accent-gradient text-black' : 'border border-line text-transparent'}`}>
                    <Check size={16} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Button variant="primary" block onClick={onDone}>
        完成
      </Button>
    </div>
  );
}
