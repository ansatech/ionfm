import React from 'react';
import { Button, Modal } from '../ui';
import type { GmailAccount } from './types';

export function ComposeEmailModal({
  open,
  accounts,
  accountId,
  to,
  subject,
  body,
  busy,
  onChangeAccountId,
  onChangeTo,
  onChangeSubject,
  onChangeBody,
  onSubmit,
  onClose,
}: {
  open: boolean;
  accounts: GmailAccount[];
  accountId: string;
  to: string;
  subject: string;
  body: string;
  busy: boolean;
  onChangeAccountId: (v: string) => void;
  onChangeTo: (v: string) => void;
  onChangeSubject: (v: string) => void;
  onChangeBody: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} title="Send Email via Gmail" maxWidth="max-w-lg" onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold mb-1">From Account</label>
          <select
            value={accountId}
            onChange={(e) => onChangeAccountId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)] bg-white"
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.gmailEmail}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">To</label>
          <input
            type="email"
            required
            value={to}
            onChange={(e) => onChangeTo(e.target.value)}
            placeholder="recipient@example.com"
            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Subject</label>
          <input
            required
            value={subject}
            onChange={(e) => onChangeSubject(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Message</label>
          <textarea
            rows={5}
            required
            value={body}
            onChange={(e) => onChangeBody(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--line)]"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Sending...' : 'Send'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
