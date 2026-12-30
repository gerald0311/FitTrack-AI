import { Bookmark, BookmarkCheck, Camera, ImageIcon, RotateCcw, Settings, Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { useSavedFoods } from '../../hooks/useData';
import { useSubmit } from '../../hooks/useSubmit';
import { AiError, estimateFoodPhoto, getAiConfig, prepareImage, type AiEstimate, type AiItem } from '../../services/aiService';
import { saveCombo } from '../../services/comboService';
import { addFood, upsertSavedFoodByName } from '../../services/foodService';
import { FOOD_GROUPS, type FoodGroup, type Meal } from '../../types';
import { fmtNum } from '../../utils/format';
import { MEAL_LABELS } from '../../utils/labels';
import { portion } from '../../utils/portion';
import type { Added } from '../food/QuickAddSheet';

interface Props {
  date: string;
  meal: Meal;
  onBack: () => void;
  onDone: (added: Added[]) => void;
}

type Phase = { kind: 'pick' } | { kind: 'loading' } | { kind: 'result'; est: AiEstimate } | { kind: 'error'; error: AiError };

interface Row {
  key: number;
  on: boolean;
  save: boolean;
  name: string;
  group: FoodGroup;
  grams: string;
  item: AiItem;
}

const CONF = { high: '把握大', medium: '大概', low: '不太确定' } as const;

export function PhotoEstimate({ date, meal, onBack, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: 'pick' });
  const [image, setImage] = useState<{ base64: string; dataUrl: string } | null>(null);
  const [note, setNote] = useState('');
  const abort = useRef<AbortController | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const hasKey = !!getAiConfig().apiKey;

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setImage(await prepareImage(f));
      setPhase({ kind: 'pick' });
    } catch (e) {
      setPhase({ kind: 'error', error: e instanceof AiError ? e : new AiError('other', '无法读取这张照片。') });
    }
  };

  const run = async () => {
    if (!image) return;
    abort.current = new AbortController();
    setPhase({ kind: 'loading' });
    try {
      const est = await estimateFoodPhoto(image.base64, MEAL_LABELS[meal], note, abort.current.signal);
      setPhase({ kind: 'result', est });
    } catch (e) {
      const err = e instanceof AiError ? e : new AiError('other', String(e));
      if (err.kind === 'cancelled') setPhase({ kind: 'pick' });
      else setPhase({ kind: 'error', error: err });
    }
  };

  if (!hasKey) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-surface-2 p-4 text-sm leading-relaxed">
          <p className="font-semibold">先设置 Google Gemini API key</p>
          <p className="mt-1 text-muted">拍照估算会用你自己的 Google key（只存在这部手机里）。到「设置 → AI 拍照识别」贴上 key 就可以用了。</p>
        </div>
        <Link to="/settings" className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent-gradient font-semibold text-black">
          <Settings size={18} /> 去设置
        </Link>
        <Button block onClick={onBack}>
          返回
        </Button>
      </div>
    );
  }

  if (phase.kind === 'result') return <Result est={phase.est} image={image!.dataUrl} date={date} meal={meal} onRetry={() => setPhase({ kind: 'pick' })} onDone={onDone} />;

  return (
    <div className="space-y-4">
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      <input ref={library} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />

      {image ? (
        <img src={image.dataUrl} alt="要估算的食物" className="max-h-64 w-full rounded-2xl object-cover" />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => camera.current?.click()} className="flex flex-col items-center gap-2 rounded-2xl bg-accent-gradient py-6 font-semibold text-black active:scale-[0.98]">
            <Camera size={28} /> 拍照
          </button>
          <button type="button" onClick={() => library.current?.click()} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface-2 py-6 font-semibold active:scale-[0.98]">
            <ImageIcon size={28} /> 从相册选
          </button>
        </div>
      )}

      {phase.kind === 'error' && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-100">
          {phase.error.message}
          {phase.error.kind === 'key' && (
            <Link to="/settings" className="mt-1 block text-accent">
              去设置检查 key →
            </Link>
          )}
        </div>
      )}

      {phase.kind === 'loading' ? (
        <div className="flex flex-col items-center gap-3 py-4 text-sm text-muted">
          <span className="size-8 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-hidden />
          AI 正在看你的食物…（通常 3–10 秒）
          <Button size="sm" onClick={() => abort.current?.abort()}>
            取消
          </Button>
        </div>
      ) : (
        image && (
          <>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted">补充说明（选填，可以更准）</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如：饭半碗、鸡胸约 150g、少油" className="h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 outline-none focus:border-accent/60" />
            </label>
            <Button variant="primary" size="lg" block icon={<Sparkles size={18} />} onClick={() => void run()}>
              开始估算
            </Button>
            <Button block onClick={() => setImage(null)}>
              换一张
            </Button>
          </>
        )
      )}

      <p className="text-[11px] leading-relaxed text-muted">按「开始估算」时照片才会发给 Google（用你的 key），App 不会保存照片。结果是 AI 估算，可以修改。</p>
      {phase.kind !== 'loading' && (
        <Button block onClick={onBack}>
          返回
        </Button>
      )}
    </div>
  );
}

