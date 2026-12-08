import { useState, type ReactNode } from 'react';
import { Dropdown } from '../../../../components/ui/Dropdown';
import { Icon } from '../../../../components/ui/Icon';
import { useToast } from '../../../../components/ui/toastContext';
import { useNow } from '../../../../hooks/useNow';
import { dmy, gbp } from '../../jobList';
import type { VatCode } from '../costs/costApi';
import { VAT_LONG, VAT_SHORT } from '../costs/costMath';
import type { JobDetail } from '../jobApi';
import { useCreateInvoiceFromJob, useUpdateInvoice, type Invoice, type InvoiceStatus } from './invoiceApi';
import { TERMS, dueFrom, previewLines, totalsOf } from './invoiceMath';

const STATUS: Record<InvoiceStatus, { label: string; c: [string, string, string] }> = {
  DRAFT: { label: 'Draft', c: ['#9AA19A', '#EFF0EE', '#4C514B'] },
  SENT: { label: 'Sent', c: ['#E39B2D', '#FFF2DD', '#8A5208'] },
  PARTIAL: { label: 'Part paid', c: ['#7A62C2', '#EFEBFA', '#4B3A8C'] },
  PAID: { label: 'Paid', c: ['#2E9A5B', '#E3F4EA', '#1C6B3D'] },
  OVERDUE: { label: 'Overdue', c: ['#D64545', '#FCEBEA', '#A92F2F'] },
  CREDITED: { label: 'Credited', c: ['#545454', '#ECEEEB', '#2F3133'] },
  VOID: { label: 'Void', c: ['#C3C7BF', '#F3F4F1', '#74786F'] },
};

function StatusChip({ status }: { status: InvoiceStatus }) {
  const m = STATUS[status] ?? STATUS.DRAFT;
  return (
    <span className="och" style={{ background: m.c[1], color: m.c[2] }}>
      <i style={{ background: m.c[0] }} />
      {m.label}
    </span>
  );
}

type Row = { key: string; description: string; qty: number; unitPrice: number; vatCode: VatCode };

/** Invoice lines and totals, in the prototype's `.ilc` layout. */
function LinesBox({ rows, head }: { rows: Row[]; head?: ReactNode }) {
  const t = totalsOf(rows);
  return (
    <div className="ilc">
      <div className="ilh">
        <b>Invoice lines</b>
        {head}
      </div>
      <div className="ill">
        {rows.length ? (
          rows.map((l) => (
            <div className="ilr nodrag" key={l.key}>
              <span className="ild" title={l.description}>
                {l.description}
              </span>
              <span className="num muted r">
                {l.qty} × {gbp(l.unitPrice)}
              </span>
              <span className={`vatb ${l.vatCode}`} title={VAT_LONG[l.vatCode]}>
                {VAT_SHORT[l.vatCode]}
              </span>
              <b className="num">{gbp(l.qty * l.unitPrice)}</b>
            </div>
          ))
        ) : (
          <div className="muted sm" style={{ padding: 12 }}>
            No billable lines yet. Add them on the Costs tab.
          </div>
        )}
      </div>
      <div className="ilt">
        <span className="grow" />
        <span>
          Net <b className="num">{gbp(t.net)}</b>
        </span>
        <span>
          VAT <b className="num">{gbp(t.vat)}</b>
        </span>
        <span className="t">
          Total <b className="num">{gbp(t.total)}</b>
        </span>
      </div>
      {t.hasDrc && (
        <small className="muted">Reverse charge lines show the customer-accounts-for-VAT note on the invoice.</small>
      )}
    </div>
  );
}

const termsOptions = (current: string) =>
  (TERMS.includes(current) ? TERMS : [current, ...TERMS]).map((t) => ({ value: t, label: t }));

const notPorted = (
  <p className="qbn" style={{ margin: '12px 0 0' }}>
    <Icon name="inv" />
    Emailing the invoice, its PDF and the QuickBooks sync are being moved over next. For now, send it from QuickBooks
    and mark it as sent here.
  </p>
);

