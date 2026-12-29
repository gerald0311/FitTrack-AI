import { ChevronDown, Copy, ListChecks, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { NumberField, TextArea, TextField } from '../../components/ui/Field';
import { Segmented } from '../../components/ui/Segmented';
import { useExercisesByWorkout, useWeights, useWorkouts } from '../../hooks/useData';
import { INTENSITY_LABELS, metFor, TYPE_METS } from '../../data/metValues';
import { estimateBurn } from '../../utils/energy';
import { describeSession, exerciseHistory, lastAndBest } from '../../utils/exerciseHistory';
import { formatDateSmart } from '../../utils/date';
import { Sheet } from '../../components/ui/Sheet';
import { useSubmit } from '../../hooks/useSubmit';
import { addWorkout, deleteWorkout, updateWorkout, type ExerciseInput } from '../../services/workoutService';
import { WORKOUT_TYPES, type Intensity, type WorkoutExercise, type WorkoutRecord, type WorkoutType } from '../../types';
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
  /** Prefill for a new workout, e.g. from the weekly plan. */
  prefill?: WorkoutPrefill | null;
}

export interface WorkoutPrefill {
  date: string;
  type: WorkoutType;
  title: string;
  durationMin: number;
  intensity: Intensity;
}

export function WorkoutFormSheet({ open, onClose, record, exercises, prefill }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={record ? '编辑运动' : prefill ? '按计划记录' : '添加运动'}>
      {open && <WorkoutFormBody key={record?.id ?? 'new'} record={record ?? null} prefill={prefill ?? null} initialExercises={exercises ?? []} onDone={onClose} />}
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

function WorkoutFormBody({ record, prefill, initialExercises, onDone }: { record: WorkoutRecord | null; prefill: WorkoutPrefill | null; initialExercises: WorkoutExercise[]; onDone: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const [type, setType] = useState<WorkoutType>(record?.type ?? prefill?.type ?? 'strength');
  const [title, setTitle] = useState(record?.title ?? prefill?.title ?? '');
  const [date, setDate] = useState(record?.date ?? prefill?.date ?? todayISO());
  const [duration, setDuration] = useState(record ? String(record.durationMin) : prefill ? String(prefill.durationMin) : '');
  const [intensity, setIntensity] = useState<Intensity>(record?.intensity ?? prefill?.intensity ?? 'moderate');
  const weights = useWeights();
  const allWorkouts = useWorkouts();
  const allExercises = useExercisesByWorkout();
  const bodyWeight = weights?.at(-1)?.weight ?? null;
  const history = useMemo(() => (allWorkouts && allExercises ? exerciseHistory(allWorkouts, allExercises) : null), [allWorkouts, allExercises]);
  const lastSameType = (allWorkouts ?? []).find((w) => w.type === type && w.id !== record?.id);
  const [calories, setCalories] = useState(record?.caloriesBurned != null ? String(record.caloriesBurned) : '');
  // New workouts: calories follow the estimate until the user types their own number.
  const [caloriesTouched, setCaloriesTouched] = useState(!!record);
  const [more, setMore] = useState(false);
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

  const durN = Number(duration);
  const estimate = bodyWeight && Number.isInteger(durN) && durN > 0 ? estimateBurn(type, title, intensity, durN, bodyWeight) : null;
  const met = metFor(type, title, intensity);
  function effectiveCalories(): string {
    return caloriesTouched ? calories : estimate !== null ? String(estimate) : '';
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const [dur, durErr] = checkNumber(duration, { label: '时长', required: true, integer: true, ...LIMITS.duration });
    const [kcal, kcalErr] = checkNumber(effectiveCalories(), { label: '热量', ...LIMITS.burned });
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
        const input = { date, type, title, durationMin: dur, caloriesBurned: kcal === null ? null : Math.round(kcal), intensity, notes };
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

  const copyLast = () => {
    if (!lastSameType) return;
    setTitle(lastSameType.title);
    setDuration(String(lastSameType.durationMin));
    if (lastSameType.intensity) setIntensity(lastSameType.intensity);
    if (lastSameType.type === 'strength' && lastSameType.id !== undefined) {
      const ex = allExercises?.get(lastSameType.id) ?? [];
      if (ex.length) setRows(ex.map((e) => ({ key: rowKey++, name: e.name, sets: str(e.sets), reps: str(e.reps), weightKg: str(e.weightKg), notes: '' })));
    }
    toast(`已复制 ${formatDateSmart(lastSameType.date)} 的记录`, 'info');
  };

  if (exPicker) return <ExercisePicker selected={rows.map((r) => r.name)} onToggle={toggleExercise} onDone={() => setExPicker(false)} />;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">运动类型</p>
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

      {!record && lastSameType && (
        <Button size="sm" block icon={<Copy size={15} />} onClick={copyLast}>
          复制上次{type === 'strength' ? '健身（含动作和重量）' : WORKOUT_LABELS[type]}：{formatDateSmart(lastSameType.date)}
        </Button>
      )}

      {type === 'other' && (
        <>
          <TextField label="运动名称" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder="例如 羽毛球" />
        {titleChips.length > 0 && (
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5" aria-label="常见选项">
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
        </>
      )}

      <div>
        <NumberField label="时长" suffix="分钟" integer value={duration} onChange={(e) => setDuration(e.target.value)} error={errors.duration} placeholder="例如 60" />
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {[30, 45, 60, 90, 120].map((m) => (
            <button key={m} type="button" onClick={() => setDuration(String(m))} className={`h-9 rounded-xl text-sm ${durN === m ? 'bg-accent/15 font-semibold text-accent' : 'bg-surface-2 text-muted'}`}>
              {m}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">强度</p>
        <Segmented label="强度" value={intensity} onChange={setIntensity} options={(['light', 'moderate', 'vigorous'] as const).map((v) => ({ value: v, label: INTENSITY_LABELS[v] }))} />
        {type !== 'other' && <p className="mt-1 text-[11px] text-muted">{TYPE_METS[type].note}</p>}
      </div>

      <div>
        <NumberField
          label="消耗热量"
          suffix="kcal"
          value={effectiveCalories()}
          onChange={(e) => {
            setCaloriesTouched(true);
            setCalories(e.target.value);
          }}
          error={errors.calories}
          hint={
            estimate !== null
              ? !caloriesTouched
                ? `自动估算：MET ${met} × ${bodyWeight} kg × ${durN} 分钟，可以改`
                : `估算约 ${estimate} kcal`
              : !bodyWeight
                ? '记录体重后会自动估算。选填。'
                : met === null
                  ? '这项运动没有标准数值，可以自己填，或留空。'
                  : '填好时长后会自动估算。'
          }
          placeholder="—"
        />
        {caloriesTouched && estimate !== null && calories !== String(estimate) && (
          <button
            type="button"
            onClick={() => {
              setCaloriesTouched(false);
              setCalories('');
            }}
            className="mt-1 text-xs text-accent"
          >
            改用估算值 {estimate} kcal
          </button>
        )}
      </div>

      {type === 'strength' && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">训练动作</p>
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
                {(() => {
                  if (!history || !r.name.trim()) return null;
                  const { last, best } = lastAndBest(history, r.name, record?.id);
                  if (!last) return null;
                  return (
                    <p className="mt-1 pl-9 text-[11px] text-muted">
                      上次 {formatDateSmart(last.date)}：{describeSession(last)}
                      {best?.weightKg != null && <span className="text-accent"> · 最佳 {best.weightKg} kg</span>}
                    </p>
                  );
                })()}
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
                {r.notes && <input value={r.notes} onChange={(e) => setRow(r.key, { notes: e.target.value })} placeholder="备注（选填）" aria-label={`动作 ${i + 1} 备注`} className="mt-2 h-10 w-full rounded-xl bg-surface-3 px-3 outline-none placeholder:text-white/25" />}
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

      <div className="rounded-2xl border border-line">
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more || !!errors.date} className="flex w-full items-center justify-between px-4 py-3 text-left text-sm">
          <span>
            更多选项
            <span className="block text-xs text-muted">
              日期：{formatDateSmart(date)}
              {type !== 'other' && title ? ` · ${title}` : ''}
              {notes ? ' · 有备注' : ''}
            </span>
          </span>
          <ChevronDown size={18} className={`text-muted transition ${more ? 'rotate-180' : ''}`} />
        </button>
        {(more || !!errors.date || !!errors.title || !!errors.notes) && (
          <div className="space-y-4 border-t border-line p-4">
            <TextField label="日期" type="date" value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} />
            {type !== 'other' && (
              <>
                <TextField label="标题（选填）" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder={type === 'strength' ? '例如 胸肩训练' : '例如 傍晚训练'} />
                {titleChips.length > 0 && (
                  <div className="no-scrollbar -mx-4 -mt-2 flex gap-2 overflow-x-auto px-4" aria-label="常见选项">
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
              </>
            )}
            <TextArea label="备注（选填）" value={notes} onChange={(e) => setNotes(e.target.value)} error={errors.notes} placeholder="今天练得怎么样？" />
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-1">
        {record && <Button variant="danger" onClick={remove} icon={<Trash2 size={16} />} aria-label="删除运动" disabled={busy} />}
        <Button type="submit" variant="primary" block loading={busy}>
          {record ? '保存修改' : '保存运动'}
        </Button>
      </div>
    </form>
  );
}
