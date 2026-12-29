import { Droplets, Undo2 } from 'lucide-react';
import { useToast } from '../../components/feedback/context';
import { Card, CardHeader } from '../../components/ui/Card';
import { ProgressBar } from '../../components/ui/Progress';
import { useSettings, useWaterOn } from '../../hooks/useData';
import { useSubmit } from '../../hooks/useSubmit';
import { addWater, undoLastWater } from '../../services/waterService';
import { fmtNum } from '../../utils/format';

const AMOUNTS = [
  { ml: 250, label: '+1 杯', sub: '250 ml' },
  { ml: 500, label: '+1 瓶', sub: '500 ml' },
  { ml: 100, label: '+100', sub: 'ml' },
];

export function WaterCard({ date }: { date: string }) {
  const toast = useToast();
  const settings = useSettings();
  const entries = useWaterOn(date);
  const [busy, run] = useSubmit();
  const total = (entries ?? []).reduce((a, e) => a + e.ml, 0);
  const target = settings?.waterTargetMl ?? null;
  const cups = target ? Math.max(1, Math.round(target / 250)) : 8;
  const filled = Math.min(cups, Math.floor(total / 250));

  const add = (ml: number) => run(() => addWater(date, ml));
  const undo = () =>
    run(async () => {
      if (await undoLastWater(date)) toast('已撤销上一次', 'info');
    });

  return (
    <Card>
      <CardHeader
        title="喝水"
        subtitle={target ? `目标 ${fmtNum(target)} ml` : '在「设定目标」或设置里填写每日目标'}
        icon={<Droplets size={16} className="text-sky-300" />}
        action={
          <button type="button" onClick={undo} disabled={busy || !entries?.length} aria-label="撤销上一次喝水记录" className="flex items-center gap-1 text-sm text-muted active:opacity-70 disabled:opacity-30">
            <Undo2 size={15} /> 撤销
          </button>
        }
      />
      <div className="flex items-end justify-between">
        <p className="text-2xl font-bold tabular">
          {fmtNum(total)} <span className="text-sm font-medium text-muted">ml</span>
        </p>
        {target ? <p className="text-xs text-muted tabular">{total >= target ? '已达标 🎉' : `还差 ${fmtNum(target - total)} ml`}</p> : null}
      </div>
      {target ? <ProgressBar className="mt-2" value={total} target={target * 1.5 > total ? target : total} color="#38bdf8" /> : null}
      <div className="mt-2 flex flex-wrap gap-1" aria-hidden>
        {Array.from({ length: cups }, (_, i) => (
          <span key={i} className={`h-5 w-3.5 rounded-b-md rounded-t-sm border ${i < filled ? 'border-sky-400/60 bg-sky-400/70' : 'border-line bg-white/[0.03]'}`} />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {AMOUNTS.map((a) => (
          <button key={a.ml} type="button" disabled={busy} onClick={() => void add(a.ml)} className="rounded-2xl bg-sky-400/10 py-2 text-center text-sky-200 active:scale-95 disabled:opacity-50">
            <span className="block text-sm font-semibold">{a.label}</span>
            <span className="block text-[10px] text-sky-200/60">{a.sub}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}
