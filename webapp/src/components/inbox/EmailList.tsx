import { formatDateTime } from '../../lib/constants';
import { EmptyState } from '../ui';
import type { InboxMessage } from './types';

export function EmailList({
  messages,
  selectedId,
  onSelect,
}: {
  messages: InboxMessage[];
  selectedId?: number;
  onSelect: (msg: InboxMessage) => void;
}) {
  return (
    <section className="lg:col-span-4 bg-white rounded-xl border border-[var(--line)] flex flex-col min-w-0 overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--line2)] text-xs font-bold text-[var(--head)] shrink-0">
        Synced Messages ({messages.length})
      </div>
      <div className="divide-y divide-[var(--line2)] flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <EmptyState
            message="No synced emails yet"
            sub="Click Add Gmail Account to connect a mailbox."
          />
        ) : (
          messages.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelect(m)}
              className={`w-full text-left px-4 py-3 hover:bg-[var(--soft)] ${
                selectedId === m.id ? 'bg-[var(--limeSoft)]' : ''
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-[var(--muted)] gap-2">
                <span className="font-semibold text-[var(--head)] truncate">
                  {m.fromName || m.fromEmail}
                </span>
                <span className="num shrink-0">{formatDateTime(m.receivedAt)}</span>
              </div>
              <div className="text-xs font-semibold text-[var(--head)] truncate mt-0.5">
                {m.subject}
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="text-[11px] text-[var(--muted)] truncate">{m.snippet}</span>
                {m.connection?.gmailEmail && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--soft)] text-[var(--muted)] shrink-0">
                    {m.connection.gmailEmail}
                  </span>
                )}
              </div>
            </button>
          ))
        )}
      </div>
    </section>
  );
}
