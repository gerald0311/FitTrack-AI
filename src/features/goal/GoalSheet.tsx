import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { NumberField } from '../../components/ui/Field';
import { Segmented } from '../../components/ui/Segmented';
import { Sheet } from '../../components/ui/Sheet';
import { useSettings, useWeights } from '../../hooks/useData';
import { useSubmit } from '../../hooks/useSubmit';
import { useToday } from '../../hooks/useToday';
import { saveSettings } from '../../services/settingsService';
import type { ActivityLevel, Goal, Sex, UserSettings } from '../../types';
import { formatDateSmart } from '../../utils/date';
import { ACTIVITY_FACTORS, planBurn, plannedTargetDate, suggestTargets } from '../../utils/energy';
import { fmtNum } from '../../utils/format';
import { checkNumber, LIMITS } from '../../utils/validation';

export function GoalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useSettings();
  const weights = useWeights();
  return (
    <Sheet open={open} onClose={onClose} title="设定目标">
      {open && settings && weights && <GoalBody settings={settings} currentWeight={weights.at(-1)?.weight ?? null} onDone={onClose} />}
    </Sheet>
  );
}

const PACES: Record<Goal, string[]> = { lose: ['0.25', '0.5', '0.75', '1'], maintain: [], gain: ['0.25', '0.5'] };
const str = (n: number | null) => (n === null ? '' : String(n));

