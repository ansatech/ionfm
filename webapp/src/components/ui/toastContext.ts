import { createContext, useContext } from 'react';

export type ToastFn = (message: string, options?: { warn?: boolean }) => void;

export const ToastContext = createContext<ToastFn | null>(null);

/** Show a short confirmation (or a warning) at the bottom of the screen. */
export function useToast(): ToastFn {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
