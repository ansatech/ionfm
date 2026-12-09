import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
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
  /** The body's class: `mb` (a grid), or a prototype body such as `etab` (email) or `ahb`. */
  bodyClass?: string;
  /** A line under the title (the prototype's `.ahsub`). */
  sub?: ReactNode;
  /** Buttons in the header, before the close button. */
  actions?: ReactNode;
  /** Extra class on the footer, e.g. `mfst` for stacked buttons. */
  footerClass?: string;
  /** Inline style on `.mbox`, e.g. the prototype's max-width for narrow dialogs. */
  style?: CSSProperties;
};

/**
 * Centred dialog using the prototype's `.modal` / `.mbox` markup.
 * Body content goes in `.mb` (a two-column grid; use `className="full"` to span).
 */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  className,
  bodyClass = 'mb',
  sub,
  actions,
  footerClass,
  style,
}: ModalProps) {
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
        <div ref={boxRef} className={className ? `mbox ${className}` : 'mbox'} style={style} role="dialog" aria-modal="true">
          <div className="mh">
            {sub ? (
              <div className="grow">
                <h2>{title}</h2>
                <p className="ahsub">{sub}</p>
              </div>
            ) : (
              <h2>{title}</h2>
            )}
            {actions}
            <button type="button" className="circ sm" onClick={onClose} aria-label="Close">
              <Icon name="x" />
            </button>
          </div>
          {open && <div className={bodyClass}>{children}</div>}
          {open && footer && <div className={footerClass ? `mf ${footerClass}` : 'mf'}>{footer}</div>}
        </div>
      </div>
    </>,
    document.body,
  );
}