function NewInvoice({ job, voided, onBack }: { job: JobDetail; voided: Invoice[]; onBack: () => void }) {
  const toast = useToast();
  const create = useCreateInvoiceFromJob(job.id);
  const [summarise, setSummarise] = useState(false);
  const now = useNow(60_000);
  const [terms, setTerms] = useState(`${job.client.paymentTermsDays ?? 30} days`);
  const rows = previewLines(job.costLines ?? [], summarise);
  const t = totalsOf(rows);
  const orderRef = job.orderRef && job.orderRef !== 'None' ? job.orderRef : '';

  const submit = () => {
    if (!rows.length) return toast('There are no billable costs to invoice', { warn: true });
    create.mutate(
      { summarise, paymentTerms: terms },
      {
        onSuccess: (inv) => toast(`Invoice ${inv.invoiceNumber} drafted`),
        onError: (e) => toast(`Couldn't create the invoice: ${e.message}`, { warn: true }),
      },
    );
  };

  return (
    <section className="card njc invc">
      <div className="njch">
        <div>
          <h2>New invoice</h2>
          <p>
            {rows.length} line{rows.length === 1 ? '' : 's'}, {gbp(t.total)} including VAT
            {voided.length ? `. Replaces ${voided.map((v) => v.invoiceNumber).join(', ')} (void)` : ''}
          </p>
        </div>
      </div>
      <LinesBox
        rows={rows}
        head={
          <div className="seg sm" role="radiogroup" aria-label="Invoice layout">
            {(
              [
                [false, 'Itemised'],
                [true, 'Summary'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={summarise === k}
                className={summarise === k ? 'on' : undefined}
                onClick={() => setSummarise(k)}
              >
                {l}
              </button>
            ))}
          </div>
        }
      />
      <div className="three" style={{ margin: '12px 0' }}>
        <label className="lf">
          <span>
            Order no. <small>Change it at the top of the job</small>
          </span>
          <div className="in ro num">{orderRef || 'None'}</div>
        </label>
        <div className="lf">
          <span>
            Payment terms <small>From the client</small>
          </span>
          <Dropdown value={terms} onChange={setTerms} options={termsOptions(terms)} ariaLabel="Payment terms" />
        </div>
        <label className="lf">
          <span>Due date</span>
          <div className="in ro">{dmy(dueFrom(now, terms).toISOString())}</div>
        </label>
      </div>
      {!orderRef && (
        <p className="njsub" style={{ margin: '0 0 8px' }}>
          No client order number on this job. Many clients won&apos;t pay without one.
        </p>
      )}
      <div className="pofoot">
        <button type="button" className="btn" onClick={onBack} disabled={create.isPending}>
          Back to costs
        </button>
        <span className="grow" />
        <button type="button" className="btn go" onClick={submit} disabled={create.isPending || !rows.length}>
          <Icon name="inv" />
          {create.isPending ? 'Creating…' : 'Create invoice'}
        </button>
      </div>
    </section>
  );
}

function InvoiceView({ inv }: { inv: Invoice }) {
  const toast = useToast();
  const update = useUpdateInvoice();
  const set = (patch: { status?: InvoiceStatus; paymentTerms?: string }, done: string) =>
    update.mutate(
      { id: inv.id, patch },
      {
        onSuccess: () => toast(done),
        onError: (e) => toast(`Couldn't update ${inv.invoiceNumber}: ${e.message}`, { warn: true }),
      },
    );
  const draft = inv.status === 'DRAFT';
  const unpaid = ['SENT', 'OVERDUE', 'PARTIAL'].includes(inv.status);
  const rows = inv.lines.map((l) => ({ ...l, key: String(l.id), vatCode: l.vatCode ?? 'std' }));

  return (
    <section className="card njc invc">
      <div className="njch">
        <div>
          <h2>
            Invoice <span className="num">{inv.invoiceNumber}</span> <StatusChip status={inv.status} />
          </h2>
          <p>
            {inv.status === 'DRAFT'
              ? `Drafted by ${inv.createdBy}, ${dmy(inv.createdAt)}`
              : inv.sentAt
                ? `Sent ${dmy(inv.sentAt)}`
                : `Created ${dmy(inv.createdAt)}`}
            {inv.paidAt ? `. Paid ${dmy(inv.paidAt)}` : ''}
          </p>
        </div>
      </div>
      <LinesBox rows={rows} />
      <div className="three" style={{ margin: '12px 0' }}>
        <div className="lf">
          <span>Payment terms</span>
          {draft ? (
            <Dropdown
              value={inv.paymentTerms}
              onChange={(t) => set({ paymentTerms: t }, 'Payment terms changed')}
              options={termsOptions(inv.paymentTerms)}
              ariaLabel="Payment terms"
            />
          ) : (
            <div className="in ro">{inv.paymentTerms}</div>
          )}
        </div>
        <label className="lf">
          <span>Due date</span>
          <div className="in ro">{inv.dueDate ? dmy(inv.dueDate) : 'Not set'}</div>
        </label>
        <label className="lf">
          <span>Total</span>
          <div className="in ro num">{gbp(inv.total)}</div>
        </label>
      </div>
      {draft && notPorted}
      <div className="pofoot">
        {draft && (
          <button
            type="button"
            className="btn"
            style={{ color: '#A92F2F' }}
            disabled={update.isPending}
            onClick={() =>
              window.confirm(`Void ${inv.invoiceNumber}? You can then create a new invoice from the costs.`) &&
              set({ status: 'VOID' }, `${inv.invoiceNumber} voided`)
            }
          >
            Void
          </button>
        )}
        <span className="grow" />
        {draft && (
          <button
            type="button"
            className="btn go"
            disabled={update.isPending}
            onClick={() =>
              window.confirm(`Mark ${inv.invoiceNumber} as sent? The job moves to Invoiced.`) &&
              set({ status: 'SENT' }, `${inv.invoiceNumber} marked as sent`)
            }
          >
            <Icon name="check" />
            Mark as sent
          </button>
        )}
        {unpaid && (
          <button
            type="button"
            className="btn go"
            disabled={update.isPending}
            onClick={() => set({ status: 'PAID' }, `${inv.invoiceNumber} marked as paid`)}
          >
            <Icon name="check" />
            Mark as paid
          </button>
        )}
      </div>
    </section>
  );
}

/** The job page's Invoice tab: a draft from the costs, then the invoice itself. */
export function JobInvoiceTab({ job, onBack }: { job: JobDetail; onBack: () => void }) {
  const invoices = job.invoices ?? [];
  const current = invoices.find((i) => i.status !== 'VOID' && i.status !== 'CREDITED');
  if (current) return <InvoiceView inv={current} />;
  return <NewInvoice job={job} voided={invoices.filter((i) => i.status === 'VOID')} onBack={onBack} />;
}
