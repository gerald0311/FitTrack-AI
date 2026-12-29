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
    <Sheet open={open} onClose={onClose} title="目标体重">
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
    const [n, err] = checkNumber(value, { label: '目标体重', ...LIMITS.weight });
    setError(err);
    if (err) return;
    void run(async () => {
      await saveSettings({ targetWeight: n === null ? null : Math.round(n * 10) / 10 });
      toast(n === null ? '已清除目标' : '目标已保存');
      onDone();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <NumberField label="目标体重" suffix="kg" value={value} onChange={(e) => setValue(e.target.value)} error={error} hint="留空则取消目标。" placeholder="例如 68" autoFocus />
      <Button type="submit" variant="primary" block loading={busy}>
        保存目标
      </Button>
    </form>
  );
}
