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
import { checkNumber, hasErrors, LIMITS } from '../utils/validation';

export function SettingsPage() {
  const settings = useSettings();
  const weights = useWeights();
  return (
    <>
      <header className="flex items-center gap-3 pb-4 pt-3">
        <Link to="/" aria-label="Back to home" className="grid size-11 place-items-center rounded-2xl bg-surface-2 active:scale-95">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Profile & data</p>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">Settings</h1>
        </div>
      </header>
      {!settings || !weights ? (
        <Loading />
      ) : (
        <div className="space-y-4">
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
    const [cw, cwE] = checkNumber(f.currentWeight, { label: 'Current weight', ...LIMITS.weight });
    const [tw, twE] = checkNumber(f.targetWeight, { label: 'Target weight', ...LIMITS.weight });
    const [h, hE] = checkNumber(f.heightCm, { label: 'Height', ...LIMITS.height });
    const [age, aE] = checkNumber(f.age, { label: 'Age', integer: true, ...LIMITS.age });
    const [kcal, kE] = checkNumber(f.calorieTarget, { label: 'Calorie target', integer: true, ...LIMITS.calories });
    const [p, pE] = checkNumber(f.proteinTarget, { label: 'Protein target', ...LIMITS.macro });
    const [c, cE] = checkNumber(f.carbTarget, { label: 'Carb target', ...LIMITS.macro });
    const [fat, fE] = checkNumber(f.fatTarget, { label: 'Fat target', ...LIMITS.macro });
    const errs = { currentWeight: cwE, targetWeight: twE, heightCm: hE, age: aE, calorieTarget: kE, proteinTarget: pE, carbTarget: cE, fatTarget: fE };
    setErrors(errs);
    if (hasErrors(errs)) return;
    void run(async () => {
      try {
        const r1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);
        await saveSettings({ targetWeight: r1(tw), heightCm: r1(h), age, calorieTarget: kcal, proteinTarget: r1(p), carbTarget: r1(c), fatTarget: r1(fat) });
        let msg = 'Settings saved';
        if (cw !== null && (latestWeight === null || Math.abs(cw - latestWeight) >= 0.01)) {
          await addWeight({ weight: Math.round(cw * 100) / 100, date: todayISO(), time: nowTime(), note: 'Set in Settings' });
          msg = 'Settings saved · weight recorded';
        }
        toast(msg);
      } catch (err) {
        console.error(err);
        toast('Could not save settings', 'error');
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Card>
        <CardHeader title="Profile" icon={<User size={16} />} />
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Current weight" suffix="kg" value={f.currentWeight} onChange={set('currentWeight')} error={errors.currentWeight} placeholder="—" />
          <NumberField label="Target weight" suffix="kg" value={f.targetWeight} onChange={set('targetWeight')} error={errors.targetWeight} placeholder="—" />
          <NumberField label="Height" suffix="cm" value={f.heightCm} onChange={set('heightCm')} error={errors.heightCm} placeholder="—" />
          <NumberField label="Age" integer value={f.age} onChange={set('age')} error={errors.age} placeholder="—" />
        </div>
        <SelectField label="Weight unit" className="mt-3" value="kg" onChange={() => {}} options={[{ value: 'kg', label: 'Kilograms (kg)' }]} />
        <p className="mt-2 text-[11px] text-muted">Changing current weight adds a new weight record for now. All dates use Malaysia time (GMT+8).</p>
      </Card>
      <Card>
        <CardHeader title="Daily targets" />
        <NumberField label="Calories" suffix="kcal" integer value={f.calorieTarget} onChange={set('calorieTarget')} error={errors.calorieTarget} placeholder="e.g. 2000" />
        <div className="mt-3 grid grid-cols-3 gap-2">
          <NumberField label="Protein" suffix="g" value={f.proteinTarget} onChange={set('proteinTarget')} error={errors.proteinTarget} placeholder="—" />
          <NumberField label="Carbs" suffix="g" value={f.carbTarget} onChange={set('carbTarget')} error={errors.carbTarget} placeholder="—" />
          <NumberField label="Fat" suffix="g" value={f.fatTarget} onChange={set('fatTarget')} error={errors.fatTarget} placeholder="—" />
        </div>
        {macroKcal > 0 && <p className="mt-2 text-[11px] text-muted">Macro targets add up to about {fmtNum(macroKcal)} kcal (4/4/9 kcal per gram).</p>}
      </Card>
      <Button type="submit" variant="primary" size="lg" block loading={busy}>
        Save settings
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
        if (r !== 'cancelled') toast('Backup exported');
      } catch (e) {
        console.error(e);
        toast('Export failed', 'error');
      }
    });

  const onFile = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return toast('File is too large to be a FitTrack backup', 'error');
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) return toast(parsed.error, 'error');
    const c = parsed.counts;
    const ok = await confirm({
      title: 'Restore this backup?',
      message: `This replaces ALL data on this device with the backup:\n\n• ${c.weights} weight records\n• ${c.foods} food records\n• ${c.savedFoods} saved foods\n• ${c.workouts} workouts (${c.exercises} exercises)\n• Settings: ${c.settings ? 'included' : 'not included'}\n\nExport a backup first if you want to keep current data.`,
      confirmLabel: 'Replace data',
      destructive: true,
    });
    if (!ok) return;
    await run(async () => {
      try {
        await restoreBackup(parsed.backup);
        toast('Backup restored');
      } catch (e) {
        console.error(e);
        toast('Restore failed — no data was changed', 'error');
      }
    });
  };

  const wipe = async () => {
    const ok = await confirm({
      title: 'Delete all data?',
      message: 'Every weight, food, workout record, saved food and setting on this device will be permanently deleted. This cannot be undone.',
      confirmLabel: 'Delete everything',
      destructive: true,
      requireText: 'DELETE',
    });
    if (!ok) return;
    await run(async () => {
      await deleteAllData();
      toast('All data deleted');
    });
  };

  return (
    <Card>
      <CardHeader title="Your data" subtitle="Stored only on this device" icon={<Database size={16} />} />
      {counts && (
        <div className="mb-4 grid grid-cols-4 gap-2 text-center">
          {[
            ['Weights', counts.weights],
            ['Foods', counts.foods],
            ['Library', counts.savedFoods],
            ['Workouts', counts.workouts],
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
          Export JSON
        </Button>
        <Button icon={<Upload size={16} />} onClick={() => fileRef.current?.click()} disabled={busy}>
          Import JSON
        </Button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      <Button variant="danger" block className="mt-2" icon={<Trash2 size={16} />} onClick={wipe} disabled={busy}>
        Delete all data
      </Button>
      <p className="mt-3 text-[11px] leading-relaxed text-muted">Export a backup regularly. Deleting the app from your Home Screen or clearing Safari website data also deletes your records.</p>
    </Card>
  );
}

function InstallCard() {
  const [standalone] = useState(isStandalone);
  return (
    <Card>
      <CardHeader title="Install on iPhone" subtitle={standalone ? 'Running as installed app ✓' : 'Add FitTrack AI to your Home Screen'} icon={<Smartphone size={16} />} />
      <ol className="space-y-2.5 text-sm">
        <Step n={1}>Open this page's URL in <b>Safari</b> on your iPhone.</Step>
        <Step n={2}>
          Tap the <b>Share</b> button <Share size={14} className="inline -translate-y-px" />.
        </Step>
        <Step n={3}>
          Choose <b>Add to Home Screen</b> <SquarePlus size={14} className="inline -translate-y-px" />.
        </Step>
        <Step n={4}>Open <b>FitTrack AI</b> from your Home Screen. It works offline after the first load.</Step>
      </ol>
      <p className="mt-3 text-[11px] text-muted">Note: on iPhone the installed app keeps its own data, separate from the Safari tab. Start logging from the Home Screen app, or move data with Export / Import.</p>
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
      <CardHeader title="Privacy" icon={<ShieldCheck size={16} />} />
      <ul className="space-y-1.5 text-sm text-white/80">
        <li>• No account, login or server — everything stays in this browser's IndexedDB.</li>
        <li>• No analytics or tracking. Nothing is uploaded.</li>
        <li>• Each phone keeps its own independent data.</li>
      </ul>
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
        <Info size={12} /> Persistent storage: {persisted === null ? 'not reported by this browser' : persisted ? 'granted' : 'not granted (export backups regularly)'} · v{__APP_VERSION__}
      </p>
    </Card>
  );
}
