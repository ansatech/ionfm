import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  sub?: string;
}

export function Dropdown({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  searchable,
  searchPlaceholder = 'Search',
  size = 'md',
  className = 'w-full',
  disabled = false,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  size?: 'sm' | 'md';
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const showSearch = searchable ?? options.length > 6;

  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', off);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', off);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return options;
    return options.filter((o) => `${o.label} ${o.sub || ''}`.toLowerCase().includes(s));
  }, [options, q]);

  const active = options.find((o) => o.value === value);

  return (
    <div className={`ion-dd ${size === 'sm' ? 'sm' : ''} ${className}`} ref={wrapRef}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`ion-ddb ${active ? '' : 'ph'}`}
        onClick={() => {
          if (disabled) return;
          const next = !open;
          setOpen(next);
          setQ('');
          if (next && showSearch) requestAnimationFrame(() => inputRef.current?.focus());
        }}
      >
        <span className="truncate">{active ? active.label : placeholder}</span>
        <ChevronDown />
      </button>
      {open && (
        <div className="ion-ddm" role="listbox">
          {showSearch && (
            <div className="ion-dds">
              <Search />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={searchPlaceholder}
              />
            </div>
          )}
          <div className="ion-ddl">
            {filtered.length === 0 ? (
              <div className="px-2 py-3 text-xs text-[var(--muted)] text-center">No matches.</div>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  className={o.value === value ? 'on' : ''}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                    setQ('');
                  }}
                >
                  <span className="grow">
                    <b>{o.label}</b>
                    {o.sub && <small>{o.sub}</small>}
                  </span>
                  {o.value === value && <Check />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
