import type { MouseEvent, ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/toastContext';
import { useNow } from '../../hooks/useNow';
import { EngineerStack } from '../jobs/components/EngineerStack';
import { WorkspaceTabs } from '../jobs/job/WorkspaceTabs';
import { dmy } from '../jobs/jobList';
import { JOB_TYPES } from '../jobs/jobMeta';
import { newJobStore } from '../jobs/new/newJobStore';
import type { JobEngineer } from '../jobs/types';
import { QuoteStatusPill } from './QuoteStatusPill';
import { QUOTE_STATUSES, gbp0, isExpiring, quoteStatusOf, validUntil } from './quoteMeta';
import { useQuotes, type QuoteFor, type QuoteRow, type QuoteStatus } from './quotesApi';

type Tab = 'all' | 'exp' | QuoteStatus;
type SortKey = 'no' | 'type' | 'client' | 'val' | 'status' | 'created' | 'visit' | 'eng';
const SORTS: SortKey[] = ['no', 'type', 'client', 'val', 'status', 'created', 'visit', 'eng'];
const TYPES: QuoteFor[] = ['CALL', 'SERVICE', 'PROJECT', 'INSTALL'];

const quoteFor = (q: QuoteRow): QuoteFor => q.quoteFor ?? 'CALL';
const engineers = (q: QuoteRow): JobEngineer[] => q.assignments.map((a) => a.engineer);
/** The next booked site visit, or else the latest one (the prototype's nv). */
const nextVisit = (q: QuoteRow) => q.visits.find((v) => v.outcome === 'Booked') ?? q.visits.at(-1);
const visitTime = (v: QuoteRow['visits'][number]) => Date.parse(`${v.date.slice(0, 10)}T${v.startTime}:00`);

/** Status order for sorting: draft, sent, accepted, declined, then archived. */
const STATUS_RANK = Object.fromEntries(QUOTE_STATUSES.map((s, i) => [s.key, i]));

const SORT_KEY: Record<SortKey, (q: QuoteRow) => string | number> = {
  no: (q) => q.jobNumber,
  type: (q) => JOB_TYPES[quoteFor(q)].label,
  client: (q) => (q.client.name + q.site.name).toLowerCase(),
  val: (q) => q.quoteValue,
  status: (q) => STATUS_RANK[quoteStatusOf(q)],
  created: (q) => Date.parse(q.createdAt),
  visit: (q) => {
    const v = nextVisit(q);
    return v ? visitTime(v) : 9e15;
  },
  eng: (q) =>
    engineers(q)
      .map((e) => e.name)
      .join(',') || '~',
};

/** The Quotes list (the prototype's renderQuotes / quotesList). */
export function QuotesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(60_000).getTime();
  const [params, setParams] = useSearchParams();
  const q = useQuotes();
  const all = q.data ?? [];

  const tab = (params.get('tab') ?? 'all') as Tab;
  const type = (params.get('type') ?? 'all') as QuoteFor | 'all';
  const client = params.get('client') ?? '';
  const query = params.get('q') ?? '';
  const sort = (SORTS.includes(params.get('sort') as SortKey) ? params.get('sort') : 'no') as SortKey;
  const dir = params.get('dir') === 'asc' ? 1 : -1;
  const set = (patch: Record<string, string | null>) => {
    // From the address bar, not `params`: a change made just before may not have re-rendered yet.
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const needle = query.trim().toLowerCase();
  const base = all.filter(
    (x) =>
      (type === 'all' || quoteFor(x) === type) &&
      (!client || String(x.client.id) === client) &&
      (!needle ||
        `qu-${x.jobNumber} ${x.name} ${x.client.name} ${x.site.name} ${x.site.postcode ?? ''} ${x.orderRef ?? ''} ${x.description ?? ''} ${x.category}`
          .toLowerCase()
          .includes(needle)),
  );
  const list = base
    .filter((x) =>
      tab === 'all' ? quoteStatusOf(x) !== 'archived' : tab === 'exp' ? isExpiring(x, now) : quoteStatusOf(x) === tab,
    )
    .sort((a, b) => {
      const x = SORT_KEY[sort](a);
      const y = SORT_KEY[sort](b);
      return (x > y ? 1 : x < y ? -1 : 0) * dir;
    });

  const byStatus = (k: QuoteStatus) => all.filter((x) => quoteStatusOf(x) === k);
  const sum = (k: QuoteStatus) => byStatus(k).reduce((s, x) => s + x.quoteValue, 0);
  const expiring = all.filter((x) => isExpiring(x, now)).length;
  const anyFilter = type !== 'all' || client || query;
  const clients = [...new Map(all.map((x) => [x.client.id, x.client.name])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );

  const newQuote = () => {
    if (!newJobStore.openQuote()) {
      toast('Finish or cancel the new job first', { warn: true });
      navigate('/jobs/new');
      return;
    }
    navigate('/jobs/new');
  };

  const tile = (k: 'sent' | 'draft', title: string, sub: string) => {
    const n = byStatus(k).length;
    const on = tab === k;
    return (
      <button
        type="button"
        className={['alrt qal', k, on && 'on', !n && 'zero'].filter(Boolean).join(' ')}
        aria-pressed={on}
        onClick={() => set({ tab: on ? null : k })}
      >
        <span className="an num">{n}</span>
        <span className="at">
          <b>{title}</b>
          <small>
            {sub}
            {sum(k) ? `, ${gbp0(sum(k))}` : ''}
          </small>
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
        onClick={() => set(on ? { dir: dir > 0 ? null : 'asc' } : { sort: k === 'no' ? null : k, dir: 'asc' })}
      >
        {label}
        <span className="ar">{on && dir < 0 ? '↓' : '↑'}</span>
      </th>
    );
  };

  const open = (e: MouseEvent, jobNumber: number) => {
    // Menus and dialogs opened from a row render elsewhere in the page; their clicks still bubble here.
    if (!e.currentTarget.contains(e.target as Node)) return;
    if ((e.target as HTMLElement).closest('[data-stop]')) return;
    navigate(`/jobs/${jobNumber}`);
  };

  return (
    <>
      <WorkspaceTabs quotes />
      <Topbar title="Quotes" />
      <section className="attn" aria-label="Quotes to chase">
        <div className="alerts">
          {tile('sent', 'Awaiting a reply', 'Sent to the client')}
          {tile('draft', 'Drafts', 'Not sent yet')}
          <button
            type="button"
            className={['alrt rams', tab === 'exp' && 'on', !expiring && 'zero'].filter(Boolean).join(' ')}
            aria-pressed={tab === 'exp'}
            onClick={() => set({ tab: tab === 'exp' ? null : 'exp' })}
          >
            <span className="an num">{expiring}</span>
            <span className="at">
              <b>Expiring or expired</b>
              <small>Valid for 30 days from sending</small>
            </span>
            {tab === 'exp' && (
              <span className="ax">
                <Icon name="x" />
              </span>
            )}
          </button>
        </div>
        <button type="button" className="btn go" onClick={newQuote}>
          <Icon name="plus" />
          <span>New quote</span>
        </button>
      </section>
      <section className="card">
        <div className="tabs" role="tablist">
          {tabButton('all', 'All', base.filter((x) => quoteStatusOf(x) !== 'archived').length)}
          {QUOTE_STATUSES.map((s) =>
            tabButton(s.key, s.label, base.filter((x) => quoteStatusOf(x) === s.key).length, s.c),
          )}
        </div>
        <div className="filters">
          <div className="seg" role="group" aria-label="Quote type">
            <button type="button" className={type === 'all' ? 'on' : undefined} onClick={() => set({ type: null })}>
              All types
            </button>
            {TYPES.map((k) => (
              <button key={k} type="button" className={type === k ? 'on' : undefined} onClick={() => set({ type: k })}>
                {JOB_TYPES[k].filterLabel}
              </button>
            ))}
          </div>
          {anyFilter ? (
            <button type="button" className="clearf" onClick={() => set({ type: null, client: null, q: null })}>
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
              <input value={query} onChange={(e) => set({ q: e.target.value })} aria-label="Search quotes" />
            </label>
          </div>
        </div>
        {q.isPending ? (
          <div className="empty">
            <b>Loading quotes…</b>
          </div>
        ) : q.isError ? (
          <div className="empty">
            <b>Couldn&rsquo;t load the quotes</b>
            <p>{q.error.message}</p>
          </div>
        ) : list.length ? (
          <div className="tw">
            <table className="jobs qts">
              <colgroup>
                <col style={{ width: '8%' }} />
                <col style={{ width: '21%' }} />
                <col style={{ width: '9%' }} />
                <col />
                <col style={{ width: '9%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '8%' }} />
              </colgroup>
              <thead>
                <tr>
                  {th('type', 'Type')}
                  {th('no', 'Quote')}
                  <th>Order no.</th>
                  {th('client', 'Client and site')}
                  {th('val', 'Value')}
                  {th('status', 'Status')}
                  {th('created', 'Created')}
                  {th('visit', 'Site visit')}
                  {th('eng', 'Engineer(s)')}
                </tr>
              </thead>
              <tbody>
                {list.map((x) => {
                  const t = JOB_TYPES[quoteFor(x)];
                  const v = nextVisit(x);
                  return (
                    <tr
                      key={x.id}
                      tabIndex={0}
                      data-quote={x.jobNumber}
                      onClick={(e) => open(e, x.jobNumber)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && e.target === e.currentTarget) navigate(`/jobs/${x.jobNumber}`);
                      }}
                    >
                      <td className="c-type">
                        <span className={`ttag ${t.cls}`}>{t.label}</span>
                      </td>
                      <td className="c-no">
                        <div className="jt">
                          <b className="num">QU-{x.jobNumber}</b>
                          {x.name && (
                            <>
                              <span className="sep">·</span>
                              <span className="nm">{x.name}</span>
                            </>
                          )}
                        </div>
                        <QuoteFlags q={x} now={now} />
                      </td>
                      <td className="c-ord ord">{x.orderRef ?? ''}</td>
                      <td className="c-cl cl">
                        <b>{x.client.name}</b>
                        <small>{x.site.name}</small>
                      </td>
                      <td className="c-val val num">{gbp0(x.quoteValue)}</td>
                      <td className="c-st" data-stop>
                        <QuoteStatusPill
                          jobNumber={x.jobNumber}
                          status={quoteStatusOf(x)}
                          convertedJobNo={x.convertedJobNo}
                        />
                      </td>
                      <td className="sch">
                        <b>{dmy(x.createdAt)}</b>
                        {x.quoteSentAt && <small>Sent {dmy(x.quoteSentAt)}</small>}
                      </td>
                      <td className="c-sch sch">
                        {v && (
                          <>
                            <b>{dmy(v.date)}</b>
                            <small>{v.outcome === 'Booked' ? v.startTime : v.outcome}</small>
                          </>
                        )}
                      </td>
                      <td className="c-eng">
                        <EngineerStack engineers={engineers(x)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <b>{all.length ? 'No quotes match these filters' : 'No quotes yet'}</b>
            <p>{all.length ? 'Try another status, or clear the filters.' : 'Create one with New quote.'}</p>
            {anyFilter ? (
              <button type="button" className="btn sm" onClick={() => set({ type: null, client: null, q: null })}>
                Clear filters
              </button>
            ) : null}
          </div>
        )}
      </section>
    </>
  );
}

function QuoteFlags({ q, now }: { q: QuoteRow; now: number }) {
  const navigate = useNavigate();
  const st = quoteStatusOf(q);
  const v = nextVisit(q);
  const flags: ReactNode[] = [];
  if (q.fromJobNo)
    flags.push(
      <span key="from" className="flag">
        <Icon name="jobs" />
        From job {q.fromJobNo}
      </span>,
    );
  if (v?.outcome === 'Booked')
    flags.push(
      <span key="visit" className="flag" style={{ background: '#EEF3FA', color: '#2F5F94' }}>
        <Icon name="cal" />
        Site visit booked
      </span>,
    );
  if (v?.outcome === 'Completed' && st === 'draft')
    flags.push(
      <span key="done" className="flag ok">
        <Icon name="check" />
        Site visit done, ready to price
      </span>,
    );
  if (q.convertedJobNo)
    flags.push(
      <button
        key="job"
        type="button"
        className="flag ok flnk"
        data-stop
        title={`Open job ${q.convertedJobNo}`}
        onClick={() => navigate(`/jobs/${q.convertedJobNo}`)}
      >
        <Icon name="check" />
        Job {q.convertedJobNo}
      </button>,
    );
  if (q.quoteChasedAt)
    flags.push(
      <span key="chased" className="flag amber">
        <Icon name="mail" />
        Chased {dmy(q.quoteChasedAt)}
      </span>,
    );
  if (q.quoteRevision > 1)
    flags.push(
      <span key="rev" className="flag">
        Rev {q.quoteRevision}
      </span>,
    );
  if (st === 'declined' && q.quoteLostReason)
    flags.push(
      <span key="lost" className="flag">
        {q.quoteLostReason}
      </span>,
    );
  if (isExpiring(q, now)) {
    const until = validUntil(q)!;
    const gone = until < now;
    flags.push(
      <span key="exp" className={gone ? 'flag red' : 'flag amber'}>
        <Icon name="clock" />
        {gone ? 'Expired' : 'Expires'} {dmy(new Date(until).toISOString())}
      </span>,
    );
  }
  return flags.length ? <div className="flags">{flags}</div> : null;
}
