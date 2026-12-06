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
  onChange,
}: {
  type: string;
  clientId: string;
  engineerId: string;
  q: string;
  clients: Client[];
  engineers: Engineer[];
  onChange: (patch: Record<string, string>) => void;
}) {
  return (
    <div className="p-3 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line2)]">
      <div className="flex flex-wrap items-center gap-1 bg-[var(--soft)] p-1 rounded-lg">
        {TYPE_OPTIONS.map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange({ type: k })}
            className={`px-2.5 py-1 rounded-md text-xs font-medium ${
              type === k ? 'bg-white shadow-xs text-[var(--head)] font-semibold' : 'text-[var(--muted)]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={clientId}
          onChange={(e) => onChange({ clientId: e.target.value })}
          className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--line)] bg-white"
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
          className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--line)] bg-white"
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
          placeholder="Filter jobs..."
          className="w-48"
        />
      </div>
    </div>
  );
}
