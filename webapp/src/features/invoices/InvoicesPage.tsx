import { useRef, useState, type MouseEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { PopoverMenu, type MenuItem } from '../../components/ui/PopoverMenu';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { downloadCsv } from '../../lib/csv';
import { downloadPdf } from '../../lib/textPdf';
import { useChaseInvoices, useMarkUnpaid, useSendStatement, type CreditNote } from '../jobs/job/invoice/invoiceApi';
import { CreditPreview } from '../jobs/job/invoice/InvoiceSent';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { dmy, gbp } from '../jobs/jobList';
import { invoicePdf } from './invoiceDocs';
import { reminderMail, statementMail, statementRows, type BuildMail, type JobRow } from './invoiceMail';
import { BulkChaseModal, ClientMail } from './InvoiceMails';
import {
  INVOICE_VIEW,
  INVOICE_VIEWS,
  daysTo,
  docJobOfRow,
  dueOf,
  ivBal,
  owedOn,
  rowDoc,
  viewOf,
  type InvoiceView,
} from './invoiceMeta';
import { useInvoices, type InvoiceRow } from './invoicesApi';

type ListView = Exclude<InvoiceView, 'void'>;
type Tab = 'all' | ListView;
type SortKey = 'no' | 'job' | 'client' | 'tot' | 'status' | 'sent' | 'due';
const SORTS: SortKey[] = ['no', 'job', 'client', 'tot', 'status', 'sent', 'due'];
const TABS: Tab[] = ['all', ...INVOICE_VIEWS.map((s) => s.key)];
const RANK = Object.fromEntries(INVOICE_VIEWS.map((s, i) => [s.key, i]));
/** What a menu item on the list opens on the job's Invoice tab (the prototype's ivvGo). */
export type InvoiceGo = 'pay' | 'cn' | 'resend';

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

function Chip({ view }: { view: ListView }) {
  const m = INVOICE_VIEW[view];
  return (
    <span className="och" style={{ background: m.c[1], color: m.c[2] }}>
      <i style={{ background: m.c[0] }} />
      {m.label}
    </span>
  );
}

type Mail = { clientId: number; build: BuildMail };

/** The Invoices list (the prototype's renderInvoices with ivDecor: tick rows to chase or download). */
export function InvoicesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(60_000).getTime();
  const [params, setParams] = useSearchParams();
  const q = useInvoices();
  const chase = useChaseInvoices();
  const statement = useSendStatement();
  const unpaid = useMarkUnpaid();
  const all = (q.data?.items ?? []).filter((x): x is JobRow => !!x.job && x.status !== 'VOID');
  const [mail, setMail] = useState<Mail | null>(null);
  const [credit, setCredit] = useState<{ x: JobRow; c: CreditNote } | null>(null);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [bulk, setBulk] = useState(false);

  const tab = (TABS.includes(params.get('tab') as Tab) ? params.get('tab') : 'all') as Tab;
  const client = params.get('client') ?? '';
  const query = params.get('q') ?? '';
  const sort = (SORTS.includes(params.get('sort') as SortKey) ? params.get('sort') : 'due') as SortKey;
  const dir = params.get('dir') === 'desc' ? -1 : 1;
  const set = (patch: Record<string, string | null>) => {
    // From the address bar, not `params`: a change made just before may not have re-rendered yet.
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const view = (x: InvoiceRow) => viewOf(x, now) as ListView;
  const SORT_KEY: Record<SortKey, (x: JobRow) => string | number> = {
    no: (x) => x.invoiceNumber,
    job: (x) => x.job.jobNumber,
    client: (x) => x.client.name + x.job.site.name,
    tot: (x) => x.total,
    status: (x) => RANK[view(x)],
    sent: (x) => (x.sentAt && x.status !== 'DRAFT' ? Date.parse(x.sentAt) : 9e15),
    due: (x) => {
      const d = dueOf(x);
      return d ? Date.parse(d) : 9e15;
    },
  };

  const needle = query.trim().toLowerCase();
  const base = all.filter(
    (x) =>
      (!client || String(x.client.id) === client) &&
      (!needle ||
        `${x.invoiceNumber} ${x.job.jobNumber} ${x.job.name} ${x.client.name} ${x.job.site.name} ${x.job.orderRef ?? ''}`
          .toLowerCase()
          .includes(needle)),
  );
  const list = base
    .filter((x) => tab === 'all' || view(x) === tab)
    .sort((a, b) => {
      const x = SORT_KEY[sort](a);
      const y = SORT_KEY[sort](b);
      return (x > y ? 1 : x < y ? -1 : 0) * dir;
    });

  // Ticks only count for rows on show (the prototype drops the others).
  const picked = list.filter((x) => sel.has(x.id));
  const chaseable = picked.filter((x) => ['sent', 'overdue'].includes(view(x)));
  const tick = (id: number, on: boolean) => {
    const next = new Set(sel);
    if (on) next.add(id);
    else next.delete(id);
    setSel(next);
  };

  const ofView = (k: ListView) => all.filter((x) => view(x) === k);
  const sum = (k: ListView) => ofView(k).reduce((a, x) => a + owedOn(x), 0);
  const overdue = ofView('overdue');
  const outstanding = sum('sent') + sum('overdue');
  const toInvoice = q.data?.summary.jobsToInvoice ?? 0;
  const anyFilter = client || query;
  const clients = [...new Map(all.map((x) => [x.client.id, x.client.name])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );
  const clientRow = all.find((x) => String(x.client.id) === client)?.client;

  const sendChase = (ids: number[], email: Parameters<typeof chase.mutateAsync>[0]['email']) =>
    chase.mutateAsync({ invoiceIds: ids, email }).then(() => toast(`Email sent to ${email.to.join(', ')}`));
  const openChase = (x: JobRow) => setMail({ clientId: x.client.id, build: reminderMail(x, sendChase) });
  const openStatement = (c: InvoiceRow['client']) => {
    const L = statementRows(all, c.id, now);
    if (!L.length) return toast(`${c.name} owes nothing, so there is no statement to send`, { warn: true });
    setMail({
      clientId: c.id,
      build: statementMail(c, L, (email) =>
        statement.mutateAsync({ clientId: c.id, email }).then(() => toast(`Email sent to ${email.to.join(', ')}`)),
      ),
    });
  };
  const download = (x: JobRow) => downloadPdf(`Invoice ${x.invoiceNumber}.pdf`, invoicePdf(rowDoc(x)));
  const downloadPicked = async () => {
    const R = picked;
    toast(`Preparing ${R.length} invoice${R.length === 1 ? '' : 's'}`);
    for (const x of R) {
      download(x);
      await new Promise((r) => setTimeout(r, 150));
    }
    toast(`${R.length} invoice${R.length === 1 ? '' : 's'} downloaded`);
  };
  const markUnpaid = (x: JobRow) =>
    unpaid.mutate(x.id, {
      onSuccess: () => toast('Marked as unpaid'),
      onError: (e) => toast(`Couldn't mark it unpaid: ${e.message}`, { warn: true }),
    });

  // Every invoice, whatever the filters (the prototype's Export).
  const exportCsv = () =>
    downloadCsv(
      'Invoices.csv',
      ['Invoice', 'Job', 'Order no.', 'Client', 'Site', 'Net', 'Total', 'Status', 'Sent', 'Due', 'Paid'],
      all.map((x) => {
        const due = dueOf(x);
        return [
          x.status === 'DRAFT' ? '' : x.invoiceNumber,
          x.job.jobNumber,
          x.job.orderRef ?? '',
          x.client.name,
          x.job.site.name,
          x.subtotal.toFixed(2),
          x.total.toFixed(2),
          INVOICE_VIEW[view(x)].label,
          x.sentAt && x.status !== 'DRAFT' ? dmy(x.sentAt) : '',
          due ? dmy(due) : '',
          x.paidAt ? dmy(x.paidAt) : '',
        ];
      }),
    );

  const tile = (k: 'overdue' | 'draft', title: string, sub: string) => {
    const n = ofView(k).length;
    const on = tab === k;
    return (
      <button
        type="button"
        className={['alrt', k === 'overdue' && 'overdue', on && 'on', !n && 'zero'].filter(Boolean).join(' ')}
        aria-pressed={on}
        onClick={() => set({ tab: on ? null : k })}
      >
        <span className="an num">{n}</span>
        <span className="at">
          <b>{title}</b>
          <small>{sub}</small>
        </span>
        {on && (
          <span className="ax">
            <Icon name="x" />
          </span>
        )}
      </button>
    );
  };

  const tabButton = (k: Tab, label: string, n: number, c?: string) => (
    <button
      key={k}
      type="button"
      role="tab"
      aria-selected={tab === k}
      className={tab === k ? 'tab on' : 'tab'}
      onClick={() => set({ tab: k === 'all' ? null : k })}
    >
      {c && <span className="sd" style={{ background: c }} />}
      {label}
      <span className="c num">{n}</span>
    </button>
  );

  const th = (k: SortKey, label: string) => {
    const on = sort === k;
    return (
      <th
        className={on ? 'sortable sorted' : 'sortable'}
        aria-sort={on ? (dir > 0 ? 'ascending' : 'descending') : 'none'}
        onClick={() => set(on ? { dir: dir > 0 ? 'desc' : null } : { sort: k === 'due' ? null : k, dir: null })}
      >
        {label}
        <span className="ar">{on && dir < 0 ? '↓' : '↑'}</span>
      </th>
    );
  };

  const openInvoice = (x: JobRow, tab: 'invoice' | 'costs' = 'invoice', go?: InvoiceGo) =>
    navigate(`/jobs/${x.job.jobNumber}`, { state: { tab, go } });
  const rowClick = (e: MouseEvent, x: JobRow) => {
    // Menus and dialogs opened from a row render elsewhere in the page; their clicks still bubble here.
    if (!e.currentTarget.contains(e.target as Node)) return;
    if ((e.target as HTMLElement).closest('[data-stop]')) return;
    openInvoice(x);
  };
  const actions: RowActions = {
    open: openInvoice,
    chase: openChase,
    statement: (x) => openStatement(x.client),
    download,
    credit: (x, c) => setCredit({ x, c }),
    unpaid: markUnpaid,
  };

  return (
    <>
      <WorkspaceTabs />
      <Topbar title="Invoices" />
      <section className="attn" aria-label="Invoices to chase">
        <div className="alerts">
          {tile('overdue', 'Overdue', overdue.length ? `${gbp(sum('overdue'))} past its due date` : 'Nothing past its due date')}
          {tile('draft', 'Drafts', 'Started, not sent yet')}
          <button
            type="button"
            className={['alrt rams', !toInvoice && 'zero'].filter(Boolean).join(' ')}
            title="Open these on the Jobs page"
            onClick={() => navigate('/jobs?tab=REQINV')}
          >
            <span className="an num">{toInvoice}</span>
            <span className="at">
              <b>Jobs to invoice</b>
              <small>{toInvoice ? 'Finished, no invoice started. Opens Jobs' : 'Nothing waiting'}</small>
            </span>
          </button>
          <div className="lpstat">
            <small>Outstanding</small>
            <b className="num">{gbp(outstanding)}</b>
          </div>
        </div>
      </section>
      <section className="card">
        <div className="tabs" role="tablist">
          {tabButton('all', 'All', base.length)}
          {INVOICE_VIEWS.map((s) => tabButton(s.key, s.label, base.filter((x) => view(x) === s.key).length, s.c[0]))}
        </div>
        <div className="filters">
          <div className="seg" role="group" aria-label="Which invoices">
            <button type="button" className="on">
              Client invoices<span className="segc num">{all.length}</span>
            </button>
            <button
              type="button"
              disabled
              title="Invoices from suppliers, checked against purchase orders. Comes with the purchase orders page"
            >
              Supplier invoices
            </button>
          </div>
          {anyFilter ? (
            <button type="button" className="clearf" onClick={() => set({ client: null, q: null })}>
              Clear filters
            </button>
          ) : null}
          <div className="fgrp">
            <Dropdown
              search
              ariaLabel="Client"
              value={client}
              onChange={(v) => set({ client: v })}
              options={[
                { value: '', label: 'All clients' },
                ...clients.map(([id, name]) => ({ value: String(id), label: name })),
              ]}
            />
            <label className="fsearch">
              <Icon name="search" />
              <input value={query} onChange={(e) => set({ q: e.target.value })} aria-label="Search invoices" />
            </label>
            {clientRow && (
              <button type="button" className="btn sm" onClick={() => openStatement(clientRow)}>
                <Icon name="mail" />
                Send statement
              </button>
            )}
            <button type="button" className="btn sm" onClick={exportCsv}>
              <Icon name="down" />
              Export
            </button>
          </div>
        </div>
        {q.isPending ? (
          <div className="empty">
            <b>Loading invoices…</b>
          </div>
        ) : q.isError ? (
          <div className="empty">
            <b>Couldn&rsquo;t load the invoices</b>
            <p>{q.error?.message}</p>
          </div>
        ) : list.length ? (
          <>
            {picked.length > 0 && (
              <div className="bulk ivbulk">
                <span className="grow">
                  {picked.length} selected
                  {chaseable.length < picked.length && (
                    <>
                      {' '}
                      <span style={{ fontWeight: 500, opacity: 0.75 }}>
                        {chaseable.length} can be chased. Drafts, paid and credited are left out
                      </span>
                    </>
                  )}
                </span>
                <button type="button" className="btn sm" disabled={!chaseable.length} onClick={() => setBulk(true)}>
                  <Icon name="mail" />
                  Chase{chaseable.length ? ` (${chaseable.length})` : ''}
                </button>
                <button type="button" className="btn sm" onClick={downloadPicked}>
                  <Icon name="down" />
                  Download ({picked.length})
                </button>
                <button type="button" className="btn sm" onClick={() => setSel(new Set())}>
                  Clear
                </button>
              </div>
            )}
            <div className="tw">
              <table className="jobs lpt">
                <colgroup>
                  <col style={{ width: 40 }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '18%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '17%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '11%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th className="c-ck" data-stop>
                      <input
                        type="checkbox"
                        id="ivCkAll"
                        checked={list.every((x) => sel.has(x.id))}
                        aria-label="Select all invoices"
                        onChange={(e) => setSel(e.target.checked ? new Set(list.map((x) => x.id)) : new Set())}
                      />
                    </th>
                    {th('no', 'Invoice')}
                    {th('job', 'Job')}
                    <th>Order no.</th>
                    {th('client', 'Client and site')}
                    {th('tot', 'Total')}
                    {th('status', 'Status')}
                    {th('sent', 'Sent')}
                    {th('due', 'Due')}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((x) => (
                    <InvoiceTableRow
                      key={x.id}
                      x={x}
                      view={view(x)}
                      now={now}
                      selected={sel.has(x.id)}
                      onTick={(on) => tick(x.id, on)}
                      onClick={(e) => rowClick(e, x)}
                      actions={actions}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="lpfoot">
              <span>
                {list.length} invoice{list.length === 1 ? '' : 's'}
              </span>
              <span className="grow" />
              <span>
                Total <b className="num">{gbp(list.reduce((s, x) => s + x.total, 0))}</b>
              </span>
            </div>
          </>
        ) : (
          <div className="empty">
            <b>{all.length ? 'No invoices match these filters' : 'No invoices yet'}</b>
            <p>An invoice appears here once it has been started from a job.</p>
          </div>
        )}
      </section>
      {mail && <ClientMail clientId={mail.clientId} build={mail.build} onClose={() => setMail(null)} />}
      {credit && (
        <CreditPreview job={docJobOfRow(credit.x)} inv={credit.x} c={credit.c} onClose={() => setCredit(null)} />
      )}
      {bulk && (
        <BulkChaseModal
          rows={chaseable}
          onClose={() => setBulk(false)}
          onDone={() => {
            setBulk(false);
            setSel(new Set());
          }}
        />
      )}
    </>
  );
}

type RowActions = {
  open: (x: JobRow, tab?: 'invoice' | 'costs', go?: InvoiceGo) => void;
  chase: (x: JobRow) => void;
  statement: (x: JobRow) => void;
  download: (x: JobRow) => void;
  credit: (x: JobRow, c: CreditNote) => void;
  unpaid: (x: JobRow) => void;
};

function InvoiceTableRow({
  x,
  view,
  now,
  selected,
  onTick,
  onClick,
  actions,
}: {
  x: JobRow;
  view: ListView;
  now: number;
  selected: boolean;
  onTick: (on: boolean) => void;
  onClick: (e: MouseEvent) => void;
  actions: RowActions;
}) {
  const dr = view === 'draft';
  const bal = ivBal(x);
  const partPaid = bal !== null && bal > 0 && x.payments.length > 0;
  const due = dueOf(x);
  const dueIn = due ? daysTo(due, now) : 0;
  return (
    <tr
      tabIndex={0}
      className={selected ? 'sel' : undefined}
      data-invoice={x.invoiceNumber}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) actions.open(x);
      }}
    >
      <td className="c-ck" data-stop>
        <input type="checkbox" checked={selected} aria-label="Select invoice" onChange={(e) => onTick(e.target.checked)} />
      </td>
      <td className="c-no">
        <div className="jt">
          <b className="num">{x.invoiceNumber}</b>
        </div>
        {x.chasedAt && (
          <div className="flags">
            <span className="flag amber">
              <Icon name="mail" />
              Chased {dmy(x.chasedAt)}
            </span>
          </div>
        )}
      </td>
      <td>
        <div className="jt">
          <b className="num">{x.job.jobNumber}</b>
          {x.job.name && (
            <>
              <span className="sep">·</span>
              <span className="nm">{x.job.name}</span>
            </>
          )}
        </div>
      </td>
      <td className="ord">{x.job.orderRef && x.job.orderRef !== 'None' ? x.job.orderRef : ''}</td>
      <td className="cl">
        <b>{x.client.name}</b>
        <small>{x.job.site.name}</small>
      </td>
      <td className="num">
        <b>{gbp(x.total)}</b>
        {bal !== null && <small className="lpr">{gbp(bal)} left to pay</small>}
      </td>
      <td>
        <span className="ivstc">
          <Chip view={view} />
          {x.creditNotes.map((c) => (
            <button
              key={c.id}
              type="button"
              className="ivcn num"
              data-stop
              title={`Open credit note ${c.creditNumber}`}
              onClick={() => actions.credit(x, c)}
            >
              {view === 'credited' ? null : <i />}
              {c.creditNumber} <b>−{gbp(c.amount)}</b>
            </button>
          ))}
        </span>
        {dr && x.job.subStatus ? (
          <small className="lps">{x.job.subStatus}</small>
        ) : partPaid ? (
          <small className="lps">Part paid</small>
        ) : null}
      </td>
      <td className="sch">{x.sentAt && !dr ? <b>{dmy(x.sentAt)}</b> : <span className="muted">Not sent</span>}</td>
      <td className="sch">
        {due && !dr ? (
          <>
            <b>{dmy(due)}</b>
            {view === 'overdue' ? (
              <small className="lpr">{days(-dueIn)} overdue</small>
            ) : view === 'sent' ? (
              <small>in {days(dueIn)}</small>
            ) : x.paidAt ? (
              <small>
                {view === 'credited' ? 'Credited' : 'Paid'} {dmy(x.paidAt)}
              </small>
            ) : null}
          </>
        ) : (
          <small className="muted">{x.paymentTerms}</small>
        )}
      </td>
      <td data-stop>
        <div className="ivact">
          {view === 'sent' || view === 'overdue' ? (
            <button type="button" className="btn sm" onClick={() => actions.chase(x)}>
              <Icon name="mail" />
              Chase
            </button>
          ) : dr ? (
            <button type="button" className="btn sm go" onClick={() => actions.open(x)}>
              Finish
            </button>
          ) : null}
          <RowMenu x={x} view={view} actions={actions} />
        </div>
      </td>
    </tr>
  );
}

/** The prototype's data-ivm2 menu. */
function RowMenu({ x, view, actions: a }: { x: JobRow; view: ListView; actions: RowActions }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const item = (key: string, content: string, onSelect: () => void): MenuItem => ({
    key,
    content,
    onSelect: () => {
      setOpen(false);
      onSelect();
    },
  });
  const openInv = item('open', 'Open invoice', () => a.open(x));
  const dl = item('dl', 'Download PDF', () => a.download(x));
  const items: MenuItem[] =
    view === 'draft'
      ? [item('finish', 'Finish and send', () => a.open(x)), item('costs', 'Open job costs', () => a.open(x, 'costs'))]
      : view === 'paid' || view === 'credited'
        ? [
            openInv,
            dl,
            ...x.creditNotes.map((c) => item(`cn${c.id}`, `View credit note ${c.creditNumber}`, () => a.credit(x, c))),
            item('cn', 'Raise a credit note', () => a.open(x, 'invoice', 'cn')),
            item('unpaid', 'Mark as unpaid', () => a.unpaid(x)),
          ]
        : [
            openInv,
            item('pay', 'Record a payment', () => a.open(x, 'invoice', 'pay')),
            item('cn', 'Raise a credit note', () => a.open(x, 'invoice', 'cn')),
            item('resend', 'Resend the invoice', () => a.open(x, 'invoice', 'resend')),
            item('remind', 'Send payment reminder', () => a.chase(x)),
            item('stmt', 'Send statement to client', () => a.statement(x)),
            dl,
          ];

  return (
    <>
      <button
        ref={ref}
        type="button"
        className="circ sm lpm"
        aria-label="Invoice options"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="more" />
      </button>
      <PopoverMenu anchorRef={ref} open={open} onClose={() => setOpen(false)} items={items} />
    </>
  );
}
