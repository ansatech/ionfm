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
      label: 'Overdue',
      sub: 'Past priority deadline',
      n: attention?.overdue ?? 0,
      tone: 'red',
    },
    {
      k: 'rams',
      label: 'RAMS outstanding',
      sub: 'Needed before attend',
      n: attention?.rams ?? 0,
      tone: 'amber',
    },
    {
      k: 'po',
      label: 'Awaiting PO',
      sub: 'Order ref needed',
      n: attention?.awaitingPo ?? 0,
      tone: 'amber',
    },
  ];

  return (
    <section className="attn">
      {items.map((a) => {
        const on = attn === a.k;
        return (
          <button
            key={a.k}
            type="button"
            onClick={() => onToggle(on ? '' : a.k)}
            className={`att ${a.tone} ${on ? 'on' : ''}`}
          >
            <span className="bar" />
            <span className="n num">{a.n}</span>
            <span className="l">
              {a.label}
              <small>{a.sub}</small>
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
