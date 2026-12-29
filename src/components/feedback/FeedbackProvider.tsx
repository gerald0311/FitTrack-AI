import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../ui/Button';
import { ConfirmContext, ToastContext, type ConfirmOptions, type ToastKind } from './context';

interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

const toastIcon = {
  success: <CheckCircle2 size={18} className="text-accent" />,
  error: <XCircle size={18} className="text-rose-400" />,
  info: <Info size={18} className="text-sky-300" />,
};

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
  const [typed, setTyped] = useState('');
  const nextId = useRef(1);

  const toast = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, message, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);

  const ask = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setTyped('');
        setConfirm({ ...opts, resolve });
      }),
    [],
  );

  const close = (ok: boolean) => {
    confirm?.resolve(ok);
    setConfirm(null);
  };

  const canConfirm = !confirm?.requireText || typed.trim() === confirm.requireText;

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={ask}>
        {children}
        {createPortal(
          <div className="pointer-events-none fixed inset-x-0 z-[70] flex flex-col items-center gap-2 px-4" style={{ top: 'calc(var(--safe-top) + 12px)' }} aria-live="polite">
            {toasts.map((t) => (
              <div key={t.id} className="animate-pop-in flex max-w-sm items-center gap-2 rounded-2xl border border-line bg-surface-2/95 px-4 py-3 text-sm shadow-xl backdrop-blur">
                {toastIcon[t.kind]}
                <span>{t.message}</span>
              </div>
            ))}
          </div>,
          document.body,
        )}
        {confirm &&
          createPortal(
            <div className="fixed inset-0 z-[60] grid place-items-center px-6" role="alertdialog" aria-modal="true" aria-label={confirm.title}>
              <div className="animate-fade-in absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => close(false)} />
              <div className="animate-pop-in relative w-full max-w-sm rounded-[28px] border border-line bg-surface p-5">
                {confirm.destructive && (
                  <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-rose-500/15 text-rose-300">
                    <AlertTriangle size={20} />
                  </div>
                )}
                <h2 className="text-lg font-semibold">{confirm.title}</h2>
                {confirm.message && <p className="mt-1.5 whitespace-pre-line text-sm text-muted">{confirm.message}</p>}
                {confirm.requireText && (
                  <input
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder={`Type ${confirm.requireText} to confirm`}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    className="mt-4 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 outline-none focus:border-rose-400/60"
                  />
                )}
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <Button onClick={() => close(false)}>{confirm.cancelLabel ?? 'Cancel'}</Button>
                  <Button variant={confirm.destructive ? 'danger' : 'primary'} disabled={!canConfirm} onClick={() => close(true)}>
                    {confirm.confirmLabel ?? 'Confirm'}
                  </Button>
                </div>
              </div>
            </div>,
            document.body,
          )}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}
