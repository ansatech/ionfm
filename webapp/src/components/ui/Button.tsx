import React from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-[var(--lime)] hover:bg-[#82B53A] text-[#1F340A] border-[var(--lime)]',
  secondary: 'bg-white hover:border-[#C9CDC4] text-[var(--head)] border-[var(--line)]',
  danger: 'bg-white hover:bg-[var(--redSoft)] text-[var(--redInk)] border-[#F2C4C1]',
  ghost: 'bg-transparent hover:bg-[var(--soft)] text-[var(--ink)] border-transparent',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-[13px] rounded-full',
  md: 'h-11 px-[18px] text-[13.5px] rounded-full',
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
      className={`inline-flex items-center justify-center gap-2 font-bold border transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
    >
      {children}
    </button>
  );
}
