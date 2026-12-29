import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

const controlBase =
  'w-full rounded-2xl border bg-surface-2 px-4 text-white placeholder:text-white/30 outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/20';

interface WrapProps {
  label: string;
  error?: string;
  hint?: string;
  suffix?: string;
  children: (id: string, cls: string) => ReactNode;
  className?: string;
}

function FieldWrap({ label, error, hint, suffix, children, className = '' }: WrapProps) {
  const id = useId();
  const cls = `${controlBase} ${error ? 'border-rose-500/60' : 'border-line'} ${suffix ? 'pr-14' : ''}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
        {label}
      </label>
      <div className="relative">
        {children(id, cls)}
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted">{suffix}</span>}
      </div>
      {error ? <p className="mt-1 text-xs text-rose-300">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> & {
  label: string;
  error?: string;
  hint?: string;
  suffix?: string;
  className?: string;
};

export function TextField({ label, error, hint, suffix, className, ...rest }: InputProps) {
  return (
    <FieldWrap label={label} error={error} hint={hint} suffix={suffix} className={className}>
      {(id, cls) => <input id={id} className={`${cls} h-12`} aria-invalid={!!error} {...rest} />}
    </FieldWrap>
  );
}

/** Numeric input using the decimal keypad on iOS. Value is kept as a string for validation. */
export function NumberField(props: InputProps & { integer?: boolean }) {
  const { integer, ...rest } = props;
  return <TextField inputMode={integer ? 'numeric' : 'decimal'} autoComplete="off" enterKeyHint="next" {...rest} type="text" />;
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> & {
  label: string;
  error?: string;
  className?: string;
  options: readonly { value: string; label: string }[];
};

export function SelectField({ label, error, options, className, ...rest }: SelectProps) {
  return (
    <FieldWrap label={label} error={error} className={className}>
      {(id, cls) => (
        <select id={id} className={`${cls} h-12`} {...rest}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldWrap>
  );
}

type AreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> & {
  label: string;
  error?: string;
  className?: string;
};

export function TextArea({ label, error, className, ...rest }: AreaProps) {
  return (
    <FieldWrap label={label} error={error} className={className}>
      {(id, cls) => <textarea id={id} rows={3} className={`${cls} resize-none py-3`} {...rest} />}
    </FieldWrap>
  );
}
