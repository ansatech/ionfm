import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useClickOutside } from '../../hooks/useClickOutside';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export type MenuItem = {
  key: string;
  content: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
};

type PopoverMenuProps = {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  items: MenuItem[];
  className?: string;
  /** The prototype's poFit: as wide as its longest item, right edge under the anchor's. */
  fit?: boolean;
  style?: CSSProperties;
};

/** Floating menu under an anchor button, like the prototype's `openMenu` (`.menu`). */
export function PopoverMenu({ anchorRef, open, onClose, items, className, fit, style }: PopoverMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const close = useCallback(() => {
    onClose();
    setPos(null);
  }, [onClose]);
  useClickOutside([menuRef, anchorRef], open, close);
  useEscapeKey(open, close);

  // Position below the anchor, kept inside the viewport (needs the menu's measured width).
  useLayoutEffect(() => {
    if (!open || !anchorRef.current || !menuRef.current) return;
    const r = anchorRef.current.getBoundingClientRect();
    const w = menuRef.current.offsetWidth;
    const h = menuRef.current.offsetHeight;
    const below = r.bottom + 6;
    const top = below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 6) : below;
    const left = fit
      ? Math.max(12, Math.min(r.right - w, window.innerWidth - w - 12))
      : Math.max(8, Math.min(r.left, window.innerWidth - w - 12));
    setPos({ top, left });
    menuRef.current.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
  }, [open, anchorRef, fit]);

  if (!open) return null;

  return createPortal(
    <div
      ref={menuRef}
      className={className ? `menu ${className}` : 'menu'}
      role="menu"
      style={{
        ...(pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden', top: 0, left: 0 }),
        ...(fit ? { minWidth: 0, width: 'max-content' } : null),
        ...style,
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? []);
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = e.key === 'ArrowDown' ? (i + 1) % buttons.length : (i - 1 + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          disabled={item.disabled}
          onClick={() => {
            close();
            item.onSelect();
          }}
        >
          {item.content}
        </button>
      ))}
    </div>,
    document.body,
  );
}
