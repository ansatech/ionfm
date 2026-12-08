import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Icon } from '../ui/Icon';
import { Scrim } from '../ui/Scrim';

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * Right-hand notifications drawer. The backend has no notifications endpoint
 * yet, so this shows the prototype's empty state until one is added.
 */
export function NotificationsDrawer({ open, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEscapeKey(open, onClose);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  return createPortal(
    <>
      <Scrim open={open} onClick={onClose} />
      <aside className={open ? 'drawer show' : 'drawer'} aria-label="Notifications" aria-hidden={!open}>
        <div className="dh">
          <h2>Notifications</h2>
          <button
            ref={closeRef}
            type="button"
            className="circ"
            style={{ background: 'var(--soft)' }}
            onClick={onClose}
            aria-label="Close notifications"
          >
            <Icon name="x" />
          </button>
        </div>
        <div className="nlist">
          <div className="empty">
            <b>You're all caught up</b>
            <p>New works orders, WhatsApp messages and SLA warnings will appear here.</p>
          </div>
        </div>
      </aside>
    </>,
    document.body,
  );
}
