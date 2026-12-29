import { ListChecks, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { NumberField, TextArea, TextField } from '../../components/ui/Field';
import { Sheet } from '../../components/ui/Sheet';
import { useSubmit } from '../../hooks/useSubmit';
import { addWorkout, deleteWorkout, updateWorkout, type ExerciseInput } from '../../services/workoutService';
import { WORKOUT_TYPES, type WorkoutExercise, type WorkoutRecord, type WorkoutType } from '../../types';
import { todayISO } from '../../utils/date';
import { WORKOUT_LABELS } from '../../utils/labels';
import { checkDate, checkNumber, checkText, hasErrors, LIMITS } from '../../utils/validation';
import { OTHER_ACTIVITIES, TITLE_SUGGESTIONS } from '../../data/exerciseCatalog';
import { ExercisePicker } from './ExercisePicker';
import { WorkoutIcon } from './workoutIcons';

interface Props {
  open: boolean;
  onClose: () => void;
  record?: WorkoutRecord | null;
  exercises?: WorkoutExercise[];
}

export function WorkoutFormSheet({ open, onClose, record, exercises }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={record ? '编辑运动' : '添加运动'}>
      {open && <WorkoutFormBody key={record?.id ?? 'new'} record={record ?? null} initialExercises={exercises ?? []} onDone={onClose} />}
    </Sheet>
  );
}

interface ExerciseRow {
  key: number;
  name: string;
  sets: string;
  reps: string;
  weightKg: string;
  notes: string;
}

let rowKey = 1;
const blankRow = (): ExerciseRow => ({ key: rowKey++, name: '', sets: '', reps: '', weightKg: '', notes: '' });
const str = (n: number | null) => (n === null ? '' : String(n));

