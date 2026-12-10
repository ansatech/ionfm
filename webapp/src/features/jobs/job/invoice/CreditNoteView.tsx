import { useState } from 'react';
import { Icon } from '../../../../components/ui/Icon';
import { useToast } from '../../../../components/ui/toastContext';
import { clean, firstError, inputProps, type FieldKind } from '../../../../lib/fieldRules';
import { pdfDataUrl } from '../../../../lib/textPdf';
import type { RecordContact } from '../../../clients/clientsApi';
import { CreditNoteDocument, InvoiceDocument } from '../../../invoices/InvoiceDocuments';
import { creditNotePdf, type CreditLine } from '../../../invoices/invoiceDocs';
import { MailCompose, type MailComposeProps } from '../../../mail/MailCompose';
import type { MailAtt } from '../../../mail/mailTypes';
import { fnMails } from '../../../mail/roles';
import { gbp } from '../../jobList';
import type { JobAttachment, JobDetail } from '../jobApi';
import { useEmailCreditNote, useRaiseCreditNote, type Invoice } from './invoiceApi';
import { Ack, DocModal, DocsCard, JobDocPreview } from './InvoiceParts';
import { creditDoc, invoiceDoc, isMoneyDoc, moneyOf, refOf, repAddr, sentLines, type DocJob } from './invoiceMath';

const r2 = (n: number) => Math.round(n * 100) / 100;
type Extra = { d: string; qty: string; amt: string };

const Pil = ({ label, value, cls }: { label: string; value: string; cls?: string }) => (
  <div className={cls ? `pil ${cls}` : 'pil'}>
    <span>{label}</span>
    <b className="num">{value}</b>
  </div>
);

/**
 * Raise a credit note against a sent invoice (the prototype's ivvCnView): tick lines, lower an
 * amount for a part credit, add one-off items, then raise it with or without emailing.
 */
