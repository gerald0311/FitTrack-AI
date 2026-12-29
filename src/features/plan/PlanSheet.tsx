import { Plus, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Segmented';
import { Sheet } from '../../components/ui/Sheet';
import { INTENSITY_LABELS } from '../../data/metValues';
import { OTHER_ACTIVITIES } from '../../data/exerciseCatalog';
import { useSettings, useWeights } from '../../hooks/useData';
import { useSubmit } from '../../hooks/useSubmit';
import { saveSettings } from '../../services/settingsService';
import { WORKOUT_TYPES, type Goal, type Intensity, type PlanItem, type UserSettings, type WeeklyPlan, type WorkoutType } from '../../types';
import { estimateBurn, GOAL_LABELS, planBurn } from '../../utils/energy';
import { fmtDuration, fmtNum } from '../../utils/format';
import { WORKOUT_LABELS } from '../../utils/labels';
import { generatePlan, WEEKDAY_NAMES } from '../../utils/planGenerator';

export function PlanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useSettings();
  const weights = useWeights();
  return (
    <Sheet open={open} onClose={onClose} title="每周运动计划">
      {open && settings && weights && <PlanBody settings={settings} weightKg={weights.at(-1)?.weight ?? null} onDone={onClose} />}
    </Sheet>
  );
}

const TIPS: Record<Goal, string[]> = {
  lose: [
    '减重主要靠饮食的热量差，运动帮你多消耗、保持肌肉，也让饮食不用控制得太紧。',
    '每周 2 次力量训练可以在少吃的时候保住肌肉，体重下降时更多减的是脂肪。',
    '篮球是很好的有氧运动，比赛强度每小时消耗大约是体重 × 8 kcal。',
    '休息日多走路（快走 30 分钟）也有帮助，而且不太影响恢复。',
  ],
  maintain: ['每周至少 150 分钟中等强度或 75 分钟高强度运动，再加 2 天力量训练（世界卫生组织建议）。'],
  gain: ['增肌以力量训练为主（每周 3 次左右），配合足够蛋白质和少量热量盈余。', '有氧运动保持适量，避免消耗太多影响增肌。'],
};

let k = 0;
const newId = () => `m${Date.now().toString(36)}${(k++).toString(36)}`;