function WorkoutFormBody({ record, initialExercises, onDone }: { record: WorkoutRecord | null; initialExercises: WorkoutExercise[]; onDone: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const [type, setType] = useState<WorkoutType>(record?.type ?? 'strength');
  const [title, setTitle] = useState(record?.title ?? '');
  const [date, setDate] = useState(record?.date ?? todayISO());
  const [duration, setDuration] = useState(record ? String(record.durationMin) : '');
  const [calories, setCalories] = useState(record?.caloriesBurned != null ? String(record.caloriesBurned) : '');
  const [notes, setNotes] = useState(record?.notes ?? '');
  const [rows, setRows] = useState<ExerciseRow[]>(() =>
    initialExercises.length
      ? initialExercises.map((e) => ({ key: rowKey++, name: e.name, sets: str(e.sets), reps: str(e.reps), weightKg: str(e.weightKg), notes: e.notes }))
      : [blankRow()],
  );
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [exPicker, setExPicker] = useState(false);

  const isBlank = (r: ExerciseRow) => !r.name.trim() && !r.sets && !r.reps && !r.weightKg && !r.notes.trim();
  const toggleExercise = (name: string) =>
    setRows((rs) => {
      if (rs.some((r) => r.name.trim() === name)) {
        const left = rs.filter((r) => r.name.trim() !== name);
        return left.length ? left : [blankRow()];
      }
      const kept = rs.filter((r) => !isBlank(r));
      return [...kept, { ...blankRow(), name }];
    });
  const titleChips = type === 'other' ? OTHER_ACTIVITIES : (TITLE_SUGGESTIONS[type] ?? []);

  const setRow = (key: number, patch: Partial<ExerciseRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const [dur, durErr] = checkNumber(duration, { label: '时长', required: true, integer: true, ...LIMITS.duration });
    const [kcal, kcalErr] = checkNumber(calories, { label: '热量', ...LIMITS.burned });
    const errs: Record<string, string | undefined> = {
      date: checkDate(date),
      duration: durErr,
      calories: kcalErr,
      title: checkText(title, type === 'other' ? '运动名称' : '标题', 80, type === 'other'),
      notes: checkText(notes, '备注', 1000, false),
    };
    const exercises: ExerciseInput[] = [];
    if (type === 'strength') {
      for (const r of rows) {
        const filled = r.name.trim() || r.sets || r.reps || r.weightKg || r.notes.trim();
        if (!filled) continue;
        const [sets, sErr] = checkNumber(r.sets, { label: '组数', integer: true, ...LIMITS.sets });
        const [reps, rErr] = checkNumber(r.reps, { label: '次数', integer: true, ...LIMITS.reps });
        const [kg, kErr] = checkNumber(r.weightKg, { label: '重量', ...LIMITS.liftKg });
        const nErr = checkText(r.name, '动作名称', 80);
        errs[`ex-${r.key}`] = nErr ?? sErr ?? rErr ?? kErr;
        exercises.push({ name: r.name, sets, reps, weightKg: kg, notes: r.notes });
      }
    }
    setErrors(errs);
    if (hasErrors(errs) || dur === null) return;
    void run(async () => {
      try {
        const input = { date, type, title, durationMin: dur, caloriesBurned: kcal === null ? null : Math.round(kcal), notes };
        if (record?.id !== undefined) await updateWorkout(record.id, input, exercises);
        else await addWorkout(input, exercises);
        toast(record ? '运动已更新' : '运动已添加');
        onDone();
      } catch (err) {
        console.error(err);
        toast('保存失败，请重试。', 'error');
      }
    });
  };

  const remove = async () => {
    if (record?.id === undefined) return;
    const ok = await confirm({ title: '删除这条运动记录？', message: `${record.date} 的${WORKOUT_LABELS[record.type]}，包括其中的动作。`, confirmLabel: '删除', destructive: true });
    if (!ok) return;
    await run(async () => {
      await deleteWorkout(record.id!);
      toast('运动已删除');
      onDone();
    });
  };

  if (exPicker) return <ExercisePicker selected={rows.map((r) => r.name)} onToggle={toggleExercise} onDone={() => setExPicker(false)} />;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">运动类型</p>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="运动类型">
          {WORKOUT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              onClick={() => setType(t)}
              className={`flex h-16 flex-col items-center justify-center gap-1 rounded-2xl border text-[11px] font-medium transition ${type === t ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line bg-surface-2 text-muted'}`}
            >
              <WorkoutIcon type={t} />
              {t === 'strength' ? '健身' : WORKOUT_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      <TextField
        label={type === 'other' ? '运动名称' : '标题（选填）'}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={errors.title}
        placeholder={type === 'strength' ? '例如 胸肩训练' : type === 'other' ? '例如 羽毛球' : '例如 傍晚训练'}
      />
      {titleChips.length > 0 && (
        <div className="no-scrollbar -mx-5 -mt-2 flex gap-2 overflow-x-auto px-5" aria-label="常见选项">
          {titleChips.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTitle(t)}
              className={`h-8 shrink-0 rounded-full px-3 text-[13px] transition ${title === t ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-muted'}`}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <TextField label="日期" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} />
        <NumberField label="时长" suffix="分钟" integer value={duration} onChange={(e) => setDuration(e.target.value)} error={errors.duration} placeholder="45" />
      </div>
      <NumberField label="消耗热量（选填）" suffix="kcal" value={calories} onChange={(e) => setCalories(e.target.value)} error={errors.calories} hint="不清楚可以留空，App 不会自动估算。" placeholder="—" />

      {type === 'strength' && (
        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">训练动作</p>
          <div className="space-y-2.5">
            {rows.map((r, i) => (
              <div key={r.key} className={`rounded-2xl border bg-surface-2 p-3 ${errors[`ex-${r.key}`] ? 'border-rose-500/50' : 'border-line'}`}>
                <div className="flex items-center gap-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-3 text-xs text-muted">{i + 1}</span>
                  <input value={r.name} onChange={(e) => setRow(r.key, { name: e.target.value })} placeholder="动作，例如 卧推" aria-label={`动作 ${i + 1} 名称`} className="h-10 min-w-0 flex-1 bg-transparent outline-none placeholder:text-white/30" />
                  <button type="button" aria-label={`删除动作 ${i + 1}`} onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [blankRow()]))} className="grid size-8 place-items-center rounded-lg text-muted active:bg-surface-3">
                    <X size={16} />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      ['sets', '组', 'numeric'],
                      ['reps', '次', 'numeric'],
                      ['weightKg', 'kg', 'decimal'],
                    ] as const
                  ).map(([k, label, mode]) => (
                    <label key={k} className="flex h-10 items-center rounded-xl bg-surface-3 px-3">
                      <input inputMode={mode} value={r[k]} onChange={(e) => setRow(r.key, { [k]: e.target.value })} placeholder="0" aria-label={`动作 ${i + 1} ${label}`} className="w-full min-w-0 bg-transparent outline-none placeholder:text-white/25" />
                      <span className="text-xs text-muted">{label}</span>
                    </label>
                  ))}
                </div>
                <input value={r.notes} onChange={(e) => setRow(r.key, { notes: e.target.value })} placeholder="备注（选填）" aria-label={`动作 ${i + 1} 备注`} className="mt-2 h-10 w-full rounded-xl bg-surface-3 px-3 outline-none placeholder:text-white/25" />
                {errors[`ex-${r.key}`] && <p className="mt-1.5 text-xs text-rose-300">{errors[`ex-${r.key}`]}</p>}
              </div>
            ))}
          </div>
          <div className="mt-2.5 flex gap-2">
            <Button size="sm" variant="primary" icon={<ListChecks size={16} />} onClick={() => setExPicker(true)}>
              从动作库选择
            </Button>
            <Button size="sm" icon={<Plus size={16} />} onClick={() => setRows((rs) => [...rs, blankRow()])}>
              手动添加
            </Button>
          </div>
        </div>
      )}

      <TextArea label="备注（选填）" value={notes} onChange={(e) => setNotes(e.target.value)} error={errors.notes} placeholder="今天练得怎么样？" />

      <div className="flex gap-2 pt-1">
        {record && <Button variant="danger" onClick={remove} icon={<Trash2 size={16} />} aria-label="删除运动" disabled={busy} />}
        <Button type="submit" variant="primary" block loading={busy}>
          {record ? '保存修改' : '保存运动'}
        </Button>
      </div>
    </form>
  );
}
