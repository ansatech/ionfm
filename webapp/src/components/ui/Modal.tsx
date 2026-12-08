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
    <div className="fixed inset-0 z-50 bg-[#20221E]/40 flex items-center justify-center p-4">
      <div
        className={`bg-white rounded-[24px] p-6 w-full ${maxWidth} space-y-4 shadow-[0_24px_60px_rgba(32,34,30,0.22)] max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[var(--head)] tracking-[-0.2px]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-[var(--soft)] flex items-center justify-center text-[var(--head)] hover:bg-[var(--line2)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
