import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Dropdown } from '../../../../components/ui/Dropdown';
import { Icon } from '../../../../components/ui/Icon';
import { useToast } from '../../../../components/ui/toastContext';
import { useNow } from '../../../../hooks/useNow';
import { clean, fieldError, inputProps } from '../../../../lib/fieldRules';
import { downloadPdf, pdfDataUrl } from '../../../../lib/textPdf';
import { useContacts } from '../../../clients/clientsApi';
import { CreditNoteDocument, InvoiceDocument } from '../../../invoices/InvoiceDocuments';
import { creditNotePdf, docTotals, invoicePdf } from '../../../invoices/invoiceDocs';
import { daysTo } from '../../../invoices/invoiceMeta';
import type { InvoiceGo } from '../../../invoices/InvoicesPage';
import { MailCompose, type MailComposeProps } from '../../../mail/MailCompose';
import { fnMails } from '../../../mail/roles';
import { dmy, gbp } from '../../jobList';
import type { JobAttachment, JobDetail } from '../jobApi';
import { CreditNoteView } from './CreditNoteView';
import {
  useAddPayment,
  useChaseInvoices,
  useMarkUnpaid,
  useRemovePayment,
  useResendInvoice,
  type CreditNote,
  type Invoice,
} from './invoiceApi';
import { DocModal, DocsCard, JobDocPreview } from './InvoiceParts';
import { creditDoc, dueFrom, invoiceDoc, isMoneyDoc, moneyOf, refOf, repAddr, sentLines, type DocJob } from './invoiceMath';

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const chip = (label: string, c: [string, string, string]) => (
  <span className="och" style={{ background: c[1], color: c[2] }}>
    <i style={{ background: c[0] }} />
    {label}
  </span>
);
const CC = {
  blue: ['#3D7CC0', '#E3EEF8', '#24527F'],
  amber: ['#E39B2D', '#FFF2DD', '#8A5208'],
  green: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  red: ['#D64545', '#FCEBEA', '#A92F2F'],
  violet: ['#7A62C2', '#F0EBFA', '#5A4596'],
} satisfies Record<string, [string, string, string]>;

/** A line in the "What's owed" box (the prototype's pil). */
const Pil = ({ label, value, cls, after }: { label: ReactNode; value: string; cls?: string; after?: ReactNode }) => (
  <div className={cls ? `pil ${cls}` : 'pil'}>
    <span>{label}</span>
    <b className="num">
      {value}
      {after}
    </b>
  </div>
);

/**
 * A sent invoice on the job (the prototype's jpInvSent): what's owed, payments, credit notes,
 * resend.
 */