export function CreditNoteView({
  job,
  docJob,
  inv,
  contacts,
  docs,
  onDocs,
  invAtt,
  onClose,
}: {
  job: JobDetail;
  docJob: DocJob;
  inv: Invoice;
  contacts: RecordContact[];
  docs: Set<number>;
  onDocs: (next: Set<number>) => void;
  invAtt: () => MailAtt;
  onClose: () => void;
}) {
  const toast = useToast();
  const raise = useRaiseCreditNote();
  const emailCn = useEmailCreditNote();
  const L = sentLines(inv);
  const { cred, bal } = moneyOf(inv);
  const tot = inv.total;
  const n = inv.creditNotes.length;

  const [sel, setSel] = useState<boolean[]>(() => L.map(() => false));
  const [amt, setAmt] = useState<string[]>(() => L.map((l) => (l.qty * l.unitPrice).toFixed(2)));
  const [extra, setExtra] = useState<Extra[]>([]);
  const [no, setNo] = useState(`CR-${inv.invoiceNumber.replace(/\D/g, '')}${n ? '-' + (n + 1) : ''}`);
  const [reason, setReason] = useState('');
  const [view, setView] = useState<
    { k: 'inv' } | { k: 'draft'; lines: CreditLine[] } | { k: 'doc'; d: JobAttachment } | { k: 'mail'; p: MailComposeProps } | null
  >(null);

  // The prototype's ivvCnSums.
  const lnNet = L.reduce((a, _l, i) => a + (sel[i] ? Math.max(0, +amt[i] || 0) : 0), 0);
  const lnVat = L.reduce((a, l, i) => a + (sel[i] && (l.vatCode || 'std') === 'std' ? Math.max(0, +amt[i] || 0) * 0.2 : 0), 0);
  const xNet = extra.reduce((a, x) => a + Math.max(0, (+x.qty || 0) * (+x.amt || 0)), 0);
  const net = r2(lnNet + xNet);
  const vat = r2(lnVat + xNet * 0.2);
  const ctot = r2(net + vat);
  const after = r2(bal - ctot);
  const full = ctot >= tot - cred - 0.005;

  /** The prototype's ivvCnBuild: the credited lines, or a message saying what is wrong. */
  const build = (): CreditLine[] | string => {
    const bad = firstError([
      ...L.flatMap((l, i): [string, FieldKind, string][] => (sel[i] ? [[`The credit for ${l.description}`, 'money', amt[i]]] : [])),
      ...extra.flatMap((x): [string, FieldKind, string][] => [
        ['Quantity', 'decimal', x.qty],
        ['Amount each', 'money', x.amt],
      ]),
    ]);
    if (bad) return bad;
    if (!(ctot > 0)) return 'Tick a line or add a one-off item to credit';
    const over = L.find((l, i) => sel[i] && (+amt[i] || 0) > l.qty * l.unitPrice + 0.005);
    if (over) return `The credit for ${over.description} is more than was invoiced`;
    if (extra.some((x) => (+x.qty || 0) * (+x.amt || 0) > 0 && !x.d.trim())) return 'Give each one-off item a description';
    if (ctot > tot - cred + 0.005) return 'The credit is more than is left on the invoice';
    const lines: CreditLine[] = [];
    L.forEach((l, i) => {
      const a = +amt[i] || 0;
      if (!sel[i] || a <= 0) return;
      const whole = Math.abs(a - l.qty * l.unitPrice) < 0.005;
      lines.push({ d: l.description, amt: r2(a), full: whole, qty: whole ? l.qty : null, u: whole ? l.unitPrice : null });
    });
    extra
      .filter((x) => (+x.qty || 0) * (+x.amt || 0) > 0)
      .forEach((x) => lines.push({ d: x.d.trim(), amt: r2(+x.qty * +x.amt), qty: +x.qty, u: +x.amt, extra: true, full: true }));
    return lines;
  };

  const draftDoc = (lines: CreditLine[], createdAt = new Date().toISOString()) =>
    creditDoc(docJob, inv, {
      creditNumber: no.trim() || 'CN',
      amount: ctot,
      net,
      vat,
      reason: reason.trim(),
      linesJson: lines,
      createdAt,
    });

  const preview = () => {
    const lines = build();
    if (typeof lines === 'string') return toast(lines, { warn: true });
    setView({ k: 'draft', lines });
  };

  const go = (send: boolean) => {
    const lines = build();
    if (typeof lines === 'string') return toast(lines, { warn: true });
    const d = draftDoc(lines);
    const cnNo = d.creditNumber;
    raise.mutate(
      { id: inv.id, credit: { creditNumber: cnNo, reason: d.why, lines, net, vat, pdfDataUrl: pdfDataUrl(creditNotePdf(d)) } },
      {
        onSuccess: ({ creditNote }) => {
          if (!send) {
            toast(`Credit note ${cnNo} raised and added to the job documents`);
            return onClose();
          }
          toast(`Credit note ${cnNo} raised`);
          const balAfter = Math.max(0, after);
          const jobDocs = (job.attachments ?? []).filter((x) => !isMoneyDoc(x) && docs.has(x.id));
          setView({
            k: 'mail',
            p: {
              title: 'Send credit note',
              fn: 'Invoices',
              keepTo: !!inv.sentTo?.length,
              contacts,
              to: (inv.sentTo?.length ? inv.sentTo : fnMails(contacts, 'Invoices', [job.client.invoiceEmail])).join(', '),
              subject: `Credit note ${cnNo} against invoice ${inv.invoiceNumber}, ${repAddr(docJob.site)}`,
              atts: [
                {
                  name: `Credit ${cnNo}.pdf`,
                  dataUrl: pdfDataUrl(creditNotePdf(d)),
                  preview: () => <CreditNoteDocument c={d} />,
                },
                invAtt(),
                ...jobDocs.map((x) => ({ name: x.filename, jobAttachmentId: x.id })),
              ],
              body: `Hi,\n\nPlease find attached credit note ${cnNo} for ${gbp(ctot)} including VAT. It is a ${full ? 'full' : 'part'} credit against our invoice ${inv.invoiceNumber} for ${gbp(tot)}${refOf(job.orderRef) ? ', order no. ' + refOf(job.orderRef) : ''}.\n\nWhat has been credited:\n${lines.map((l) => `• ${l.d}: ${gbp(l.amt)}${l.full ? '' : ' (part)'}`).join('\n')}\n\nReason: ${d.why}\n\n${balAfter > 0 ? `The amount now owed on invoice ${inv.invoiceNumber} is ${gbp(balAfter)}.` : after < -0.005 ? `This leaves ${gbp(Math.abs(after))} to refund, which we will arrange.` : `Nothing further is owed on invoice ${inv.invoiceNumber}.`}\n\nThe original invoice is attached for reference.\n\nThanks,`,
              onSend: async (email) => {
                await emailCn.mutateAsync({ id: inv.id, creditNoteId: creditNote.id, email });
                toast(`Email sent to ${email.to.join(', ')}`);
              },
              onClose: () => {
                setView(null);
                onClose();
              },
            },
          });
        },
        onError: (e) => toast(`Couldn't raise the credit note: ${e.message}`, { warn: true }),
      },
    );
  };

  const setAt = <T,>(arr: T[], i: number, v: T) => arr.map((x, k) => (k === i ? v : x));
  const setX = (i: number, k: keyof Extra, v: string) => setExtra(setAt(extra, i, { ...extra[i], [k]: v }));
  const addExtra = () => {
    setExtra([...extra, { d: '', qty: '1', amt: '' }]);
    setTimeout(() => {
      const a = document.querySelectorAll<HTMLInputElement>('.ivxl > .in:first-child');
      a[a.length - 1]?.focus();
    }, 30);
  };
  const jobDocs = (job.attachments ?? []).filter((d) => !isMoneyDoc(d));
  const invDoc = invoiceDoc(docJob, inv, L);

  return (
    <div className="invgrid ivvg">
      <section className="card njc invc ivvc">
        <div className="njch">
          <div>
            <h2>Credit note against invoice {inv.invoiceNumber}</h2>
            <p>
              Tick the lines to credit and lower an amount for a part credit. Use a one-off item for anything that is not
              a line on the invoice.
            </p>
          </div>
          <div className="njbtns">
            <button type="button" className="btn sm" onClick={preview}>
              <Icon name="eye" />
              Preview
            </button>
          </div>
        </div>
        <div className="ilc">
          <div className="ilh">
            <b>Lines on the invoice</b>
            <span className="grow" />
            <button type="button" className="btn sm" onClick={() => setSel(L.map(() => true))}>
              Credit everything
            </button>
            <button type="button" className="btn sm" onClick={() => setSel(L.map(() => false))}>
              Clear
            </button>
          </div>
          <div className="ill">
            {L.map((l, i) => (
              <div key={l.key} className={sel[i] ? 'ilr sil ivcl' : 'ilr sil ivcl off'}>
                <Ack checked={sel[i]} label={`Credit ${l.description}`} onChange={(v) => setSel(setAt(sel, i, v))} />
                <span className="ild" title={l.description}>
                  {l.description}
                  <small>
                    Invoiced {l.qty} × {gbp(l.unitPrice)} = {gbp(l.qty * l.unitPrice)}
                  </small>
                </span>
                <span className="muted sm">Credit</span>
                <span className="rcpre c">
                  <i>£</i>
                  <input
                    className="in num"
                    value={amt[i]}
                    {...inputProps('money')}
                    disabled={!sel[i]}
                    aria-label={`Amount to credit for ${l.description}`}
                    onChange={(e) => setAmt(setAt(amt, i, clean('money', e.target.value)))}
                  />
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="ilc" style={{ marginTop: 12 }}>
          <div className="ilh">
            <b>One-off items</b>
            <span className="muted sm">A goodwill credit or anything not on the invoice. Amounts before VAT.</span>
            <span className="grow" />
            <button type="button" className="btn sm" onClick={addExtra}>
              <Icon name="plus" />
              Add one-off item
            </button>
          </div>
          {extra.length > 0 && (
            <div className="ill">
              {extra.map((x, i) => (
                <div key={i} className="ilr sil ivxl">
                  <input
                    className="in"
                    value={x.d}
                    placeholder="Description, such as goodwill credit"
                    aria-label="Description"
                    onChange={(e) => setX(i, 'd', e.target.value)}
                  />
                  <input
                    className="in num q"
                    value={x.qty}
                    {...inputProps('decimal')}
                    aria-label="Quantity"
                    onChange={(e) => setX(i, 'qty', clean('decimal', e.target.value))}
                  />
                  <span className="muted">×</span>
                  <span className="rcpre c">
                    <i>£</i>
                    <input
                      className="in num"
                      value={x.amt}
                      {...inputProps('money')}
                      placeholder="0.00"
                      aria-label="Amount each"
                      onChange={(e) => setX(i, 'amt', clean('money', e.target.value))}
                    />
                  </span>
                  <button
                    type="button"
                    className="circ sm"
                    aria-label="Remove this item"
                    onClick={() => setExtra(extra.filter((_, k) => k !== i))}
                  >
                    <Icon name="x" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="silsum">
          <div className="pib" id="ivvCnTot">
            <Pil label="Credit, before VAT" value={gbp(net)} />
            <Pil label="VAT" value={gbp(vat)} />
            <Pil label="Credit note total" value={'−' + gbp(ctot)} cls="tot" />
            <Pil label="Owed on the invoice now" value={gbp(bal)} />
            <Pil
              label={after < -0.005 ? 'Refund due to the client' : 'Owed after this credit'}
              value={gbp(Math.abs(after))}
              cls={after < -0.005 ? 'warn' : Math.abs(after) < 0.005 ? 'ok' : undefined}
            />
          </div>
        </div>
        <div className="ivvf2">
          <label className="lf">
            <span>Credit note no.</span>
            <input className="in num" value={no} onChange={(e) => setNo(e.target.value)} />
            <button type="button" className="btn sm ivcnpv" onClick={preview}>
              <Icon name="eye" />
              Preview credit
            </button>
          </label>
          <label className="lf">
            <span>Reason, shown on the credit note</span>
            <input
              className="in"
              value={reason}
              placeholder="Such as: labour charged twice, or works not completed"
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        </div>
        <div className="pofoot">
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn" disabled={raise.isPending} onClick={() => go(false)}>
            <Icon name="check" />
            Raise without emailing
          </button>
          <button type="button" className="btn go" disabled={raise.isPending} onClick={() => go(true)}>
            <Icon name="mail" />
            Raise and email credit note
          </button>
        </div>
      </section>
      <DocsCard
        jobId={job.id}
        className="card njc ivvdx"
        note={`Sent when you resend the invoice. ${jobDocs.filter((d) => docs.has(d.id)).length} of ${jobDocs.length} selected, plus the invoice.`}
        locked={[
          {
            key: 'inv',
            icon: 'inv',
            name: `Invoice ${inv.invoiceNumber}.pdf`,
            sub: 'Always attached',
            onPreview: () => setView({ k: 'inv' }),
          },
        ]}
        docs={jobDocs}
        selected={docs}
        onSelect={onDocs}
        onPreview={(d) => setView({ k: 'doc', d })}
      />
      {view?.k === 'inv' && (
        <DocModal title={`Invoice ${inv.invoiceNumber}.pdf`} onClose={() => setView(null)}>
          <InvoiceDocument d={invDoc} />
        </DocModal>
      )}
      {view?.k === 'draft' && (
        <DocModal title={`Credit ${no.trim() || 'CN'}.pdf, not raised yet`} onClose={() => setView(null)}>
          <CreditNoteDocument c={draftDoc(view.lines)} />
        </DocModal>
      )}
      {view?.k === 'doc' && <JobDocPreview doc={view.d} onClose={() => setView(null)} />}
      {view?.k === 'mail' && <MailCompose {...view.p} />}
    </div>
  );
}
