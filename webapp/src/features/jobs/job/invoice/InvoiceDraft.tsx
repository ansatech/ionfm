import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { mockInvoices } from '../../../../mock/invoiceMock';
import { Dropdown } from '../../../../components/ui/Dropdown';
import { Icon } from '../../../../components/ui/Icon';
import { Modal } from '../../../../components/ui/Modal';
import { PopoverMenu } from '../../../../components/ui/PopoverMenu';
import { useToast } from '../../../../components/ui/toastContext';
import { useNow } from '../../../../hooks/useNow';
import { downloadPdf, pdfDataUrl } from '../../../../lib/textPdf';
import { useContacts } from '../../../clients/clientsApi';
import { InvoiceDocument } from '../../../invoices/InvoiceDocuments';
import { docTotals, invoicePdf } from '../../../invoices/invoiceDocs';
import { Signature } from '../../../mail/Signature';
import { fnMails, roleWho } from '../../../mail/roles';
import { dmy, gbp } from '../../jobList';
import type { VatCode } from '../costs/costApi';
import { useUpdateCostLines } from '../costs/costApi';
import { VAT_LONG, VAT_SHORT } from '../costs/costMath';
import { useUpdateJob, type JobAttachment, type JobDetail } from '../jobApi';
import { useMarkSent, useSendInvoice, useUpdateDraft, type Invoice } from './invoiceApi';
import { DocModal, DocsCard, JobDocPreview } from './InvoiceParts';
import {
  TERMS,
  VAT_CHOICES,
  buildLines,
  dueFrom,
  invoiceDoc,
  kindsOf,
  mockJobOf,
  refOf,
  type DocJob,
  type DraftLine,
} from './invoiceMath';

type Field = 'to' | 'cc' | 'bcc';
const LABEL: Record<Field, string> = { to: 'To', cc: 'Cc', bcc: 'Bcc' };
const EMAIL = /^\S+@\S+\.\S+$/;

