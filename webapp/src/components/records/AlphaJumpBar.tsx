import { Download } from 'lucide-react';
import { Button } from '../ui';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function AlphaJumpBar({
  active,
  onSelect,
  total,
  onExportCsv,
}: {
  active: string;
  onSelect: (letter: string) => void;
  total: number;
  onExportCsv?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-[var(--line)] px-3 py-2">
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => onSelect('')}
          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
            !active ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]' : 'text-[var(--muted)] hover:bg-[var(--soft)]'
          }`}
        >
          All ({total})
        </button>
        {LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => onSelect(active === l ? '' : l)}
            className={`w-6 h-6 rounded text-[11px] font-semibold ${
              active === l
                ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                : 'text-[var(--muted)] hover:bg-[var(--soft)]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      {onExportCsv && (
        <Button variant="secondary" onClick={onExportCsv}>
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </Button>
      )}
    </div>
  );
}
