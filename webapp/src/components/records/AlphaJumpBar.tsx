import { Download } from 'lucide-react';
import { Button } from '../ui';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function AlphaJumpBar({
  active,
  onSelect,
  total,
  onExportCsv,
  rightSlot,
}: {
  active: string;
  onSelect: (letter: string) => void;
  total: number;
  onExportCsv?: () => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[var(--line2)]">
      <div className="flex flex-wrap items-center gap-0.5">
        <button
          type="button"
          onClick={() => onSelect('')}
          className={`px-2.5 h-7 rounded-full text-xs font-bold cursor-pointer ${
            !active
              ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
              : 'text-[var(--muted)] hover:bg-[var(--soft)]'
          }`}
        >
          All ({total})
        </button>
        {LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => onSelect(active === l ? '' : l)}
            className={`w-6 h-7 rounded-full text-[11.5px] font-bold cursor-pointer ${
              active === l
                ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
                : 'text-[var(--muted)] hover:bg-[var(--soft)]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 flex-wrap ml-auto">
        {rightSlot}
        {onExportCsv && (
          <Button variant="secondary" size="sm" onClick={onExportCsv}>
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </Button>
        )}
      </div>
    </div>
  );
}