const chevron = (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/** The draft invoice: lines, who it goes to, the message, then Send or Mark as sent. */
export function InvoiceDraft({ job, docJob, inv }: { job: JobDetail; docJob: DocJob; inv: Invoice }) {
  const toast = useToast();
  const now = useNow(60_000);
  const contacts = useContacts('client', job.client.id).data ?? [];
  const updateDraft = useUpdateDraft();
  const updateJob = useUpdateJob();
  const updateCosts = useUpdateCostLines(job.id);
  const send = useSendInvoice();
  const markSent = useMarkSent();

  const ref = refOf(job.orderRef);
  const site = docJob.site;
  // The prototype's invInit.
  const [toEdit, setTo] = useState<string[] | null>(null);
  const to = toEdit ?? fnMails(contacts, 'Invoices', [job.client.invoiceEmail]);
  const [cc, setCc] = useState<string[]>([]);
  const [bcc, setBcc] = useState<string[]>([]);
  const [terms, setTerms] = useState(inv.paymentTerms || `${job.client.paymentTermsDays ?? 30} days`);
  const [subject, setSubject] = useState(`Invoice ${inv.invoiceNumber}, ${ref ? ref + ', ' : ''}${site.name}`);
  const [body, setBody] = useState(
    `Hi,\n\nPlease find attached invoice ${inv.invoiceNumber} for the works at ${site.name}${ref ? `, order no. ${ref}` : ''}.\n\nPayment terms are ${terms}. Let me know if you have any questions.\n\nThanks,\n\nION Group`,
  );
  const [addTo, setAddTo] = useState<Field>('cc');
  const [docs, setDocs] = useState<Set<number>>(new Set());
  const [layout, setLayout] = useState(inv.layout ?? 'item');
  const [order, setOrder] = useState<{ item: string[] | null; sum: string[] | null }>({
    item: inv.layout === 'sum' ? null : inv.lineOrder,
    sum: inv.layout === 'sum' ? inv.lineOrder : null,
  });
  const [dialog, setDialog] = useState<'preview' | 'mark' | null>(null);
  const [docPv, setDocPv] = useState<JobAttachment | null>(null);
  const [how, setHow] = useState('');
  const pending = useRef<Record<Field, HTMLInputElement | null>>({ to: null, cc: null, bcc: null });

  const lines = buildLines(job.costLines ?? [], layout, order[layout]);
  // The Invoices list shows a draft's lines and job details as they are now.
  const mockJob = mockJobOf(job);
  const linesKey = JSON.stringify([lines, mockJob]);
  useEffect(() => {
    const [l, j] = JSON.parse(linesKey) as [typeof lines, typeof mockJob];
    mockInvoices.syncDraft(inv.id, j, l);
  }, [inv.id, linesKey]);
  const { net, vat, total } = docTotals(lines);
  const doc = () => invoiceDoc(docJob, inv, lines, { terms, now });
  const pdfName = `Invoice ${inv.invoiceNumber}.pdf`;
  const jobDocs = job.attachments ?? [];
  const busy = send.isPending || markSent.isPending;

  const lists: Record<Field, [string[], (v: string[]) => void]> = { to: [to, setTo], cc: [cc, setCc], bcc: [bcc, setBcc] };
  const add = (f: Field, raw: string) => {
    const v = raw.trim().replace(/[,;]$/, '');
    if (!v) return true;
    if (!EMAIL.test(v)) {
      toast('Check the email address', { warn: true });
      return false;
    }
    const [list, set] = lists[f];
    if (!list.includes(v)) set([...list, v]);
    return true;
  };
  const remove = (f: Field, v: string) => {
    const [list, set] = lists[f];
    set(list.filter((x) => x !== v));
  };
  /** The lists with any address typed but not yet added, or null when one is not an email. */
  const flush = () => {
    const out = { to: [...to], cc: [...cc], bcc: [...bcc] };
    for (const f of ['to', 'cc', 'bcc'] as Field[]) {
      const el = pending.current[f];
      const v = el?.value.trim().replace(/[,;]$/, '');
      if (!el || !v) continue;
      if (!add(f, v)) return null;
      el.value = '';
      if (!out[f].includes(v)) out[f].push(v);
    }
    return out;
  };

  const w = roleWho(contacts, 'Invoices');
  const rord = (c: (typeof contacts)[number]) => (c === w.main ? 0 : w.others.includes(c) ? 1 : 3);
  const rtag = (c: (typeof contacts)[number]) =>
    c === w.main ? 'Main for invoices' : w.others.includes(c) ? 'Also invoices' : (c.role ?? '');
  const used = [...to, ...cc, ...bcc];
  const quick = contacts.filter((c) => c.email && !used.includes(c.email)).sort((a, b) => rord(a) - rord(b));

  const setLayoutTo = (k: 'item' | 'sum') => {
    if (k === layout) return;
    setLayout(k);
    updateDraft.mutate({ id: inv.id, patch: { layout: k } });
  };
  const reorder = (from: string, onto: string) => {
    const keys = lines.map((l) => l.key);
    const i = keys.indexOf(from);
    const j = keys.indexOf(onto);
    if (i < 0 || j < 0 || i === j) return;
    keys.splice(i, 1);
    keys.splice(keys.indexOf(onto) + (i <= j ? 1 : 0), 0, from);
    setOrder((o) => ({ ...o, [layout]: keys }));
    updateDraft.mutate({ id: inv.id, patch: { lineOrder: keys } });
  };
  const setVat = (l: DraftLine | 'all', code: VatCode) => {
    const all = job.costLines ?? [];
    const ids =
      l === 'all'
        ? all.map((c) => c.id)
        : l.key.startsWith('sum:')
          ? all
              .filter((c) => c.billable && kindsOf(l.group).includes(c.kind) && (c.vatCode || 'std') === l.vatCode)
              .map((c) => c.id)
          : [Number(l.key)];
    updateCosts.mutate(
      ids.map((id) => ({ id, patch: { vatCode: code } })),
      { onError: (e) => toast(`Couldn't change the VAT: ${e.message}`, { warn: true }) },
    );
  };

  const changeOrderRef = (v: string) => {
    const next = v.trim();
    if (next === ref) return;
    updateJob.mutate(
      { id: job.id, patch: { orderRef: next || null } },
      { onError: (e) => toast(`Couldn't change the order no.: ${e.message}`, { warn: true }) },
    );
  };

  const doSend = () => {
    const all = flush();
    if (!all) return;
    const list = all.to;
    if (!list.length) return toast('Add who the invoice goes to', { warn: true });
    if (!lines.length) return toast('There are no billable costs to invoice', { warn: true });
    send.mutate(
      {
        id: inv.id,
        jobId: job.id,
        lines,
        paymentTerms: terms,
        docNames: jobDocs.filter((d) => docs.has(d.id)).map((d) => d.filename),
        email: {
          to: list,
          ...(all.cc.length ? { cc: all.cc } : {}),
          ...(all.bcc.length ? { bcc: all.bcc } : {}),
          subject,
          body,
          attachments: [{ name: pdfName, dataUrl: pdfDataUrl(invoicePdf(doc())) }],
          jobAttachmentIds: [...docs],
        },
      },
      {
        onSuccess: () => toast(`Invoice emailed to ${list.join(', ')} and synced to QuickBooks`),
        onError: (e) => toast(`Couldn't send the invoice: ${e.message}`, { warn: true }),
      },
    );
  };

  const doMark = () => {
    if (!lines.length) return toast('There are no billable costs to invoice', { warn: true });
    markSent.mutate(
      { id: inv.id, jobId: job.id, lines, paymentTerms: terms, how: how.trim() || undefined },
      {
        onSuccess: () => {
          setDialog(null);
          toast('Marked as sent and synced to QuickBooks');
        },
        onError: (e) => toast(`Couldn't mark it as sent: ${e.message}`, { warn: true }),
      },
    );
  };

  return (
    <div className="invgrid">
      <section className="card njc invc">
        <div className="njch">
          <div>
            <h2>Invoice {inv.invoiceNumber}</h2>
            <p>
              {lines.length} line{lines.length !== 1 ? 's' : ''}, {gbp(total)} including VAT
            </p>
          </div>
          <div className="njbtns">
            <button type="button" className="btn sm" onClick={() => setDialog('preview')}>
              <Icon name="eye" />
              Preview
            </button>
            <button type="button" className="btn sm" onClick={() => downloadPdf(pdfName, invoicePdf(doc()))}>
              <Icon name="down" />
              Download
            </button>
          </div>
        </div>
        <LinesCard lines={lines} layout={layout} onLayout={setLayoutTo} onReorder={reorder} onVat={setVat} net={net} vat={vat} />
        <div className="emailbox">
          {(['to', 'cc', 'bcc'] as Field[]).map((f) => (
            <div key={f} className="erow">
              <span className="el">{LABEL[f]}</span>
              <div className="evals">
                {lists[f][0].map((e) => (
                  <span key={e} className="echip">
                    {e}
                    <button type="button" aria-label={`Remove ${e}`} onClick={() => remove(f, e)}>
                      <Icon name="x" />
                    </button>
                  </span>
                ))}
                <input
                  ref={(el) => {
                    pending.current[f] = el;
                  }}
                  className="ein"
                  aria-label={LABEL[f]}
                  placeholder={lists[f][0].length ? '' : 'Add email'}
                  onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                    if (e.key === 'Enter' || e.key === ',' || e.key === ';') {
                      e.preventDefault();
                      if (add(f, e.currentTarget.value)) e.currentTarget.value = '';
                    }
                  }}
                  onBlur={(e) => {
                    if (e.currentTarget.value.trim() && add(f, e.currentTarget.value)) e.currentTarget.value = '';
                  }}
                />
              </div>
            </div>
          ))}
          {quick.length > 0 && (
            <div className="equick">
              <small>Tap to add</small>
              {quick.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.email!}
                  onClick={() => {
                    const [list, set] = lists[addTo];
                    set([...list, c.email!]);
                  }}
                >
                  <Icon name="plus" />
                  {c.name} <span>{rtag(c)}</span>
                </button>
              ))}
              <span className="eto">
                add as{' '}
                {(['cc', 'bcc', 'to'] as Field[]).map((f) => (
                  <button key={f} type="button" className={addTo === f ? 'on' : undefined} onClick={() => setAddTo(f)}>
                    {LABEL[f]}
                  </button>
                ))}
              </span>
            </div>
          )}
          <div className="erow">
            <span className="el">Subject</span>
            <input className="ein w" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />
          </div>
        </div>
        <div className="three" style={{ margin: '12px 0' }}>
          <label className="lf">
            <span>Order no.</span>
            <input
              key={ref}
              className="in num"
              defaultValue={ref}
              placeholder="Client order or PO number"
              aria-label="Order no."
              onBlur={(e) => changeOrderRef(e.target.value)}
            />
          </label>
          <div className="lf">
            <span>
              Payment terms <small>From the client</small>
            </span>
            <Dropdown
              value={terms}
              onChange={setTerms}
              ariaLabel="Payment terms"
              options={(TERMS.includes(terms) ? TERMS : [terms, ...TERMS]).map((t) => ({ value: t, label: t }))}
            />
          </div>
          <label className="lf">
            <span>Due date</span>
            <div className="in ro">{dmy(dueFrom(now, terms).toISOString())}</div>
          </label>
        </div>
        <textarea
          className="in etabody"
          rows={9}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          aria-label="Message"
        />
        <Signature from={null} />
        <p className="qbn" style={{ margin: '12px 0 0' }}>
          <Icon name="inv" />
          Sending or marking as sent also syncs the invoice to QuickBooks.
        </p>
        <div className="pofoot">
          <span className="grow" />
          <button type="button" className="btn" onClick={() => setDialog('preview')}>
            <Icon name="eye" />
            Preview invoice
          </button>
          <button type="button" className="btn" onClick={() => setDialog('mark')} disabled={busy}>
            <Icon name="check" />
            Mark as sent
          </button>
          <button type="button" className="btn go" onClick={doSend} disabled={busy}>
            <Icon name="mail" />
            {send.isPending ? 'Sending…' : 'Send invoice'}
          </button>
        </div>
      </section>
      <DocsCard
        jobId={job.id}
        className="card njc"
        note={`${[...docs].filter((id) => jobDocs.some((d) => d.id === id)).length} of ${jobDocs.length} selected, plus the invoice PDF.`}
        selectAll
        locked={[
          { key: 'inv', icon: 'inv', name: pdfName, sub: 'Always attached', onPreview: () => setDialog('preview') },
        ]}
        docs={jobDocs}
        selected={docs}
        onSelect={setDocs}
        onPreview={setDocPv}
      />
      {dialog === 'preview' && (
        <DocModal title={pdfName} onClose={() => setDialog(null)}>
          <InvoiceDocument d={doc()} />
        </DocModal>
      )}
      {dialog === 'mark' && (
        <Modal
          open
          title="Mark as sent without emailing?"
          onClose={() => setDialog(null)}
          className="delm"
          bodyClass="ahb"
          footer={
            <>
              <span className="grow" />
              <button type="button" className="btn" onClick={() => setDialog(null)} disabled={markSent.isPending}>
                Cancel
              </button>
              <button type="button" className="btn go" onClick={doMark} disabled={markSent.isPending}>
                <Icon name="check" />
                Mark as sent
              </button>
            </>
          }
        >
          <p style={{ margin: '0 0 10px' }}>
            Use this when the invoice goes through a client portal. It still syncs to QuickBooks and the job moves to
            Invoiced.
          </p>
          <label className="lf">
            <span>
              How was it sent? <small>Optional</small>
            </span>
            <input
              className="in"
              value={how}
              onChange={(e) => setHow(e.target.value)}
              placeholder="e.g. uploaded to the client portal"
              aria-label="How was it sent?"
            />
          </label>
        </Modal>
      )}
      {docPv && <JobDocPreview doc={docPv} onClose={() => setDocPv(null)} />}
    </div>
  );
}

