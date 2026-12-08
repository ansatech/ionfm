import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';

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
    {
      k: 'overdue',
      label: 'Jobs overdue',
      sub: 'Past their priority deadline and not yet complete',
      n: attention?.overdue ?? 0,
      tone: 'red',
    },
    {
      k: 'rams',
      label: 'RAMS outstanding',
      sub: 'RAMS needed before the engineer can attend',
      n: attention?.rams ?? 0,
      tone: 'amber',
    },
    {
      k: 'po',
      label: 'Awaiting PO',
      sub: 'Order ref needed before invoicing',
      n: attention?.awaitingPo ?? 0,
      tone: 'neutral',
    },
  ] as const;

  return (
    <section className="flex flex-wrap items-center gap-2.5">
      {items.map((a) => {
        const on = attn === a.k;
        const boxCls =
          a.n === 0
            ? 'bg-[var(--soft)] text-[var(--muted)]'
            : a.tone === 'red'
              ? 'bg-[var(--redSoft)] text-[var(--redInk)]'
              : a.tone === 'amber'
                ? 'bg-[var(--amberSoft)] text-[var(--amberInk)]'
                : 'bg-[var(--limeSoft)] text-[var(--limeInk)]';

        return (
          <button
            key={a.k}
            type="button"
            onClick={() => onToggle(on ? '' : a.k)}
            className={`flex items-center gap-3 rounded-[16px] bg-white border px-3.5 py-2.5 text-left cursor-pointer transition-all ${
              on
                ? 'border-[var(--head)] ring-1 ring-[var(--head)]'
                : 'border-[var(--line2)] hover:border-[var(--line)]'
            }`}
          >
            <span
              className={`min-w-[40px] h-9 px-2 rounded-[10px] text-[15px] font-extrabold flex items-center justify-center shrink-0 num ${boxCls}`}
            >
              {a.n}
            </span>
            <span className="leading-tight min-w-0">
              <strong className="block text-[13px] font-bold text-[var(--head)]">{a.label}</strong>
              <small className="block text-[11.5px] text-[var(--muted)] mt-0.5 truncate max-w-[230px]">
                {a.sub}
              </small>
            </span>
          </button>
        );
      })}

      <Link to="/jobs/new" className="ion-btn ion-btn-go ml-auto h-12 px-[22px] text-[14px]">
        <Plus className="w-4 h-4" />
        <span>New job</span>
      </Link>
    </section>
  );
}
