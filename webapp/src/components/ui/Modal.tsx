import React from 'react';
import { X } from 'lucide-react';

export function Modal({
  open,
  title,
  onClose,
  maxWidth = 'max-w-md',
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className={`bg-white rounded-xl border border-[var(--line)] p-6 w-full ${maxWidth} space-y-4`}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[var(--head)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-lg text-[var(--muted)] hover:bg-[var(--soft)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