/** Invoice lines (the prototype's invLinesCard): itemised or summary, drag to reorder, VAT per line. */
function LinesCard({
  lines,
  layout,
  onLayout,
  onReorder,
  onVat,
  net,
  vat,
}: {
  lines: DraftLine[];
  layout: 'item' | 'sum';
  onLayout: (k: 'item' | 'sum') => void;
  onReorder: (from: string, onto: string) => void;
  onVat: (l: DraftLine | 'all', code: VatCode) => void;
  net: number;
  vat: number;
}) {
  const [drag, setDrag] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ el: HTMLElement; line: DraftLine | 'all' } | null>(null);
  // The line's button the VAT menu opens from, in the shape PopoverMenu takes.
  const anchor = useMemo(() => ({ current: menu?.el ?? null }), [menu]);
  return (
    <div className="ilc">
      <div className="ilh">
        <b>Invoice lines</b>
        <div className="seg sm">
          {(
            [
              ['item', 'Itemised'],
              ['sum', 'Summary'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" className={layout === k ? 'on' : undefined} onClick={() => onLayout(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="ill">
        {lines.length ? (
          lines.map((l) => (
            <div
              key={l.key}
              className={drag === l.key ? 'ilr drag' : 'ilr'}
              draggable
              data-ikey={l.key}
              onDragStart={(e) => {
                setDrag(l.key);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', l.key);
              }}
              onDragOver={(e) => {
                if (drag) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (drag && drag !== l.key) onReorder(drag, l.key);
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
            >
              <span className="grip" title="Drag to reorder">
                ⋮⋮
              </span>
              <span className="ild" title={l.description}>
                {l.description}
              </span>
              <span className="num muted r">
                {l.qty}
                {l.unit ? ' ' + l.unit : ''} × {gbp(l.unitPrice)}
              </span>
              <button
                type="button"
                className={`vatb ${l.vatCode}`}
                title={VAT_LONG[l.vatCode]}
                onClick={(e) => setMenu({ el: e.currentTarget, line: l })}
              >
                {VAT_SHORT[l.vatCode]}
                {chevron}
              </button>
              <b className="num">{gbp(l.qty * l.unitPrice)}</b>
            </div>
          ))
        ) : (
          <div className="muted sm" style={{ padding: 12 }}>
            No billable lines yet.
          </div>
        )}
      </div>
      <div className="ilt">
        <button type="button" className="vatb" onClick={(e) => setMenu({ el: e.currentTarget, line: 'all' })}>
          VAT on all lines
          {chevron}
        </button>
        <span className="grow" />
        <span>
          Net <b className="num">{gbp(net)}</b>
        </span>
        <span>
          VAT <b className="num">{gbp(vat)}</b>
        </span>
        <span className="t">
          Total <b className="num">{gbp(net + vat)}</b>
        </span>
      </div>
      {lines.some((l) => l.vatCode === 'drc') && (
        <small className="muted">Reverse charge lines show the customer-accounts-for-VAT note on the invoice.</small>
      )}
      <PopoverMenu
        anchorRef={anchor}
        open={!!menu}
        onClose={() => setMenu(null)}
        items={VAT_CHOICES.map(([code, label]) => ({
          key: code,
          content: label,
          onSelect: () => {
            if (menu) onVat(menu.line, code);
            setMenu(null);
          },
        }))}
      />
    </div>
  );
}
