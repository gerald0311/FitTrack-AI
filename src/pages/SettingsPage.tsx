import { ArrowLeft, Database, Download, Info, Share, ShieldCheck, Smartphone, SquarePlus, Trash2, Upload, User } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useConfirm, useToast } from '../components/feedback/context';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { NumberField, SelectField } from '../components/ui/Field';
import { Loading } from '../components/ui/Loading';
import { useRecordCounts, useSettings, useWeights } from '../hooks/useData';
import { useSubmit } from '../hooks/useSubmit';
import { deleteAllData, exportBackupFile, parseBackup, restoreBackup } from '../services/backupService';
import { saveSettings } from '../services/settingsService';
import { isStandalone, requestPersistentStorage } from '../services/storageService';
import { addWeight } from '../services/weightService';
import type { UserSettings } from '../types';
import { nowTime, todayISO } from '../utils/date';
import { fmtNum } from '../utils/format';
import { weightSummary } from '../utils/stats';
import { GoalSheet } from '../features/goal/GoalSheet';
import { AiSettingsCard } from '../features/ai/AiSettingsCard';
import { GOAL_LABELS, ACTIVITY_FACTORS } from '../utils/energy';
import { Target } from 'lucide-react';
import { checkNumber, hasErrors, LIMITS } from '../utils/validation';

export function SettingsPage() {
  const settings = useSettings();
  const weights = useWeights();
  return (
    <>
      <header className="flex items-center gap-3 pb-4 pt-3">
        <Link to="/" aria-label="返回首页" className="grid size-11 place-items-center rounded-2xl bg-surface-2 active:scale-95">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">个人资料与数据</p>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">设置</h1>
        </div>
      </header>
      {!settings || !weights ? (
        <Loading />
      ) : (
        <div className="space-y-4">
          <GoalCard settings={settings} />
          <AiSettingsCard />
          <ProfileForm key={settings.updatedAt} settings={settings} latestWeight={weightSummary(weights).latest?.weight ?? null} />
          <DataCard />
          <InstallCard />
          <AboutCard />
        </div>
      )}
    </>
  );
}

const str = (n: number | null) => (n === null ? '' : String(n));

