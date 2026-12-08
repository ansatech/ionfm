import { Search } from 'lucide-react';

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className = 'w-64',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-10 pl-9 pr-3 text-[13.5px] rounded-[12px] border border-[var(--line)] bg-white text-[var(--head)] placeholder:text-[var(--faint)] focus:outline-none focus:border-[var(--limeDeep)] focus:ring-3 focus:ring-[var(--limeSoft)]"
      />
    </div>
  );
}
