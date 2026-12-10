import { useQueries } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { useCurrentUser } from '../../api/auth';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { contactsKey, useContacts, type RecordContact } from '../clients/clientsApi';
import { useChaseInvoices } from '../jobs/job/invoice/invoiceApi';
import { repAddr } from '../jobs/job/invoice/invoiceMath';
import { dmy, gbp } from '../jobs/jobList';
import { MailCompose } from '../mail/MailCompose';
import { emailListError, tidyEmails, toPayload } from '../mail/mailTypes';
import { Signature } from '../mail/Signature';
import { pdfAtt, sentToOf, type BuildMail, type JobRow } from './invoiceMail';
import { docJobOfRow, dueOf, owedOn } from './invoiceMeta';

/** The compose window for an email to a client, with the client's contacts to pick from. */
export function ClientMail({ clientId, build, onClose }: { clientId: number; build: BuildMail; onClose: () => void }) {
  const q = useContacts('client', clientId);
  if (q.isPending) return null;
  const contacts = q.data ?? [];
  return <MailCompose {...build(contacts)} contacts={contacts} onClose={onClose} />;
}

/**
 * Chase the ticked invoices (the prototype's ivBulkChase): one email per client, to the invoice
 * email saved for that client, listing and attaching that client's invoices.
 */
export function BulkChaseModal({ rows, onClose, onDone }: { rows: JobRow[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const me = useCurrentUser().data;
  const chase = useChaseInvoices();
  const ids = [...new Set(rows.map((r) => r.client.id))];
  const contactQs = useQueries({
    queries: ids.map((id) => ({
      queryKey: contactsKey('client', id),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.get<RecordContact[]>(`/records/client/${id}/contacts`, undefined, signal),
    })),
  });
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('Payment reminder: [invoice numbers]');
  const [body, setBody] = useState(
    'Hi,\n\nThe following are showing as unpaid on our system:\n\n[invoice list]\n\nCopies are attached. Could you let me know when we can expect payment?\n\nThanks,\n\nION Group',
  );
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const loading = contactQs.some((q) => q.isPending);

  const groups = ids.map((id, i) => {
    const rs = rows.filter((r) => r.client.id === id);
    return { name: rs[0].client.name, rs, to: sentToOf(rs[0], contactQs[i].data ?? []) };
  });
  const ok = groups.filter((g) => g.to.length);
  const bad = groups.filter((g) => !g.to.length);
  const chip = (g: (typeof ok)[number]) => (
    <span key={g.name} className="echip">
      {g.name} <small>{g.to.join(', ')}</small>
    </span>
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok.length || busy) return;
    const badCc = emailListError('Cc', cc);
    if (badCc) return toast(badCc, { warn: true });
    setBusy(true);
    let n = 0;
    try {
      for (const g of ok) {
        const nos = g.rs.map((r) => r.invoiceNumber).join(', ');
        const list = g.rs
          .map((r) => {
            const due = dueOf(r);
            return `${r.invoiceNumber}, ${repAddr(docJobOfRow(r).site)}, ${gbp(owedOn(r))}, due ${due ? dmy(due) : 'on receipt'}`;
          })
          .join('\n');
        await chase.mutateAsync({
          invoiceIds: g.rs.map((r) => r.id),
          email: toPayload({
            to: g.to,
            cc: tidyEmails(cc),
            subject: subject.replace('[invoice numbers]', nos),
            body: body.replace('[invoice list]', list).replace('[invoice numbers]', nos),
            atts: g.rs.map(pdfAtt),
          }),
        });
        n++;
      }
      toast(`${n} reminder${n === 1 ? '' : 's'} sent`);
      onDone();
    } catch (err) {
      toast(`${n ? `${n} sent. ` : ''}Couldn't send the rest: ${(err as Error).message}`, { warn: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={`Chase ${rows.length} invoice${rows.length > 1 ? 's' : ''}`}
      onClose={busy ? () => {} : onClose}
      className="eta"
      bodyClass="etab"
      footer={
        <>
          <span className="hint grow">Saves a copy to each job.</span>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="ivbForm" className="btn go" disabled={!ok.length || busy || loading}>
            <Icon name="mail" />
            Send {ok.length} email{ok.length === 1 ? '' : 's'}
          </button>
        </>
      }
    >
      <form id="ivbForm" onSubmit={submit} style={{ display: 'contents' }}>
        <div className="ef">
          <span>To</span>
          <div className={showAll ? 'ivbto all' : 'ivbto'} id="ivbTo">
            {loading ? (
              <small className="muted">Finding who to send to…</small>
            ) : ok.length <= 4 || showAll ? (
              ok.map(chip)
            ) : (
              <>
                <span className="echip">
                  {ok.length} clients, {ok.reduce((a, g) => a + g.rs.length, 0)} invoices
                </span>
                <button type="button" className="lnk" onClick={() => setShowAll(true)}>
                  Show who
                </button>
              </>
            )}
          </div>
        </div>
        <div className="ivbnote">
          <Icon name="mail" />
          <span>
            One email per client, sent only to the invoice email saved for that client. Each email lists that
            client&apos;s invoices and attaches them automatically.
          </span>
        </div>
        {!loading && bad.length > 0 && (
          <div className="rwarn">
            <Icon name="alert" />
            <div>
              <b>
                {bad.length} client{bad.length > 1 ? 's have' : ' has'} no invoice email
              </b>
              <span>{bad.map((g) => g.name).join(', ')}. Left out. Add an email on the client page.</span>
            </div>
          </div>
        )}
        <label className="ef">
          <span>Cc</span>
          <input
            className="in"
            id="ivbCc"
            value={cc}
            placeholder="Optional. Copied on every email"
            onChange={(e) => setCc(e.target.value)}
          />
        </label>
        <label className="ef">
          <span>Subject</span>
          <input className="in" id="ivbSub" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <textarea
          className="in etabody"
          id="ivbBody"
          rows={9}
          value={body}
          aria-label="Message"
          onChange={(e) => setBody(e.target.value)}
        />
        <small className="muted">[invoice numbers] and [invoice list] are filled in for each client when it goes.</small>
        <Signature from={me?.email ?? null} />
      </form>
    </Modal>
  );
}
