import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { Icon } from './Icon';

/** Side preview panel over the page (the prototype's prevLayer / #pvLayer). */
export function PreviewLayer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEscapeKey(true, onClose);
  return createPortal(
    <div id="pvLayer" className="show">
      <div className="pvlbg" onClick={onClose} />
      <div className="pvlbox" role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh">
          <h2>{title}</h2>
          <button type="button" className="circ sm" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="pvlb">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