function GoalBody({ settings, currentWeight, onDone }: { settings: UserSettings; currentWeight: number | null; onDone: () => void }) {
  const toast = useToast();
  const today = useToday();
  const [busy, run] = useSubmit();
  const [sex, setSex] = useState<Sex | ''>(settings.sex ?? '');
  const [age, setAge] = useState(str(settings.age));
  const [height, setHeight] = useState(str(settings.heightCm));
  const [goal, setGoal] = useState<Goal>(settings.goal ?? 'lose');
  const [target, setTarget] = useState(str(settings.targetWeight));
  const [pace, setPace] = useState(settings.weeklyPaceKg ? String(settings.weeklyPaceKg) : '0.5');
  const [activity, setActivity] = useState<ActivityLevel>(settings.activityLevel ?? 'sedentary');

  const [ageN, ageE] = checkNumber(age, { label: '年龄', required: true, integer: true, ...LIMITS.age });
  const [hN, hE] = checkNumber(height, { label: '身高', required: true, ...LIMITS.height });
  const [tN, tE] = checkNumber(target, { label: '目标体重', required: goal !== 'maintain', ...LIMITS.weight });
  const paceN = goal === 'maintain' ? 0 : Number(PACES[goal].includes(pace) ? pace : PACES[goal][1] ?? PACES[goal][0]);
  const directionError =
    tN !== null && currentWeight !== null && ((goal === 'lose' && tN >= currentWeight) || (goal === 'gain' && tN <= currentWeight))
      ? goal === 'lose'
        ? '减重的目标体重要低于当前体重'
        : '增肌的目标体重要高于当前体重'
      : undefined;

  const burn = planBurn(settings.weeklyPlan, currentWeight);
  const ready = sex && ageN !== null && hN !== null && currentWeight !== null;
  const s = ready ? suggestTargets({ sex, age: ageN, heightCm: hN, weightKg: currentWeight, targetWeightKg: tN, goal, activity, weeklyPaceKg: paceN, exerciseDailyNet: burn.dailyNet }) : null;
  // When intake is held at the safety floor, the real pace is slower than the one picked.
  const effectivePace = s && s.floored ? Math.max(0, ((s.maintenance - s.calories) * 7) / 7700) : paceN;
  const eta = currentWeight !== null && goal !== 'maintain' ? plannedTargetDate(currentWeight, tN, effectivePace, today) : null;
  const valid = !!s && !ageE && !hE && !tE && !directionError;

  const save = (apply: boolean) =>
    void run(async () => {
      if (!valid || !s) return;
      await saveSettings({
        sex: sex || null,
        age: ageN,
        heightCm: hN,
        goal,
        targetWeight: tN,
        weeklyPaceKg: goal === 'maintain' ? null : paceN,
        activityLevel: activity,
        ...(apply ? { calorieTarget: s.calories, proteinTarget: s.protein, carbTarget: s.carbs, fatTarget: s.fat, waterTargetMl: s.waterMl } : {}),
      });
      toast(apply ? '目标已保存，每日目标已更新' : '目标已保存');
      onDone();
    });

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">性别（用于计算基础代谢）</p>
        <Segmented label="性别" value={sex || 'none'} onChange={(v) => setSex(v === 'none' ? '' : v)} options={[{ value: 'male', label: '男' }, { value: 'female', label: '女' }, ...(sex ? [] : [{ value: 'none' as const, label: '未选' }])]} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <NumberField label="年龄" integer value={age} onChange={(e) => setAge(e.target.value)} error={age ? ageE : undefined} placeholder="—" />
        <NumberField label="身高" suffix="cm" value={height} onChange={(e) => setHeight(e.target.value)} error={height ? hE : undefined} placeholder="—" />
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">当前体重</p>
          <p className="flex h-12 items-center rounded-2xl bg-surface-2 px-3 font-semibold tabular">{currentWeight !== null ? `${fmtNum(currentWeight, 1)} kg` : '未记录'}</p>
        </div>
      </div>
      {currentWeight === null && <p className="text-xs text-rose-300">请先记录一次体重。</p>}

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">目标</p>
        <Segmented label="目标" value={goal} onChange={setGoal} options={[{ value: 'lose', label: '减重' }, { value: 'maintain', label: '维持' }, { value: 'gain', label: '增肌' }]} />
      </div>
      {goal !== 'maintain' && (
        <>
          <NumberField label="目标体重" suffix="kg" value={target} onChange={(e) => setTarget(e.target.value)} error={(target ? tE : undefined) ?? directionError} placeholder="例如 72" />
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted">每周{goal === 'lose' ? '减' : '增'}多少</p>
            <Segmented label="每周速度" value={PACES[goal].includes(pace) ? pace : PACES[goal][1] ?? PACES[goal][0]} onChange={setPace} options={PACES[goal].map((p) => ({ value: p, label: `${p} kg` }))} />
            <p className="mt-1 text-[11px] text-muted">{goal === 'lose' ? '建议每周 0.25–0.75 kg，比较容易坚持，也比较不会掉肌肉。' : '增肌建议慢一点，每周 0.25 kg 左右。'}</p>
          </div>
        </>
      )}

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">日常活动量（不含运动，运动按运动计划另外计算）</p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(ACTIVITY_FACTORS) as ActivityLevel[]).map((k) => (
            <button key={k} type="button" aria-pressed={activity === k} onClick={() => setActivity(k)} className={`rounded-2xl border px-3 py-2.5 text-left transition ${activity === k ? 'border-accent/50 bg-accent/10' : 'border-line bg-surface-2'}`}>
              <span className={`block text-sm font-medium ${activity === k ? 'text-accent' : ''}`}>{ACTIVITY_FACTORS[k].label}</span>
              <span className="block text-[11px] text-muted">{ACTIVITY_FACTORS[k].hint}</span>
            </button>
          ))}
        </div>
      </div>

      {s ? (
        <div className="rounded-3xl border border-accent/20 bg-accent/[0.06] p-4">
          <p className="text-xs text-muted">建议每日摄入</p>
          <p className="text-3xl font-bold tabular">
            {fmtNum(s.calories)} <span className="text-base font-medium text-muted">kcal</span>
          </p>
          <div className="mt-2 grid grid-cols-4 gap-1.5 text-center text-xs">
            {[
              ['蛋白质', `${s.protein} g`],
              ['碳水', `${s.carbs} g`],
              ['脂肪', `${s.fat} g`],
              ['喝水', `${fmtNum(s.waterMl)} ml`],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-white/[0.05] py-2">
                <p className="font-semibold tabular">{v}</p>
                <p className="text-[10px] text-muted">{l}</p>
              </div>
            ))}
          </div>
          <ul className="mt-3 space-y-1 text-xs text-muted tabular">
            <li>基础代谢 {fmtNum(s.bmr)} kcal × {ACTIVITY_FACTORS[activity].factor}（{ACTIVITY_FACTORS[activity].label}）= {fmtNum(s.baseline)} kcal</li>
            <li>
              {settings.weeklyPlan ? `运动计划平均每天 +${fmtNum(burn.dailyNet)} kcal` : '还没有运动计划（在「运动」页生成后会自动算进来）'}
            </li>
            <li>维持体重约需 {fmtNum(s.maintenance)} kcal</li>
            {goal !== 'maintain' && (
              <li>
                {s.floored ? `每天少吃 ${fmtNum(s.maintenance - s.calories)} kcal ≈ 每周 ${fmtNum(effectivePace, 2)} kg` : `${goal === 'lose' ? '每天少吃' : '每天多吃'} ${fmtNum(Math.abs(s.adjustment))} kcal ≈ 每周 ${paceN} kg`}
              </li>
            )}
            {eta && <li className="text-white/90">按这个速度，预计 {formatDateSmart(eta, today)} 达到 {fmtNum(tN, 1)} kg</li>}
          </ul>
          {s.floored && (
            <p className="mt-2 flex gap-1.5 text-xs text-amber-300">
              <AlertTriangle size={14} className="mt-px shrink-0" />
              这个速度需要吃得太少（低于基础代谢），已调到最低建议 {fmtNum(s.floor)} kcal，所以实际速度会慢一点。可以选慢一点的速度，或加上运动计划多消耗一些。
            </p>
          )}
        </div>
      ) : (
        <p className="rounded-2xl bg-surface-2 p-3 text-sm text-muted">填好性别、年龄、身高，并记录体重后，就会显示建议。</p>
      )}

      <p className="text-[11px] leading-relaxed text-muted">
        计算方式：Mifflin–St Jeor 基础代谢公式；1 kg 脂肪约 7700 kcal；蛋白质减重时每公斤（目标体重）2 g；脂肪占 25%。这些是一般估算，不是医疗建议，有健康问题请先咨询医生。
      </p>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button onClick={() => save(false)} disabled={!valid || busy}>
          只保存目标
        </Button>
        <Button variant="primary" onClick={() => save(true)} disabled={!valid} loading={busy}>
          保存并套用建议
        </Button>
      </div>
    </div>
  );
}
