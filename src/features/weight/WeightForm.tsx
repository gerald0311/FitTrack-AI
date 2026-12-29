import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { NumberField, TextField } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { useSubmit } from '../../hooks/useSubmit';
import { addWeight, deleteWeight, updateWeight } from '../../services/weightService';
import type { WeightRecord } from '../../types';
import { nowTime, todayISO } from '../../utils/date';
import { checkDate, checkNumber, checkText, checkTime, hasErrors, LIMITS } from '../../utils/validation';

interface Props {
  open: boolean;
  onClose: () => void;
  record?: WeightRecord | null;
  /** Prefill for a new record, e.g. the latest weight. */
  suggestedWeight?: number | null;
}

export function WeightFormSheet({ open, onClose, record, suggestedWeight }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={record ? '编辑体重' : '记录体重'}>
      {open && <WeightFormBody key={record?.id ?? 'new'} record={record ?? null} suggestedWeight={suggestedWeight ?? null} onDone={onClose} />}
    </Sheet>
  );
}

function WeightFormBody({ record, suggestedWeight, onDone }: { record: WeightRecord | null; suggestedWeight: number | null; onDone: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const [weight, setWeight] = useState(record ? String(record.weight) : suggestedWeight ? String(suggestedWeight) : '');
  const [date, setDate] = useState(record?.date ?? todayISO());
  const [time, setTime] = useState(record?.time ?? nowTime());
  const [note, setNote] = useState(record?.note ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const [w, wErr] = checkNumber(weight, { label: '体重', required: true, ...LIMITS.weight });
    const errs = { weight: wErr, date: checkDate(date), time: checkTime(time), note: checkText(note, '备注', 200, false) };
    setErrors(errs);
    if (hasErrors(errs) || w === null) return;
    void run(async () => {
      try {
        const input = { weight: Math.round(w * 100) / 100, date, time, note };
        if (record?.id !== undefined) await updateWeight(record.id, input);
        else await addWeight(input);
        toast(record ? '体重已更新' : '体重已记录');
        onDone();
      } catch (err) {
        console.error(err);
        toast('保存失败，请重试。', 'error');
      }
    });
  };

  const remove = async () => {
    if (record?.id === undefined) return;
    const ok = await confirm({ title: '删除这条体重记录？', message: `${record.weight} kg on ${record.date} ${record.time}`, confirmLabel: '删除', destructive: true });
    if (!ok) return;
    await run(async () => {
      await deleteWeight(record.id!);
      toast('记录已删除');
      onDone();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <NumberField label="体重" suffix="kg" value={weight} onChange={(e) => setWeight(e.target.value)} error={errors.weight} placeholder="例如 72.4" autoFocus={!record} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="日期" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} error={errors.date} />
        <TextField label="时间" type="time" value={time} onChange={(e) => setTime(e.target.value)} error={errors.time} />
      </div>
      <TextField label="备注（选填）" value={note} onChange={(e) => setNote(e.target.value)} error={errors.note} placeholder="例如 晨跑后" />
      <div className="flex gap-2 pt-2">
        {record && <Button variant="danger" onClick={remove} icon={<Trash2 size={16} />} aria-label="删除记录" disabled={busy} />}
        <Button type="submit" variant="primary" block loading={busy}>
          {record ? '保存修改' : '保存体重'}
        </Button>
      </div>
    </form>
  );
}
