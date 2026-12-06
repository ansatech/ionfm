import React from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-[var(--lime)] hover:bg-[var(--limeDeep)] text-white border-transparent',
  secondary: 'bg-white hover:bg-[var(--soft)] text-[var(--head)] border-[var(--line)]',
  danger: 'bg-white hover:bg-[var(--redSoft)] text-[var(--redInk)] border-[#F2C4C1]',
  ghost: 'bg-transparent hover:bg-[var(--soft)] text-[var(--ink)] border-transparent',
};

const SIZES: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2 text-xs rounded-xl',
};

export function Button({
  variant = 'primary',
  size = 'sm',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
}) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold border transition-colors disabled:opacity-60 cursor-pointer ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    >
      {children}
    </button>
  );
}
