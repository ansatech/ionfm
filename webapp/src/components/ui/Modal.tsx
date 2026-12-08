import { useEffect, useId, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  width?: string;
}

/** Accessible centered dialog modal styled with IonFM workspace tokens. */
export function Modal({
  open,
  title,
  subtitle,
  onClose,
  footer,
  children,
  width,
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="scrim show" onClick={onClose} aria-hidden="true" />
      <div
        className="modal show"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="mbox" style={width ? { width } : undefined}>
          <div className="mh">
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 id={titleId}>{title}</h2>
              {subtitle ? (
                <p className="muted sm" style={{ margin: '4px 0 0' }}>
                  {subtitle}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              className="circ sm"
              onClick={onClose}
              aria-label="Close modal"
            >
              <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <div style={{ padding: '12px 24px 16px' }}>{children}</div>
          {footer ? <div className="mf">{footer}</div> : null}
        </div>
      </div>
    </>
  );
}