export function InvoiceSent({
  job,
  docJob,
  inv,
  go,
  onGoDone,
}: {
  job: JobDetail;
  docJob: DocJob;
  inv: Invoice;
  /** Opened from an Invoices list menu (the prototype's ivvGo). */
  go?: InvoiceGo;
  onGoDone: () => void;
}) {
  const toast = useToast();
  const now = useNow(60_000).getTime();
  const contacts = useContacts('client', job.client.id).data ?? [];
  const addPay = useAddPayment();
  const removePay = useRemovePayment();
  const unpaid = useMarkUnpaid();
  const resend = useResendInvoice();
  const chase = useChaseInvoices();

  const L = sentLines(inv);
  const { net, vat, total: tot } = { ...docTotals(L), total: inv.total };
  const { paid, bal } = moneyOf(inv);
  const fullCredit = inv.status === 'CREDITED';
  const due = inv.dueDate ?? dueFrom(new Date(inv.sentAt ?? now), inv.paymentTerms).toISOString();
  const od = bal > 0 && daysTo(due, now) < 0;
  const status = fullCredit
    ? chip('Credited', CC.violet)
    : bal <= 0
      ? chip('Paid', CC.green)
      : od
        ? chip('Overdue', CC.red)
        : paid > 0
          ? chip('Part paid', CC.amber)
          : chip('Sent', CC.blue);

  const [pay, setPay] = useState<{ amt: string; d: string; how: string; ref: string } | null>(null);
  const payForm = pay ?? { amt: bal.toFixed(2), d: ymd(new Date(now)), how: 'Bank transfer', ref: '' };
  const setPayField = (k: keyof typeof payForm, v: string) => setPay({ ...payForm, [k]: v });
  const [creditOpen, setCreditOpen] = useState(go === 'cn');
  const [docs, setDocs] = useState<Set<number>>(new Set());
  const [view, setView] = useState<
    { k: 'inv' } | { k: 'cn'; c: CreditNote } | { k: 'doc'; d: JobAttachment } | { k: 'mail'; p: MailComposeProps } | null
  >(null);

  const doc = invoiceDoc(docJob, inv, L);
  const pdfName = `Invoice ${inv.invoiceNumber}.pdf`;
  const invAtt = () => ({ name: pdfName, dataUrl: pdfDataUrl(invoicePdf(doc)), preview: () => <InvoiceDocument d={doc} /> });
  const jobDocs = (job.attachments ?? []).filter((d) => !isMoneyDoc(d));
  const chosenDocs = jobDocs.filter((d) => docs.has(d.id)).map((d) => ({ name: d.filename, jobAttachmentId: d.id }));
  const sentTo = () => (inv.sentTo?.length ? inv.sentTo : fnMails(contacts, 'Invoices', [job.client.invoiceEmail]));
  const sent = (to: string[]) => toast(`Email sent to ${to.join(', ')}`);

  const recordPayment = () => {
    const bad = fieldError('Amount received', 'money', payForm.amt);
    if (bad) return toast(bad, { warn: true });
    const amt = Number(payForm.amt);
    if (!(amt > 0)) return toast('Enter the amount received', { warn: true });
    if (amt > bal + 0.005) return toast(`That is more than the ${gbp(bal)} left to pay`, { warn: true });
    addPay.mutate(
      {
        id: inv.id,
        payment: { amount: amt, paidOn: `${payForm.d}T12:00:00`, method: payForm.how, reference: payForm.ref.trim() || undefined },
      },
      {
        onSuccess: (after) => {
          setPay(null);
          toast(
            after.status === 'PAID'
              ? `${inv.invoiceNumber} paid in full`
              : `${gbp(amt)} recorded. ${gbp(Math.max(0, bal - amt))} left to pay`,
          );
        },
        onError: (e) => toast(`Couldn't record the payment: ${e.message}`, { warn: true }),
      },
    );
  };

  const openResend = () =>
    setView({
      k: 'mail',
      p: {
        title: 'Resend invoice',
        fn: 'Invoices',
        keepTo: !!inv.sentTo?.length,
        contacts,
        to: sentTo().join(', '),
        subject: `Copy of invoice ${inv.invoiceNumber}, ${repAddr(docJob.site)}`,
        atts: [invAtt(), ...chosenDocs],
        body: `Hi,\n\nPlease find attached a copy of invoice ${inv.invoiceNumber} for ${gbp(tot)}, sent on ${dmy(inv.sentAt ?? new Date(now).toISOString())}${refOf(job.orderRef) ? ', order no. ' + refOf(job.orderRef) : ''}.\n\n${bal > 0 ? `${gbp(bal)} is ${bal < tot ? 'still ' : ''}due${inv.sentAt ? ' by ' + dmy(due) : ''}.` : 'It is paid in full, so this is for your records.'}\n\nThanks,`,
        onSend: async (email) => {
          await resend.mutateAsync({ id: inv.id, email });
          sent(email.to);
        },
        onClose: () => setView(null),
      },
    });

  const openReminder = () =>
    setView({
      k: 'mail',
      p: {
        title: 'Send payment reminder',
        fn: 'Invoices',
        contacts,
        to: sentTo().join(', '),
        subject: `Reminder: invoice ${inv.invoiceNumber}, ${repAddr(docJob.site)}`,
        atts: [invAtt()],
        body: `Hi,\n\nOur invoice ${inv.invoiceNumber} for ${gbp(tot)} was due on ${dmy(due)} and is showing as unpaid.\n\nA copy is attached. Could you let me know when we can expect payment?\n\nThanks,\n\nION Group`,
        onSend: async (email) => {
          await chase.mutateAsync({ invoiceIds: [inv.id], email });
          sent(email.to);
        },
        onClose: () => setView(null),
      },
    });

  // Record a payment: the form, ready to type; resend: the compose window.
  // Cleared only once it has run: effects can run twice, and the first timer is cancelled.
  const pending = useRef(go === 'pay' || go === 'resend' ? go : null);
  useEffect(() => {
    const what = pending.current;
    if (!what) return;
    const t = setTimeout(() => {
      pending.current = null;
      if (what === 'resend') return openResend();
      const el = document.getElementById('ivvPay');
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.querySelector('input')?.select();
    }, 80);
    return () => clearTimeout(t);
  });

  if (creditOpen) {
    return (
      <CreditNoteView
        job={job}
        docJob={docJob}
        inv={inv}
        contacts={contacts}
        docs={docs}
        onDocs={setDocs}
        invAtt={invAtt}
        onClose={() => {
          setCreditOpen(false);
          onGoDone();
        }}
      />
    );
  }

  return (
    <div className="invgrid ivvg">
      <section className="card njc invc">
        <div className="njch">
          <div>
            <h2 className="ivh2">
              <span>Invoice {inv.invoiceNumber}</span>
              {status}
            </h2>
            <p>
              {L.length} line{L.length === 1 ? '' : 's'}, {gbp(tot)} including VAT. Sent{' '}
              {dmy(inv.sentAt ?? new Date(now).toISOString())}
              {inv.sentTo?.length ? ` to ${inv.sentTo.join(', ')}` : ''}
            </p>
          </div>
          <div className="njbtns">
            <button type="button" className="btn sm" onClick={() => setView({ k: 'inv' })}>
              <Icon name="eye" />
              Preview
            </button>
            <button type="button" className="btn sm" onClick={() => downloadPdf(pdfName, invoicePdf(doc))}>
              <Icon name="down" />
              Download
            </button>
          </div>
        </div>
        <div className="ilc">
          <div className="ilh">
            <b>Invoice lines</b>
          </div>
          <div className="ill">
            {L.map((l) => (
              <div key={l.key} className="ilr sil ro">
                <span className="ild" title={l.description}>
                  {l.description}
                </span>
                <span className="num muted r">
                  {l.qty}
                  {l.unit ? ' ' + l.unit : ''} × {gbp(l.unitPrice)}
                </span>
                <b className="num">{gbp(l.qty * l.unitPrice)}</b>
              </div>
            ))}
          </div>
          <div className="ilt">
            <span className="grow" />
            <span>
              Net <b className="num">{gbp(net)}</b>
            </span>
            <span>
              VAT <b className="num">{gbp(vat)}</b>
            </span>
            <span className="t">
              Total <b className="num">{gbp(tot)}</b>
            </span>
          </div>
        </div>
        <div className="three" style={{ margin: '14px 0' }}>
          <label className="lf">
            <span>Order no.</span>
            <div className="in ro num">{refOf(job.orderRef) || 'None'}</div>
          </label>
          <label className="lf">
            <span>Payment terms</span>
            <div className="in ro">{inv.paymentTerms || '30 days'}</div>
          </label>
          <label className="lf">
            <span>Due date</span>
            <div className={od ? 'in ro num red' : 'in ro num'}>
              {dmy(due)}
              {od ? `, ${-daysTo(due, now)} days overdue` : ''}
            </div>
          </label>
        </div>
        <div className="ivvowed">
          <div className="ivvoh">
            <b>What&apos;s owed</b>
            <span>
              {bal <= 0
                ? fullCredit
                  ? 'Credited in full. Nothing to pay.'
                  : 'Paid in full.'
                : od
                  ? 'Overdue. Chase it or record what has come in.'
                  : 'Record payments here as they arrive.'}
            </span>
          </div>
          <div className="pib">
            <Pil label="Invoice total" value={gbp(tot)} />
            {inv.payments.map((p) => (
              <Pil
                key={p.id}
                label={`Paid ${dmy(p.paidOn)}, ${p.method.toLowerCase()}${p.reference ? ', ref ' + p.reference : ''}`}
                value={'−' + gbp(p.amount)}
                after={
                  <button
                    type="button"
                    className="ivvrm"
                    aria-label="Remove this payment"
                    title="Remove this payment"
                    disabled={removePay.isPending}
                    onClick={() =>
                      removePay.mutate(
                        { id: inv.id, paymentId: p.id },
                        {
                          onSuccess: () => {
                            setPay(null);
                            toast('Payment removed');
                          },
                          onError: (e) => toast(`Couldn't remove the payment: ${e.message}`, { warn: true }),
                        },
                      )
                    }
                  >
                    <Icon name="x" />
                  </button>
                }
              />
            ))}
            {inv.creditNotes.map((c) => (
              <Pil
                key={c.id}
                label={`Credit note ${c.creditNumber}, ${dmy(c.createdAt)}${c.reason ? ': ' + c.reason : ''}`}
                value={'−' + gbp(c.amount)}
                after={
                  <button
                    type="button"
                    className="ivvrm"
                    aria-label={`Open credit note ${c.creditNumber}`}
                    title="Open the credit note"
                    onClick={() => setView({ k: 'cn', c })}
                  >
                    <Icon name="eye" />
                  </button>
                }
              />
            ))}
            <Pil label={bal > 0 ? 'Left to pay' : 'Balance'} value={gbp(bal)} cls={bal > 0 ? 'tot' : 'tot ok'} />
          </div>
          {bal > 0 && (
            <div className="ivvpay" id="ivvPay">
              <label className="lf">
                <span>Amount received</span>
                <span className="rcpre">
                  <i>£</i>
                  <input
                    className="in num"
                    value={payForm.amt}
                    {...inputProps('money')}
                    aria-label="Amount received"
                    onChange={(e) => setPayField('amt', clean('money', e.target.value))}
                  />
                </span>
              </label>
              <label className="lf">
                <span>Date received</span>
                <input
                  type="date"
                  className="in num"
                  value={payForm.d}
                  aria-label="Date received"
                  onChange={(e) => setPayField('d', e.target.value)}
                />
              </label>
              <div className="lf">
                <span>How it was paid</span>
                <Dropdown
                  value={payForm.how}
                  onChange={(v) => setPayField('how', v)}
                  ariaLabel="How it was paid"
                  options={['Bank transfer', 'Card', 'Cheque', 'Cash'].map((v) => ({ value: v, label: v }))}
                />
              </div>
              <label className="lf">
                <span>Reference</span>
                <input
                  className="in"
                  value={payForm.ref}
                  placeholder="Optional"
                  aria-label="Reference"
                  onChange={(e) => setPayField('ref', e.target.value)}
                />
              </label>
              <div className="ivvpb">
                <button type="button" className="btn" onClick={() => setCreditOpen(true)}>
                  <Icon name="doc" />
                  Raise credit note
                </button>
                <button type="button" className="btn go" onClick={recordPayment} disabled={addPay.isPending}>
                  <Icon name="check" />
                  Record payment
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="pofoot">
          {bal > 0 ? null : (
            <>
              <button type="button" className="btn" onClick={() => setCreditOpen(true)}>
                <Icon name="doc" />
                Raise credit note
              </button>
              <button
                type="button"
                className="btn"
                disabled={unpaid.isPending}
                onClick={() =>
                  unpaid.mutate(inv.id, {
                    onSuccess: () => toast('Marked as unpaid'),
                    onError: (e) => toast(`Couldn't mark it unpaid: ${e.message}`, { warn: true }),
                  })
                }
              >
                Mark as unpaid
              </button>
            </>
          )}
          <span className="grow" />
          {bal > 0 && (
            <button type="button" className="btn" onClick={openReminder}>
              <Icon name="mail" />
              Send reminder
            </button>
          )}
          <button type="button" className="btn go" onClick={openResend}>
            <Icon name="mail" />
            Resend invoice
          </button>
        </div>
      </section>
      <DocsCard
        jobId={job.id}
        className="card njc ivvdx"
        note={`Sent when you resend the invoice. ${chosenDocs.length} of ${jobDocs.length} selected, plus the invoice.`}
        locked={[
          { key: 'inv', icon: 'inv', name: pdfName, sub: 'Always attached', onPreview: () => setView({ k: 'inv' }) },
          ...inv.creditNotes.map((c) => ({
            key: `cn${c.id}`,
            icon: 'doc' as const,
            name: `Credit ${c.creditNumber}.pdf`,
            sub: `Raised ${dmy(c.createdAt)}, ${gbp(c.amount)}`,
            onPreview: () => setView({ k: 'cn', c }),
          })),
        ]}
        docs={jobDocs}
        selected={docs}
        onSelect={setDocs}
        onPreview={(d) => setView({ k: 'doc', d })}
      />
      {view?.k === 'inv' && (
        <DocModal title={pdfName} onClose={() => setView(null)}>
          <InvoiceDocument d={doc} />
        </DocModal>
      )}
      {view?.k === 'cn' && (
        <CreditPreview job={docJob} inv={inv} c={view.c} onClose={() => setView(null)} />
      )}
      {view?.k === 'doc' && <JobDocPreview doc={view.d} onClose={() => setView(null)} />}
      {view?.k === 'mail' && <MailCompose {...view.p} />}
    </div>
  );
}

/** A credit note already raised, with Download (the prototype's cnPreview). */
export function CreditPreview({
  job,
  inv,
  c,
  onClose,
}: {
  job: DocJob;
  inv: Pick<Invoice, 'invoiceNumber' | 'sentAt'>;
  c: CreditNote;
  onClose: () => void;
}) {
  const d = creditDoc(job, inv, c);
  return (
    <DocModal
      title={`Credit ${c.creditNumber}.pdf`}
      onClose={onClose}
      extra={
        <button type="button" className="btn" onClick={() => downloadPdf(`Credit ${c.creditNumber}.pdf`, creditNotePdf(d))}>
          <Icon name="down" />
          Download
        </button>
      }
    >
      <CreditNoteDocument c={d} />
    </DocModal>
  );
}
