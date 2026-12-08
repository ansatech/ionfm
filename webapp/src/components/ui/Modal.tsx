import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Icon } from './Icon';
import { Scrim } from './Scrim';

type ModalProps = {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Footer content, laid out in the prototype's `.mf` row. */
  footer?: ReactNode;
  /** Extra class on `.mbox`, for wider variants. */
  className?: string;
};

/**
 * Centred dialog using the prototype's `.modal` / `.mbox` markup.
 * Body content goes in `.mb` (a two-column grid; use `className="full"` to span).
 */
export function Modal({ open, title, onClose, children, footer, className }: ModalProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  useEscapeKey(open, onClose);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const first = boxRef.current?.querySelector<HTMLElement>('input, select, textarea, button:not(.circ)');
    first?.focus();
    return () => previous?.focus();
  }, [open]);

  return createPortal(
    <>
      <Scrim open={open} onClick={onClose} />
      <div className={open ? 'modal show' : 'modal'} aria-hidden={!open}>
        <div ref={boxRef} className={className ? `mbox ${className}` : 'mbox'} role="dialog" aria-modal="true">
          <div className="mh">
            <h2>{title}</h2>
            <button type="button" className="circ" style={{ background: 'var(--soft)' }} onClick={onClose} aria-label="Close">
              <Icon name="x" />
            </button>
          </div>
          {open && <div className="mb">{children}</div>}
          {open && footer && <div className="mf">{footer}</div>}
        </div>
      </div>
    </>,
    document.body,
  );
}
