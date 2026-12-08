import { Download } from 'lucide-react';
import type { Client, Engineer } from '../../lib/api';
import { Dropdown, SearchInput } from '../ui';

const TYPE_OPTIONS = [
  ['ALL', 'All types'],
  ['CALL', 'Call-outs'],
  ['SERVICE', 'PPM'],
  ['PROJECT', 'Projects'],
  ['INSTALL', 'Installations'],
];

export function JobFiltersBar({
  type,
  clientId,
  engineerId,
  q,
  clients,
  engineers,
  hasActiveFilters,
  onClear,
  onExportCsv,
  selectedCount,
  onChange,
}: {
  type: string;
  clientId: string;
  engineerId: string;
  q: string;
  clients: Client[];
  engineers: Engineer[];
  hasActiveFilters?: boolean;
  onClear?: () => void;
  onExportCsv?: () => void;
  selectedCount?: number;
  onChange: (patch: Record<string, string>) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5 border-b border-[var(--line2)]">
      <div className="seg" role="group" aria-label="Job type">
        {TYPE_OPTIONS.map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange({ type: k })}
            className={type === k ? 'on' : ''}
          >
            {l}
          </button>
        ))}
      </div>

      {hasActiveFilters && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="text-[13px] font-bold text-[var(--limeInk)] underline underline-offset-4 px-1 cursor-pointer"
        >
          Clear filters
        </button>
      )}

      <div className="ml-auto flex flex-wrap items-center gap-2.5">
        <Dropdown
          size="sm"
          className="w-[200px]"
          value={clientId}
          placeholder="All clients"
          options={[
            { value: '', label: 'All clients' },
            ...clients.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
          onChange={(v) => onChange({ clientId: v })}
        />

        <Dropdown
          size="sm"
          className="w-[180px]"
          value={engineerId}
          placeholder="All engineers"
          options={[
            { value: '', label: 'All engineers' },
            { value: 'none', label: 'Unassigned' },
            ...engineers.map((eng) => ({ value: String(eng.id), label: eng.name })),
          ]}
          onChange={(v) => onChange({ engineerId: v })}
        />
      </div>
    </div>
  );
}
