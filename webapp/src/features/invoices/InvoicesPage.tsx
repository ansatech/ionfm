import { useRef, useState, type MouseEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { PopoverMenu, type MenuItem } from '../../components/ui/PopoverMenu';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { downloadCsv } from '../../lib/csv';
import { useUpdateInvoice } from '../jobs/job/invoice/invoiceApi';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { dmy, gbp } from '../jobs/jobList';
import { InvoiceReminderModal } from './InvoiceReminderModal';
import { INVOICE_VIEW, INVOICE_VIEWS, balanceOf, daysTo, orderRefOf, viewOf, type InvoiceView } from './invoiceMeta';
import { useInvoices, type InvoiceRow } from './invoicesApi';

type Tab = 'all' | InvoiceView;
type SortKey = 'no' | 'job' | 'client' | 'tot' | 'status' | 'sent' | 'due';
const SORTS: SortKey[] = ['no', 'job', 'client', 'tot', 'status', 'sent', 'due'];
const TABS: Tab[] = ['all', ...INVOICE_VIEWS.map((s) => s.key)];
const RANK = Object.fromEntries(INVOICE_VIEWS.map((s, i) => [s.key, i]));

/** "6 Dec": short enough for the Invoice column. */
const dayMonth = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
const clientAndSite = (x: InvoiceRow) => (x.client.name + (x.job?.site.name ?? '')).toLowerCase();

function Chip({ view }: { view: InvoiceView }) {
  const m = INVOICE_VIEW[view];
  return (
    <span className="och" style={{ background: m.c[1], color: m.c[2] }}>
      <i style={{ background: m.c[0] }} />
      {m.label}
    </span>
  );
}

/** The Invoices list (the prototype's renderInvoices, client invoices only). */
export function InvoicesPage() {
  const navigate = useNavigate();
  const now = useNow(60_000).getTime();
  const [params, setParams] = useSearchParams();
  const q = useInvoices();
  const all = q.data?.items ?? [];
  const [reminder, setReminder] = useState<InvoiceRow | null>(null);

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

  const view = (x: InvoiceRow) => viewOf(x, now);
  const SORT_KEY: Record<SortKey, (x: InvoiceRow) => string | number> = {
    no: (x) => x.invoiceNumber,
    job: (x) => x.job?.jobNumber ?? 0,
    client: clientAndSite,
    tot: (x) => x.total,
    status: (x) => RANK[view(x)],
    sent: (x) => (x.sentAt && x.status !== 'DRAFT' ? Date.parse(x.sentAt) : 9e15),
    due: (x) => (x.dueDate && x.status !== 'DRAFT' ? Date.parse(x.dueDate) : 9e15),
  };

  const needle = query.trim().toLowerCase();
  const base = all.filter(
    (x) =>
      (!client || String(x.client.id) === client) &&
      (!needle ||
        `${x.invoiceNumber} ${x.job?.jobNumber ?? ''} ${x.job?.name ?? ''} ${x.client.name} ${x.job?.site.name ?? ''} ${x.job?.site.postcode ?? ''} ${x.job?.orderRef ?? ''}`
          .toLowerCase()
          .includes(needle)),
  );
  const list = base
    .filter((x) => (tab === 'all' ? view(x) !== 'void' : view(x) === tab))
    .sort((a, b) => {
      const x = SORT_KEY[sort](a);
      const y = SORT_KEY[sort](b);
      return (x > y ? 1 : x < y ? -1 : 0) * dir;
    });

  const ofView = (k: InvoiceView) => all.filter((x) => view(x) === k);
  const owed = (rows: InvoiceRow[]) => rows.reduce((s, x) => s + balanceOf(x), 0);
  const overdue = ofView('overdue');
  const outstanding = owed([...ofView('sent'), ...overdue]);
  const toInvoice = q.data?.summary.jobsToInvoice ?? 0;
  const anyFilter = client || query;
  const clients = [...new Map(all.map((x) => [x.client.id, x.client.name])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );

  const exportCsv = () =>
    downloadCsv(
      'Invoices.csv',
      [
        'Invoice',
        'Job',
        'Order no.',
        'Client',
        'Site',
        'Net',
        'VAT',
        'Total',
        'Left to pay',
        'Status',
        'Sent',
        'Due',
        'Paid',
      ],
      list.map((x) => [
        x.invoiceNumber,
        x.job?.jobNumber ?? '',
        orderRefOf(x),
        x.client.name,
        x.job?.site.name ?? '',
        x.subtotal.toFixed(2),
        x.vatAmount.toFixed(2),
        x.total.toFixed(2),
        balanceOf(x).toFixed(2),
        INVOICE_VIEW[view(x)].label,
        x.sentAt && x.status !== 'DRAFT' ? dmy(x.sentAt) : '',
        x.dueDate && x.status !== 'DRAFT' ? dmy(x.dueDate) : '',
        x.paidAt ? dmy(x.paidAt) : '',
      ]),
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

  const openInvoice = (x: InvoiceRow, tab: 'invoice' | 'costs' = 'invoice') => {
    if (x.job) navigate(`/jobs/${x.job.jobNumber}`, { state: { tab } });
  };
  const rowClick = (e: MouseEvent, x: InvoiceRow) => {
    // Menus and dialogs opened from a row render elsewhere in the page; their clicks still bubble here.
    if (!e.currentTarget.contains(e.target as Node)) return;
    if ((e.target as HTMLElement).closest('[data-stop]')) return;
    openInvoice(x);
  };

  return (
    <>
      <WorkspaceTabs />
      <Topbar title="Invoices" />
      <section className="attn" aria-label="Invoices to chase">
        <div className="alerts">
          {tile(
            'overdue',
            'Overdue',
            overdue.length ? `${gbp(owed(overdue))} past its due date` : 'Nothing past its due date',
          )}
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
          {tabButton('all', 'All', base.filter((x) => view(x) !== 'void').length)}
          {INVOICE_VIEWS.map((s) => tabButton(s.key, s.label, base.filter((x) => view(x) === s.key).length, s.c[0]))}
        </div>
        <div className="filters">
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
            <button type="button" className="btn sm" onClick={exportCsv} disabled={!list.length}>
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
            <p>{q.error.message}</p>
          </div>
        ) : list.length ? (
          <>
            <div className="tw">
              <table className="jobs lpt">
                <colgroup>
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
                      onClick={(e) => rowClick(e, x)}
                      onOpen={openInvoice}
                      onRemind={setReminder}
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
            <p>
              {all.length
                ? 'Try another status, or clear the filters.'
                : 'An invoice appears here once it has been started from a job.'}
            </p>
            {anyFilter ? (
              <button type="button" className="btn sm" onClick={() => set({ client: null, q: null })}>
                Clear filters
              </button>
            ) : null}
          </div>
        )}
      </section>
      {reminder && <InvoiceReminderModal inv={reminder} onClose={() => setReminder(null)} />}
    </>
  );
}

function InvoiceTableRow({
  x,
  view,
  now,
  onClick,
  onOpen,
  onRemind,
}: {
  x: InvoiceRow;
  view: InvoiceView;
  now: number;
  onClick: (e: MouseEvent) => void;
  onOpen: (x: InvoiceRow, tab?: 'invoice' | 'costs') => void;
  onRemind: (x: InvoiceRow) => void;
}) {
  const draft = view === 'draft';
  const unpaid = view === 'sent' || view === 'overdue';
  const balance = balanceOf(x);
  const partPaid = unpaid && balance < x.total - 0.005;
  const due = x.dueDate && !draft ? daysTo(x.dueDate, now) : null;
  return (
    <tr
      tabIndex={x.job ? 0 : undefined}
      className={x.job ? undefined : 'lpn'}
      data-invoice={x.invoiceNumber}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(x);
      }}
    >
      <td className="c-no">
        <div className="jt">
          <b className="num">{x.invoiceNumber}</b>
        </div>
        {x.chasedAt && unpaid && (
          <div className="flags">
            <span className="flag amber">
              <Icon name="mail" />
              Chased {dayMonth(x.chasedAt)}
            </span>
          </div>
        )}
      </td>
      <td>
        {x.job ? (
          <div className="jt">
            <b className="num">{x.job.jobNumber}</b>
            {x.job.name && (
              <>
                <span className="sep">·</span>
                <span className="nm">{x.job.name}</span>
              </>
            )}
          </div>
        ) : (
          <span className="muted">No job</span>
        )}
      </td>
      <td className="ord">{orderRefOf(x)}</td>
      <td className="cl">
        <b>{x.client.name}</b>
        {x.job && <small>{x.job.site.name}</small>}
      </td>
      <td className="num">
        <b>{gbp(x.total)}</b>
        {partPaid && <small className="lpr">{gbp(balance)} left to pay</small>}
      </td>
      <td>
        <span className="ivstc">
          <Chip view={view} />
          {x.creditNotes.map((c) => (
            <span key={c.id} className="ivcn num" title={c.reason ?? undefined}>
              {view === 'credited' ? null : <i />}
              {c.creditNumber} <b>−{gbp(c.amount)}</b>
            </span>
          ))}
        </span>
        {partPaid && <small className="lps">Part paid</small>}
      </td>
      <td className="sch">{x.sentAt && !draft ? <b>{dmy(x.sentAt)}</b> : <span className="muted">Not sent</span>}</td>
      <td className="sch">
        {x.dueDate && !draft ? (
          <>
            <b>{dmy(x.dueDate)}</b>
            {view === 'overdue' && due !== null ? (
              <small className="lpr">{days(-due)} overdue</small>
            ) : view === 'sent' && due !== null ? (
              <small>{due === 0 ? 'today' : `in ${days(due)}`}</small>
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
          {unpaid ? (
            <button type="button" className="btn sm" onClick={() => onRemind(x)}>
              <Icon name="mail" />
              Chase
            </button>
          ) : draft && x.job ? (
            <button type="button" className="btn sm go" onClick={() => onOpen(x)}>
              Finish
            </button>
          ) : null}
          <RowMenu x={x} view={view} onOpen={onOpen} onRemind={onRemind} />
        </div>
      </td>
    </tr>
  );
}

function RowMenu({
  x,
  view,
  onOpen,
  onRemind,
}: {
  x: InvoiceRow;
  view: InvoiceView;
  onOpen: (x: InvoiceRow, tab?: 'invoice' | 'costs') => void;
  onRemind: (x: InvoiceRow) => void;
}) {
  const toast = useToast();
  const update = useUpdateInvoice();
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
  const markPaid = () =>
    update.mutate(
      { id: x.id, patch: { status: 'PAID' } },
      {
        onSuccess: () => toast(`${x.invoiceNumber} marked as paid`),
        onError: (e) => toast(`Couldn't update ${x.invoiceNumber}: ${e.message}`, { warn: true }),
      },
    );

  const items: MenuItem[] = [];
  if (view === 'draft' && x.job) {
    items.push(
      item('finish', 'Finish and send', () => onOpen(x)),
      item('costs', 'Open job costs', () => onOpen(x, 'costs')),
    );
  } else if (x.job) items.push(item('open', 'Open invoice', () => onOpen(x)));
  if (view === 'sent' || view === 'overdue') {
    items.push(
      item('remind', 'Send payment reminder', () => onRemind(x)),
      item('paid', 'Mark as paid', markPaid),
    );
  }
  if (!items.length) return null;

  return (
    <>
      <button
        ref={ref}
        type="button"
        className="circ sm lpm"
        aria-label="Invoice options"
        aria-expanded={open}
        disabled={update.isPending}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="more" />
      </button>
      <PopoverMenu anchorRef={ref} open={open} onClose={() => setOpen(false)} items={items} />
    </>
  );
}
