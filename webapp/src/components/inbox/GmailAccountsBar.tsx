import { Mail, Plus, RefreshCw, Send, X } from 'lucide-react';
import { Button } from '../ui';
import type { GmailAccount, GmailStatus } from './types';

export function GmailAccountsBar({
  status,
  filterAccountId,
  busy,
  onSelectAccount,
  onAddAccount,
  onSyncAll,
  onOpenCompose,
  onDisconnect,
}: {
  status: GmailStatus | null;
  filterAccountId: number | null;
  busy: boolean;
  onSelectAccount: (id: number | null) => void;
  onAddAccount: () => void;
  onSyncAll: () => void;
  onOpenCompose: () => void;
  onDisconnect: (acc: GmailAccount) => void;
}) {
  const accounts = status?.accounts || [];

  return (
    <section className="bg-white rounded-xl border border-[var(--line)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--soft)] border border-[var(--line)] flex items-center justify-center">
            <Mail className="w-5 h-5 text-[var(--head)]" />
          </div>
          <div>
            <div className="text-sm font-bold text-[var(--head)]">
              Gmail Connector ({accounts.length} {accounts.length === 1 ? 'account' : 'accounts'})
            </div>
            <div className="text-xs text-[var(--muted)]">
              Click Add Gmail Account to sign in with Google and connect one or more mailboxes.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={busy} onClick={onAddAccount}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Gmail Account</span>
          </Button>
          {accounts.length > 0 && (
            <>
              <Button variant="secondary" disabled={busy} onClick={onSyncAll}>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync all</span>
              </Button>
              <Button variant="secondary" disabled={busy} onClick={onOpenCompose}>
                <Send className="w-3.5 h-3.5" />
                <span>Compose</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {accounts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--line2)]">
          <button
            type="button"
            onClick={() => onSelectAccount(null)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
              filterAccountId === null
                ? 'bg-[var(--head)] text-white border-[var(--head)]'
                : 'bg-[var(--soft)] text-[var(--ink)] border-[var(--line)]'
            }`}
          >
            All accounts ({status?.messageCount ?? 0})
          </button>
          {accounts.map((acc) => {
            const on = filterAccountId === acc.id;
            return (
              <div
                key={acc.id}
                className={`inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-full text-xs font-semibold border ${
                  on
                    ? 'bg-[var(--limeSoft)] text-[var(--limeInk)] border-[var(--lime)]'
                    : 'bg-white text-[var(--head)] border-[var(--line)]'
                }`}
              >
                <button type="button" onClick={() => onSelectAccount(acc.id)}>
                  {acc.gmailEmail} ({acc.messageCount})
                </button>
                <button
                  type="button"
                  title={`Disconnect ${acc.gmailEmail}`}
                  onClick={() => onDisconnect(acc)}
                  className="p-0.5 rounded-full hover:bg-black/10"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