function PlanBody({ settings, weightKg, onDone }: { settings: UserSettings; weightKg: number | null; onDone: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const [goal, setGoal] = useState<Goal>(settings.goal ?? 'lose');
  const [mainType, setMainType] = useState<WorkoutType>('basketball');
  const [mainTitle, setMainTitle] = useState('');
  const [days, setDays] = useState('4');
  const [sessionMin, setSessionMin] = useState('90');
  const [plan, setPlan] = useState<WeeklyPlan | null>(settings.weeklyPlan);
  const [adding, setAdding] = useState<number | null>(null);

  const burn = planBurn(plan, weightKg);
  // WHO: vigorous minutes count double toward the 150–300 min/week moderate target.
  const flat = plan?.flat() ?? [];
  const moderateEq = flat.reduce((a, it) => a + (it.type === 'strength' ? 0 : it.intensity === 'vigorous' ? 2 : it.intensity === 'moderate' ? 1 : 0.5) * it.durationMin, 0);
  const strengthDays = plan ? plan.filter((d) => d.some((it) => it.type === 'strength')).length : 0;

  const generate = () => setPlan(generatePlan({ goal, mainType, mainTitle, daysPerWeek: Number(days), sessionMin: Number(sessionMin) }));
  const removeItem = (day: number, id: string) => setPlan((p) => p && p.map((d, i) => (i === day ? d.filter((it) => it.id !== id) : d)));
  const addItem = (day: number, it: Omit<PlanItem, 'id'>) => {
    setPlan((p) => (p ?? Array.from({ length: 7 }, () => [])).map((d, i) => (i === day ? [...d, { ...it, id: newId() }] : d)));
    setAdding(null);
  };

  const save = () =>
    void run(async () => {
      await saveSettings({ weeklyPlan: plan && plan.some((d) => d.length) ? plan : null, ...(settings.goal ? {} : { goal }) });
      toast('运动计划已保存');
      onDone();
    });

  const clear = async () => {
    const ok = await confirm({ title: '清除运动计划？', message: '已经记录的运动不受影响。', confirmLabel: '清除', destructive: true });
    if (!ok) return;
    await run(async () => {
      await saveSettings({ weeklyPlan: null });
      toast('计划已清除');
      onDone();
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-3xl border border-line bg-surface-2/60 p-4">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles size={16} className="text-accent" /> 帮我生成计划
        </p>
        <div>
          <p className="mb-1.5 text-xs text-muted">目标</p>
          <Segmented label="目标" value={goal} onChange={setGoal} options={(['lose', 'maintain', 'gain'] as const).map((g) => ({ value: g, label: GOAL_LABELS[g] }))} />
        </div>
        <div>
          <p className="mb-1.5 text-xs text-muted">主要运动（你最喜欢、最常做的）</p>
          <div className="flex flex-wrap gap-1.5">
            {WORKOUT_TYPES.map((t) => (
              <button key={t} type="button" aria-pressed={mainType === t} onClick={() => setMainType(t)} className={`h-8 rounded-full px-3 text-[13px] ${mainType === t ? 'bg-accent-gradient font-semibold text-black' : 'bg-surface-3 text-muted'}`}>
                {t === 'strength' ? '健身' : WORKOUT_LABELS[t]}
              </button>
            ))}
          </div>
          {mainType === 'other' && (
            <div className="no-scrollbar -mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4">
              {OTHER_ACTIVITIES.map((a) => (
                <button key={a} type="button" aria-pressed={mainTitle === a} onClick={() => setMainTitle(a)} className={`h-8 shrink-0 rounded-full px-3 text-[13px] ${mainTitle === a ? 'bg-accent/15 text-accent' : 'bg-surface-3 text-muted'}`}>
                  {a}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="mb-1.5 text-xs text-muted">每周运动几天</p>
            <Segmented label="每周天数" value={days} onChange={setDays} options={['3', '4', '5', '6'].map((d) => ({ value: d, label: d }))} />
          </div>
          <div>
            <p className="mb-1.5 text-xs text-muted">主要运动每次</p>
            <Segmented label="每次时长" value={sessionMin} onChange={setSessionMin} options={['45', '60', '90', '120'].map((d) => ({ value: d, label: d === '120' ? '2h' : d === '90' ? '1.5h' : `${d}′` }))} />
          </div>
        </div>
        <Button variant="primary" block icon={<Sparkles size={16} />} onClick={generate} disabled={mainType === 'other' && !mainTitle}>
          {plan ? '重新生成' : '生成计划'}
        </Button>
      </div>

      {plan && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label="每周次数" value={String(burn.sessions)} />
            <Stat label="每周时长" value={fmtDuration(burn.minutes)} />
            <Stat label="预计消耗" value={weightKg ? `~${fmtNum(burn.weeklyGross)} kcal` : '需体重'} />
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            有氧量约等于 {fmtNum(moderateEq)} 分钟中等强度（世界卫生组织建议每周 150–300 分钟）{moderateEq >= 150 ? ' ✓' : ''}；力量训练 {strengthDays} 天（建议 ≥ 2 天）{strengthDays >= 2 ? ' ✓' : ''}。
            {burn.unknown > 0 && ` 有 ${burn.unknown} 项运动没有标准 MET 数值，未计入消耗。`}
          </p>

          <ul className="space-y-2">
            {plan.map((day, di) => (
              <li key={di} className="rounded-2xl border border-line bg-surface-2 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{WEEKDAY_NAMES[di]}</span>
                  <button type="button" onClick={() => setAdding(adding === di ? null : di)} aria-label={`给${WEEKDAY_NAMES[di]}添加运动`} className="grid size-8 place-items-center rounded-lg bg-surface-3 text-muted active:scale-95">
                    <Plus size={16} />
                  </button>
                </div>
                {day.length === 0 && adding !== di && <p className="mt-1 text-xs text-muted">休息</p>}
                {day.map((it) => (
                  <div key={it.id} className="mt-2 flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">
                      {it.title || WORKOUT_LABELS[it.type]}
                      <span className="text-muted">
                        {' '}
                        · {fmtDuration(it.durationMin)} · {INTENSITY_LABELS[it.intensity]}
                        {weightKg && estimateBurn(it.type, it.title, it.intensity, it.durationMin, weightKg) !== null ? ` · ~${estimateBurn(it.type, it.title, it.intensity, it.durationMin, weightKg)} kcal` : ''}
                      </span>
                    </span>
                    <button type="button" aria-label="删除" onClick={() => removeItem(di, it.id)} className="grid size-7 shrink-0 place-items-center rounded-lg text-muted active:bg-surface-3">
                      <X size={15} />
                    </button>
                  </div>
                ))}
                {adding === di && <AddItem onAdd={(it) => addItem(di, it)} />}
              </li>
            ))}
          </ul>

          <ul className="space-y-1.5 rounded-2xl bg-surface-2/60 p-3 text-xs leading-relaxed text-white/80">
            {TIPS[goal].map((t) => (
              <li key={t}>• {t}</li>
            ))}
          </ul>
          <p className="text-[11px] text-muted">消耗为估算值（2024 Adult Compendium MET × 体重 × 时长），实际会因个人和强度不同。</p>
        </>
      )}

      <div className="grid grid-cols-2 gap-2 pt-1">
        {settings.weeklyPlan ? (
          <Button variant="danger" onClick={clear} disabled={busy}>
            清除计划
          </Button>
        ) : (
          <Button onClick={onDone}>取消</Button>
        )}
        <Button variant="primary" onClick={save} disabled={!plan} loading={busy}>
          保存计划
        </Button>
      </div>
    </div>
  );
}

function AddItem({ onAdd }: { onAdd: (it: Omit<PlanItem, 'id'>) => void }) {
  const [type, setType] = useState<WorkoutType>('basketball');
  const [title, setTitle] = useState('');
  const [dur, setDur] = useState('60');
  const [intensity, setIntensity] = useState<Intensity>('moderate');
  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3">
      <div className="flex flex-wrap gap-1.5">
        {WORKOUT_TYPES.map((t) => (
          <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className={`h-7 rounded-full px-2.5 text-xs ${type === t ? 'bg-accent/15 text-accent' : 'bg-surface-3 text-muted'}`}>
            {t === 'strength' ? '健身' : WORKOUT_LABELS[t]}
          </button>
        ))}
      </div>
      {type === 'other' && <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="运动名称，例如 羽毛球" aria-label="运动名称" className="h-10 w-full rounded-xl bg-surface-3 px-3 outline-none" />}
      <Segmented label="时长" value={dur} onChange={setDur} options={['30', '45', '60', '90'].map((d) => ({ value: d, label: `${d} 分钟` }))} />
      <Segmented label="强度" value={intensity} onChange={setIntensity} options={(['light', 'moderate', 'vigorous'] as const).map((v) => ({ value: v, label: INTENSITY_LABELS[v] }))} />
      <Button size="sm" variant="primary" block disabled={type === 'other' && !title.trim()} onClick={() => onAdd({ type, title: title.trim(), durationMin: Number(dur), intensity })}>
        加入
      </Button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 px-2 py-2.5">
      <p className="truncate text-sm font-semibold tabular">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}
