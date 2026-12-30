import { Eye, EyeOff, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useConfirm, useToast } from '../../components/feedback/context';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { useSubmit } from '../../hooks/useSubmit';
import { AI_MODELS, AiError, clearAiKey, getAiConfig, saveAiConfig, testAiKey } from '../../services/aiService';

export function AiSettingsCard() {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, run] = useSubmit();
  const initial = getAiConfig();
  const [key, setKey] = useState(initial.apiKey);
  const [model, setModel] = useState(initial.model);
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [savedKey, setSavedKey] = useState(initial.apiKey);

  const save = () =>
    void run(async () => {
      const k = key.trim();
      if (!k) return;
      setStatus(null);
      try {
        await testAiKey({ apiKey: k, model });
        saveAiConfig({ apiKey: k, model });
        setSavedKey(k);
        setStatus({ ok: true, text: '连接成功，已保存。现在可以在「记饮食」里用拍照估算了。' });
        toast('API key 已保存');
      } catch (e) {
        setStatus({ ok: false, text: e instanceof AiError ? e.message : String(e) });
      }
    });

  const remove = async () => {
    if (!(await confirm({ title: '删除 API key？', message: '删除后就不能用拍照估算，直到重新填入。', confirmLabel: '删除', destructive: true }))) return;
    clearAiKey();
    setKey('');
    setSavedKey('');
    setStatus(null);
    toast('已删除');
  };

  return (
    <Card>
      <CardHeader title="AI 拍照识别" subtitle={savedKey ? '已设置 ✓' : '还没设置'} icon={<Sparkles size={16} className="text-accent" />} />
      <ol className="mb-3 space-y-1 text-xs leading-relaxed text-white/80">
        <li>1. 用电脑或手机打开 aistudio.google.com，登录 Google 账号</li>
        <li>2. 点「Get API key」→「Create API key」，复制那串 key</li>
        <li>3. 贴到下面，按「测试并保存」</li>
      </ol>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="贴上 Gemini API key"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Gemini API key"
          className="h-12 w-full rounded-2xl border border-line bg-surface-2 pl-4 pr-12 outline-none focus:border-accent/60"
        />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? '隐藏 key' : '显示 key'} className="absolute inset-y-0 right-2 grid w-9 place-items-center text-muted">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      <p className="mb-1.5 mt-3 text-xs font-medium text-muted">用哪个 AI 模型</p>
      <div className="space-y-2">
        {AI_MODELS.map((m) => (
          <button key={m.id} type="button" aria-pressed={model === m.id} onClick={() => setModel(m.id)} className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left ${model === m.id ? 'border-accent/50 bg-accent/10' : 'border-line bg-surface-2'}`}>
            <span className="min-w-0">
              <span className={`block text-sm font-medium ${model === m.id ? 'text-accent' : ''}`}>{m.label}</span>
              <span className="block text-[11px] text-muted">{m.hint}</span>
            </span>
            <span className="shrink-0 text-[11px] text-muted">{m.perPhoto}</span>
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-muted">换了模型要按「测试并保存」才会生效。</p>
      {status && <p className={`mt-3 rounded-xl px-3 py-2 text-xs ${status.ok ? 'bg-accent/10 text-accent' : 'bg-rose-500/10 text-rose-200'}`}>{status.text}</p>}
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <Button variant="primary" onClick={save} loading={busy} disabled={!key.trim()}>
          测试并保存
        </Button>
        {savedKey && (
          <Button variant="danger" onClick={() => void remove()}>
            删除
          </Button>
        )}
      </div>
      <ul className="mt-3 space-y-1 text-[11px] leading-relaxed text-muted">
        <li>• Key 只存在这部手机里，不会放进备份文件，也不会上传到别的地方。</li>
        <li>• 只有按「开始估算」时，照片才会发送给 Google，费用按上面选的模型计算。</li>
        <li>• 想准一点：拍照时在「补充说明」写上大概克数（例如 鸡胸 150g），比换贵的模型更有用。</li>
        <li>• 建议在 Google 里把这个 key 设成「只能用 Gemini API」，并设一个每月预算上限。</li>
        <li>• 用免费额度时，Google 可能会用你的照片改进他们的产品；付费额度不会。</li>
      </ul>
    </Card>
  );
}
