import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import {
  ComposeEmailModal,
  EmailList,
  EmailReader,
  GmailAccountsBar,
  type GmailStatus,
  type InboxMessage,
} from '../components/inbox';
import { AlertBanner } from '../components/ui';
import { api } from '../lib/api';

export function InboxPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<GmailStatus | null>(null);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [selected, setSelected] = useState<InboxMessage | null>(null);
  const [filterAccountId, setFilterAccountId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'html' | 'text'>('html');

  const [showCompose, setShowCompose] = useState(false);
  const [composeAccountId, setComposeAccountId] = useState('');
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = useCallback(
    async (accId: number | null) => {
      const qs = accId ? `?accountId=${accId}` : '';
      const [st, msgs] = await Promise.all([
        api<GmailStatus>('/gmail/status'),
        api<InboxMessage[]>(`/gmail/messages${qs}`),
      ]);
      setStatus(st);
      setMessages(msgs);
      if (st.accounts.length > 0 && !composeAccountId) {
        setComposeAccountId(String(st.accounts[0].id));
      }
      setSelected((prev) =>
        prev ? msgs.find((m) => m.id === prev.id) || msgs[0] || null : msgs[0] || null,
      );
    },
    [composeAccountId],
  );

  useEffect(() => {
    const g = searchParams.get('gmail');
    const email = searchParams.get('email');
    const reason = searchParams.get('reason');
    if (g === 'connected') {
      setBanner({
        type: 'ok',
        text: email ? `Connected ${email} and synced inbox.` : 'Gmail connected and inbox synced.',
      });
      setSearchParams({}, { replace: true });
    } else if (g === 'error') {
      setBanner({ type: 'err', text: reason || 'Gmail connection failed.' });
      setSearchParams({}, { replace: true });
    }
    loadAll(filterAccountId).catch((e) => setBanner({ type: 'err', text: e.message }));
  }, [filterAccountId, loadAll, searchParams, setSearchParams]);

  async function addGmailAccount() {
    setBusy(true);
    setBanner(null);
    try {
      const { url } = await api<{ url: string }>('/gmail/connect-url');
      window.location.href = url;
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to start Google OAuth',
      });
      setBusy(false);
    }
  }

  async function syncAll() {
    setBusy(true);
    setBanner(null);
    try {
      const res = await api<{ synced: number }>('/gmail/sync', { method: 'POST' });
      await loadAll(filterAccountId);
      setBanner({ type: 'ok', text: `Synced ${res.synced} messages.` });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Sync failed' });
    } finally {
      setBusy(false);
    }
  }

  async function disconnectAccount(accId: number, gmailEmail: string) {
    setBusy(true);
    try {
      await api(`/gmail/accounts/${accId}`, { method: 'DELETE' });
      const nextFilter = filterAccountId === accId ? null : filterAccountId;
      if (filterAccountId === accId) setFilterAccountId(null);
      await loadAll(nextFilter);
      setBanner({ type: 'ok', text: `Disconnected ${gmailEmail}.` });
    } finally {
      setBusy(false);
    }
  }

  async function sendEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await api('/gmail/send', {
        method: 'POST',
        body: JSON.stringify({
          accountId: composeAccountId ? Number(composeAccountId) : undefined,
          to,
          subject,
          body,
        }),
      });
      setShowCompose(false);
      setTo('');
      setSubject('');
      setBody('');
      setBanner({ type: 'ok', text: 'Email sent via Gmail.' });
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to send email' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout title="Inbox & Gmail Connector">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <GmailAccountsBar
          status={status}
          filterAccountId={filterAccountId}
          busy={busy}
          onSelectAccount={setFilterAccountId}
          onAddAccount={addGmailAccount}
          onSyncAll={syncAll}
          onOpenCompose={() => {
            setTo('');
            setSubject('');
            setBody('');
            setShowCompose(true);
          }}
          onDisconnect={(acc) => disconnectAccount(acc.id, acc.gmailEmail)}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-260px)] min-h-[520px]">
          <EmailList
            messages={messages}
            selectedId={selected?.id}
            onSelect={(m) => {
              setSelected(m);
              setViewMode(m.bodyHtml ? 'html' : 'text');
            }}
          />
          <EmailReader
            message={selected}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            onReply={(msg) => {
              if (msg.connectionId) setComposeAccountId(String(msg.connectionId));
              setTo(msg.fromEmail);
              setSubject(msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`);
              setBody('');
              setShowCompose(true);
            }}
          />
        </div>
      </div>

      <ComposeEmailModal
        open={showCompose}
        accounts={status?.accounts || []}
        accountId={composeAccountId}
        to={to}
        subject={subject}
        body={body}
        busy={busy}
        onChangeAccountId={setComposeAccountId}
        onChangeTo={setTo}
        onChangeSubject={setSubject}
        onChangeBody={setBody}
        onSubmit={sendEmail}
        onClose={() => setShowCompose(false)}
      />
    </Layout>
  );
}
