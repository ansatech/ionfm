import { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { gmailConnectUrl } from './inboxApi';

/**
 * Connect the ION mailbox with Google. The server sends the browser to Google's consent page and
 * Google sends it back to /inbox?gmail=connected (GmailService.handleCallback).
 */
export function InboxConnect({ configured, inline }: { configured: boolean; inline?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const connect = async () => {
    setBusy(true);
    try {
      const { url } = await gmailConnectUrl();
      window.location.assign(url);
    } catch (e) {
      setBusy(false);
      toast(`Couldn't start connecting Gmail: ${e instanceof Error ? e.message : ''}`, { warn: true });
    }
  };

  if (inline)
    return (
      <button type="button" className="linkb" onClick={connect} disabled={busy || !configured}>
        Connect it again
      </button>
    );

  return (
    <section className="card">
      <div className="empty">
        <span className="dicon" style={{ margin: '0 auto 14px' }}>
          <Icon name="inbox" />
        </span>
        <b>Connect the ION inbox</b>
        <p>
          Works orders, quote requests and purchase orders sent to ION's mailbox show here, ready to turn into jobs
          and quotes. Sign in with the Gmail or Google Workspace account that receives them.
        </p>
        {configured ? (
          <button type="button" className="btn go" onClick={connect} disabled={busy}>
            <Icon name="mail" />
            {busy ? 'Opening Google…' : 'Connect Gmail'}
          </button>
        ) : (
          <p className="muted" style={{ fontSize: 13 }}>
            Google sign-in isn&apos;t set up on this server yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the
            backend settings, then connect the mailbox here.
          </p>
        )}
      </div>
    </section>
  );
}
