import { createContext, useContext } from 'react';

export type ToastKind = 'success' | 'error' | 'info';
export type ToastFn = (message: string, kind?: ToastKind) => void;

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** When set, the user must type this exact text to enable the confirm button. */
  requireText?: string;
}
export type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

export const ToastContext = createContext<ToastFn>(() => {});
export const ConfirmContext = createContext<ConfirmFn>(async () => false);

export const useToast = () => useContext(ToastContext);
export const useConfirm = () => useContext(ConfirmContext);
