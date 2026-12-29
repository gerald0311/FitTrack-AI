import { useState, type FormEvent } from 'react';
import { useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { NumberField } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { useSubmit } from '../../hooks/useSubmit';
import { saveSettings } from '../../services/settingsService';
import { checkNumber, LIMITS } from '../../utils/validation';

export function TargetSheet({ open, onClose, current }: { open: boolean; onClose: () => void; current: number | null }) {
  return (
    <Sheet open={open} onClose={onClose} title="Target weight">
      {open && <Body current={current} onDone={onClose} />}
    </Sheet>
  );
}

function Body({ current, onDone }: { current: number | null; onDone: () => void }) {
  const toast = useToast();
  const [busy, run] = useSubmit();
  const [value, setValue] = useState(current ? String(current) : '');
  const [error, setError] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const [n, err] = checkNumber(value, { label: 'Target weight', ...LIMITS.weight });
    setError(err);
    if (err) return;
    void run(async () => {
      await saveSettings({ targetWeight: n === null ? null : Math.round(n * 10) / 10 });
      toast(n === null ? 'Target cleared' : 'Target saved');
      onDone();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <NumberField label="Target weight" suffix="kg" value={value} onChange={(e) => setValue(e.target.value)} error={error} hint="Leave blank to remove the target." placeholder="e.g. 68" autoFocus />
      <Button type="submit" variant="primary" block loading={busy}>
        Save target
      </Button>
    </form>
  );
}
