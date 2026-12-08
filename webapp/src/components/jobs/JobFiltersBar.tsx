import { Download } from 'lucide-react';
import type { Client, Engineer } from '../../lib/api';
import { SearchInput } from '../ui';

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
        <select
          value={clientId}
          onChange={(e) => onChange({ clientId: e.target.value })}
          className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] font-semibold text-[var(--head)] max-w-[200px]"
        >
          <option value="">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={engineerId}
          onChange={(e) => onChange({ engineerId: e.target.value })}
          className="h-10 px-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] font-semibold text-[var(--head)] max-w-[180px]"
        >
          <option value="">All engineers</option>
          <option value="none">Unassigned</option>
          {engineers.map((eng) => (
            <option key={eng.id} value={eng.id}>
              {eng.name}
            </option>
          ))}
        </select>

        <SearchInput
          value={q}
          onChange={(val) => onChange({ q: val })}
          placeholder="Search jobs..."
          className="w-56"
        />

        {onExportCsv && (
          <button type="button" onClick={onExportCsv} className="ion-btn ion-btn-sm">
            <Download className="w-3.5 h-3.5" />
            <span>Export{selectedCount ? ` (${selectedCount})` : ''}</span>
          </button>
        )}
      </div>
    </div>
  );
}
