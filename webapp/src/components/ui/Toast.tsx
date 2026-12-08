import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { ToastContext, type ToastFn } from './toastContext';

type ToastState = { message: string; warn: boolean; visible: boolean };

/** Single bottom-centre toast, as in the prototype: a new message replaces the old one. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ToastState>({ message: '', warn: false, visible: false });
  const timer = useRef<number | undefined>(undefined);

  const toast = useCallback<ToastFn>((message, options) => {
    window.clearTimeout(timer.current);
    setState({ message, warn: Boolean(options?.warn), visible: true });
    timer.current = window.setTimeout(() => setState((s) => ({ ...s, visible: false })), 2600);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className={state.visible ? 'toast show' : 'toast'} role="status">
        {state.message && (
          <>
            <span className={state.warn ? 'ok tw' : 'ok'}>
              <Icon name={state.warn ? 'alert' : 'check'} />
            </span>
            {state.message}
          </>
        )}
      </div>
    </ToastContext.Provider>
  );
}
