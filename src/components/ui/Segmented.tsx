interface SegmentedProps<T extends string> {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
  label?: string;
}

export function Segmented<T extends string>({ value, options, onChange, className = '', label }: SegmentedProps<T>) {
  return (
    <div role="tablist" aria-label={label} className={`flex rounded-2xl bg-surface-2 p-1 ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`h-9 flex-1 rounded-xl text-sm font-medium transition ${active ? 'bg-surface-3 text-white shadow' : 'text-muted'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
