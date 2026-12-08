import { useEffect, type RefObject } from 'react';

/** Calls `onOutside` on a pointer press outside every given element, while `active`. */
export function useClickOutside(refs: RefObject<HTMLElement | null>[], active: boolean, onOutside: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = (e: PointerEvent) => {
      const target = e.target as Node;
      if (refs.some((r) => r.current?.contains(target))) return;
      onOutside();
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
    // refs are stable ref objects; listing them would re-subscribe needlessly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, onOutside]);
}