function Result({ est, image, date, meal, onRetry, onDone }: { est: AiEstimate; image: string; date: string; meal: Meal; onRetry: () => void; onDone: (a: Added[]) => void }) {
  const toast = useToast();
  const saved = useSavedFoods();
  const [busy, run] = useSubmit();
  const known = new Set((saved ?? []).map((f) => f.name.trim().toLowerCase()));
  const [rows, setRows] = useState<Row[]>(() => est.items.map((item, i) => ({ key: i, on: true, save: true, name: item.name, group: item.group, grams: String(item.grams), item })));
  const [asCombo, setAsCombo] = useState(false);
  const set = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const calc = rows.map((r) => {
    const g = Number(r.grams.replace(',', '.'));
    const ok = Number.isFinite(g) && g > 0 && g <= 3000;
    const exists = known.has(r.name.trim().toLowerCase());
    return { ...r, g, ok, exists, p: ok ? portion({ ...r.item.per100, serving: '100 g', unit: 'g' }, g) : null };
  });
  const chosen = calc.filter((r) => r.on);
  const invalid = chosen.some((r) => !r.ok || !r.name.trim());
  const total = chosen.reduce((a, r) => a + (r.p?.nutrition.calories ?? 0), 0);
  const protein = chosen.reduce((a, r) => a + (r.p?.nutrition.protein ?? 0), 0);

  if (!est.isFood) {
    return (
      <div className="space-y-4">
        <img src={image} alt="" className="max-h-48 w-full rounded-2xl object-cover opacity-60" />
        <p className="rounded-2xl bg-surface-2 p-4 text-sm">AI 觉得这张照片里没有食物。{est.notes}</p>
        <Button variant="primary" block icon={<RotateCcw size={16} />} onClick={onRetry}>
          换一张再试
        </Button>
      </div>
    );
  }

  const add = () =>
    void run(async () => {
      for (const r of chosen) {
        await addFood({ date, meal, name: r.name.trim(), serving: r.p!.serving, ...r.p!.nutrition });
        // Save to my food list per 100 g so it can be reused with any amount — no AI call needed next time.
        if (r.save && !r.exists) await upsertSavedFoodByName({ name: r.name.trim(), serving: '100 g', unit: 'g', group: r.group, source: 'ai', ...r.item.per100 });
      }
      if (asCombo && chosen.length > 0)
        await saveCombo(
          est.dishName || `${MEAL_LABELS[meal]}（拍照）`,
          meal,
          chosen.map((r) => ({ name: r.name.trim(), serving: '100 g', unit: 'g' as const, amount: r.g, ...r.item.per100 })),
        );
      const savedN = chosen.filter((r) => r.save && !r.exists).length;
      toast(`已加入 ${chosen.length} 项${savedN ? `，${savedN} 项存进食物单` : ''}`);
      onDone(chosen.map((r) => ({ name: r.name.trim(), kcal: r.p!.nutrition.calories })));
    });

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <img src={image} alt="" className="size-20 shrink-0 rounded-2xl object-cover" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{est.dishName || '这一餐'}</p>
          <p className="text-2xl font-bold tabular">
            {fmtNum(total)} <span className="text-sm font-medium text-muted">kcal</span>
            <span className="ml-2 text-sm font-medium text-muted">蛋白质 {fmtNum(protein, 1)} g</span>
          </p>
        </div>
      </div>
      {est.notes && <p className="rounded-2xl bg-surface-2 px-3.5 py-2.5 text-xs leading-relaxed text-white/80">{est.notes}</p>}

      <ul className="space-y-2">
        {calc.map((r) => (
          <li key={r.key} className={`rounded-2xl border border-line bg-surface-2 p-3 ${r.on ? '' : 'opacity-45'}`}>
            <div className="flex items-center gap-2">
              <input type="checkbox" checked={r.on} onChange={(e) => set(r.key, { on: e.target.checked })} aria-label={`加入 ${r.name}`} className="size-5 shrink-0 accent-lime-400" />
              <input value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} aria-label="名称" className="h-9 min-w-0 flex-1 rounded-lg bg-transparent font-medium outline-none focus:bg-surface-3 focus:px-2" />
              <label className="flex shrink-0 items-center gap-1 text-sm text-muted">
                <input inputMode="decimal" value={r.grams} onChange={(e) => set(r.key, { grams: e.target.value })} aria-label={`${r.name} 克数`} className={`h-9 w-16 rounded-xl border bg-surface-3 px-2 text-center text-white outline-none ${r.ok ? 'border-line' : 'border-rose-500/60'}`} />g
              </label>
            </div>
            <div className="mt-2 flex items-center gap-2 pl-7">
              <select value={r.group} onChange={(e) => set(r.key, { group: e.target.value as FoodGroup })} aria-label="分类" className="h-8 rounded-lg bg-surface-3 pl-2 pr-7 text-xs outline-none">
                {FOOD_GROUPS.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
              <span className="min-w-0 flex-1 truncate text-xs text-muted tabular">
                {r.p ? `${fmtNum(r.p.nutrition.calories)} kcal` : '—'} · {CONF[r.item.confidence]}
              </span>
              {r.exists ? (
                <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted">
                  <BookmarkCheck size={14} /> 已在食物单
                </span>
              ) : (
                <button type="button" onClick={() => set(r.key, { save: !r.save })} aria-pressed={r.save} aria-label={`存到我的食物单：${r.name}`} className={`flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] ${r.save ? 'text-accent' : 'text-muted'}`}>
                  {r.save ? <BookmarkCheck size={14} /> : <Bookmark size={14} />} 存食物单
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <label className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
        <input type="checkbox" checked={asCombo} onChange={(e) => setAsCombo(e.target.checked)} className="size-5 accent-lime-400" />
        同时存成套餐「{est.dishName || '这一餐'}」
      </label>
      <p className="text-[11px] leading-relaxed text-muted">
        存进食物单的会按「每 100 g」保存，分类好（主食 / 蛋白质 / 蔬菜…），以后直接选、填克数就行，不用再拍照，也就不花钱。
        {est.items.some((i) => i.adjusted) && ' 有些热量和营养素对不上，App 已按 4/4/9 自动修正。'}
        {est.usage.costUsd !== null && ` 这次约用了 ${fmtNum(est.usage.input + est.usage.output)} tokens（付费价约 US$${est.usage.costUsd.toFixed(4)}）。`}
      </p>

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button icon={<RotateCcw size={16} />} onClick={onRetry}>
          重拍
        </Button>
        <Button variant="primary" onClick={add} disabled={invalid || chosen.length === 0} loading={busy}>
          加入{MEAL_LABELS[meal]}（{chosen.length} 项）
        </Button>
      </div>
    </div>
  );
}
