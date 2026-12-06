export function JobAttentionBar({
  attn,
  attention,
  onToggle,
}: {
  attn: string;
  attention?: { overdue: number; rams: number; awaitingPo: number; unassigned: number };
  onToggle: (key: string) => void;
}) {
  const items = [
    { k: 'overdue', label: 'Jobs overdue', n: attention?.overdue ?? 0, tone: 'red' },
    { k: 'rams', label: 'RAMS needed', n: attention?.rams ?? 0, tone: 'amber' },
    { k: 'po', label: 'Awaiting PO', n: attention?.awaitingPo ?? 0, tone: 'amber' },
    { k: 'unassigned', label: 'Unassigned', n: attention?.unassigned ?? 0, tone: 'slate' },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((a) => {
        const on = attn === a.k;
        return (
          <button
            key={a.k}
            type="button"
            onClick={() => onToggle(on ? '' : a.k)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors ${
              on
                ? 'bg-[var(--head)] text-white border-[var(--head)]'
                : 'bg-white border-[var(--line)] text-[var(--head)] hover:bg-[var(--soft)]'
            }`}
          >
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] num ${
                a.tone === 'red'
                  ? 'bg-[var(--redSoft)] text-[var(--redInk)]'
                  : a.tone === 'amber'
                    ? 'bg-[var(--amberSoft)] text-[var(--amberInk)]'
                    : 'bg-[var(--soft)] text-[var(--ink)]'
              }`}
            >
              {a.n}
            </span>
            <span>{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}
