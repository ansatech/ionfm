import { useEffect, useId, type ReactNode } from 'react';

interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Accessible slide-over right drawer styled with IonFM workspace tokens. */
export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  footer,
  children,
}: DrawerProps) {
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
      <aside
        className="drawer show"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="dh" style={{ borderBottom: '1px solid var(--line2)' }}>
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
            aria-label="Close drawer"
          >
            <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="nlist" style={{ padding: '16px 20px' }}>
          {children}
        </div>
        {footer ? (
          <div className="mf" style={{ borderTop: '1px solid var(--line2)' }}>
            {footer}
          </div>
        ) : null}
      </aside>
    </>
  );
}