function ProfileForm({ settings, latestWeight }: { settings: UserSettings; latestWeight: number | null }) {
  const toast = useToast();
  const [busy, run] = useSubmit();
  const [f, setF] = useState({
    currentWeight: str(latestWeight),
    targetWeight: str(settings.targetWeight),
    heightCm: str(settings.heightCm),
    age: str(settings.age),
    calorieTarget: str(settings.calorieTarget),
    proteinTarget: str(settings.proteinTarget),
    carbTarget: str(settings.carbTarget),
    fatTarget: str(settings.fatTarget),
    waterTargetMl: str(settings.waterTargetMl),
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  // Keep the current-weight field in sync when a new weight is recorded elsewhere.
  useEffect(() => {
    setF((s) => ({ ...s, currentWeight: str(latestWeight) }));
  }, [latestWeight]);

  const macroKcal = (() => {
    const p = Number(f.proteinTarget) || 0;
    const c = Number(f.carbTarget) || 0;
    const fat = Number(f.fatTarget) || 0;
    return p * 4 + c * 4 + fat * 9;
  })();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const [cw, cwE] = checkNumber(f.currentWeight, { label: '当前体重', ...LIMITS.weight });
    const [tw, twE] = checkNumber(f.targetWeight, { label: '目标体重', ...LIMITS.weight });
    const [h, hE] = checkNumber(f.heightCm, { label: '身高', ...LIMITS.height });
    const [age, aE] = checkNumber(f.age, { label: '年龄', integer: true, ...LIMITS.age });
    const [kcal, kE] = checkNumber(f.calorieTarget, { label: '热量目标', integer: true, ...LIMITS.calories });
    const [p, pE] = checkNumber(f.proteinTarget, { label: '蛋白质目标', ...LIMITS.macro });
    const [c, cE] = checkNumber(f.carbTarget, { label: '碳水目标', ...LIMITS.macro });
    const [fat, fE] = checkNumber(f.fatTarget, { label: '脂肪目标', ...LIMITS.macro });
    const [water, wE] = checkNumber(f.waterTargetMl, { label: '喝水目标', integer: true, min: 0, max: 10000 });
    const errs = { currentWeight: cwE, targetWeight: twE, heightCm: hE, age: aE, calorieTarget: kE, proteinTarget: pE, carbTarget: cE, fatTarget: fE, waterTargetMl: wE };
    setErrors(errs);
    if (hasErrors(errs)) return;
    void run(async () => {
      try {
        const r1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);
        await saveSettings({ targetWeight: r1(tw), heightCm: r1(h), age, calorieTarget: kcal, proteinTarget: r1(p), carbTarget: r1(c), fatTarget: r1(fat), waterTargetMl: water });
        let msg = '设置已保存';
        if (cw !== null && (latestWeight === null || Math.abs(cw - latestWeight) >= 0.01)) {
          await addWeight({ weight: Math.round(cw * 100) / 100, date: todayISO(), time: nowTime(), note: '在设置中更新' });
          msg = '设置已保存 · 已记录体重';
        }
        toast(msg);
      } catch (err) {
        console.error(err);
        toast('保存设置失败', 'error');
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Card>
        <CardHeader title="个人资料" icon={<User size={16} />} />
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="当前体重" suffix="kg" value={f.currentWeight} onChange={set('currentWeight')} error={errors.currentWeight} placeholder="—" />
          <NumberField label="目标体重" suffix="kg" value={f.targetWeight} onChange={set('targetWeight')} error={errors.targetWeight} placeholder="—" />
          <NumberField label="身高" suffix="cm" value={f.heightCm} onChange={set('heightCm')} error={errors.heightCm} placeholder="—" />
          <NumberField label="年龄" integer value={f.age} onChange={set('age')} error={errors.age} placeholder="—" />
        </div>
        <SelectField label="体重单位" className="mt-3" value="kg" onChange={() => {}} options={[{ value: 'kg', label: '公斤 (kg)' }]} />
        <p className="mt-2 text-[11px] text-muted">修改当前体重会以当前时间新增一条体重记录。所有日期均使用马来西亚时间 (GMT+8)。</p>
      </Card>
      <Card>
        <CardHeader title="每日目标" />
        <NumberField label="热量" suffix="kcal" integer value={f.calorieTarget} onChange={set('calorieTarget')} error={errors.calorieTarget} placeholder="例如 2000" />
        <div className="mt-3 grid grid-cols-3 gap-2">
          <NumberField label="蛋白质" suffix="g" value={f.proteinTarget} onChange={set('proteinTarget')} error={errors.proteinTarget} placeholder="—" />
          <NumberField label="碳水" suffix="g" value={f.carbTarget} onChange={set('carbTarget')} error={errors.carbTarget} placeholder="—" />
          <NumberField label="脂肪" suffix="g" value={f.fatTarget} onChange={set('fatTarget')} error={errors.fatTarget} placeholder="—" />
        </div>
        <NumberField label="喝水" className="mt-3" suffix="ml" integer value={f.waterTargetMl} onChange={set('waterTargetMl')} error={errors.waterTargetMl} placeholder="例如 2500" />
        {macroKcal > 0 && <p className="mt-2 text-[11px] text-muted">三大营养素目标约合 {fmtNum(macroKcal)} kcal（每克 4/4/9 kcal）。</p>}
      </Card>
      <Button type="submit" variant="primary" size="lg" block loading={busy}>
        保存设置
      </Button>
    </form>
  );
}

function DataCard() {
  const toast = useToast();
  const confirm = useConfirm();
  const counts = useRecordCounts();
  const [busy, run] = useSubmit();
  const fileRef = useRef<HTMLInputElement>(null);

  const doExport = () =>
    run(async () => {
      try {
        const r = await exportBackupFile();
        if (r !== 'cancelled') toast('备份已导出');
      } catch (e) {
        console.error(e);
        toast('导出失败', 'error');
      }
    });

  const onFile = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return toast('文件太大，不是 FitTrack 备份', 'error');
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) return toast(parsed.error, 'error');
    const c = parsed.counts;
    const ok = await confirm({
      title: '恢复这个备份？',
      message: `这会用备份替换本机上的全部数据：\n\n• 体重记录 ${c.weights} 条\n• 饮食记录 ${c.foods} 条\n• 常用食物 ${c.savedFoods} 项\n• 运动记录 ${c.workouts} 条（动作 ${c.exercises} 个）\n• 设置：${c.settings ? '包含' : '不包含'}\n\n如需保留现有数据，请先导出备份。`,
      confirmLabel: '替换数据',
      destructive: true,
    });
    if (!ok) return;
    await run(async () => {
      try {
        await restoreBackup(parsed.backup);
        toast('备份已恢复');
      } catch (e) {
        console.error(e);
        toast('恢复失败，数据没有任何改动', 'error');
      }
    });
  };

  const wipe = async () => {
    const ok = await confirm({
      title: '删除全部数据？',
      message: '本机上所有体重、饮食、运动记录、常用食物和设置都会被永久删除，无法恢复。',
      confirmLabel: '全部删除',
      destructive: true,
      requireText: 'DELETE',
    });
    if (!ok) return;
    await run(async () => {
      await deleteAllData();
      toast('已删除全部数据');
    });
  };

  return (
    <Card>
      <CardHeader title="我的数据" subtitle="只保存在这台设备上" icon={<Database size={16} />} />
      {counts && (
        <div className="mb-4 grid grid-cols-4 gap-2 text-center">
          {[
            ['体重', counts.weights],
            ['饮食', counts.foods],
            ['常用食物', counts.savedFoods],
            ['运动', counts.workouts],
          ].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-surface-2 py-2">
              <p className="font-semibold tabular">{v}</p>
              <p className="text-[10px] text-muted">{l}</p>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button icon={<Download size={16} />} onClick={doExport} disabled={busy}>
          导出 JSON
        </Button>
        <Button icon={<Upload size={16} />} onClick={() => fileRef.current?.click()} disabled={busy}>
          导入 JSON
        </Button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      <Button variant="danger" block className="mt-2" icon={<Trash2 size={16} />} onClick={wipe} disabled={busy}>
        删除全部数据
      </Button>
      <p className="mt-3 text-[11px] leading-relaxed text-muted">请定期导出备份。从主屏幕删除 App 或清除 Safari 网站数据，也会删除你的记录。</p>
    </Card>
  );
}

function InstallCard() {
  const [standalone] = useState(isStandalone);
  return (
    <Card>
      <CardHeader title="安装到 iPhone" subtitle={standalone ? '已作为 App 运行 ✓' : '把 FitTrack AI 添加到主屏幕'} icon={<Smartphone size={16} />} />
      <ol className="space-y-2.5 text-sm">
        <Step n={1}>在 iPhone 上用 <b>Safari</b> 打开本页网址。</Step>
        <Step n={2}>
          点 <b>分享</b> 按钮 <Share size={14} className="inline -translate-y-px" />。
        </Step>
        <Step n={3}>
          选择 <b>添加到主屏幕</b> <SquarePlus size={14} className="inline -translate-y-px" />。
        </Step>
        <Step n={4}>从主屏幕打开 <b>FitTrack AI</b>。首次加载后即可离线使用。</Step>
      </ol>
      <p className="mt-3 text-[11px] text-muted">注意：在 iPhone 上，主屏幕 App 的数据与 Safari 分开保存。请在主屏幕 App 里记录，或用导出 / 导入搬移数据。</p>
    </Card>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/15 text-xs font-semibold text-accent">{n}</span>
      <span className="text-white/85">{children}</span>
    </li>
  );
}

function AboutCard() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    void requestPersistentStorage().then(setPersisted);
  }, []);
  return (
    <Card>
      <CardHeader title="隐私" icon={<ShieldCheck size={16} />} />
      <ul className="space-y-1.5 text-sm text-white/80">
        <li>• 无需账号、登录或服务器，所有数据都保存在本机。</li>
        <li>• 没有统计或追踪，不会上传任何数据。</li>
        <li>• 每部手机的数据各自独立。</li>
      </ul>
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
        <Info size={12} /> 持久存储：{persisted === null ? '此浏览器未提供' : persisted ? '已开启' : '未开启（请定期导出备份）'} · v{__APP_VERSION__}
      </p>
    </Card>
  );
}

function GoalCard({ settings }: { settings: UserSettings }) {
  const [open, setOpen] = useState(false);
  return (
    <Card glow>
      <CardHeader title="目标" icon={<Target size={16} />} />
      {settings.goal ? (
        <p className="text-sm text-white/85">
          {GOAL_LABELS[settings.goal]}
          {settings.targetWeight ? ` 到 ${settings.targetWeight} kg` : ''}
          {settings.weeklyPaceKg ? ` · 每周 ${settings.weeklyPaceKg} kg` : ''}
          {settings.activityLevel ? ` · 日常活动${ACTIVITY_FACTORS[settings.activityLevel].label}` : ''}
        </p>
      ) : (
        <p className="text-sm text-muted">还没有设定目标。设定后会根据你的身体数据算出每日建议热量、蛋白质和喝水量。</p>
      )}
      <Button variant="primary" className="mt-3" onClick={() => setOpen(true)}>
        {settings.goal ? '调整目标' : '设定目标'}
      </Button>
      <GoalSheet open={open} onClose={() => setOpen(false)} />
    </Card>
  );
}
