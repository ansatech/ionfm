import { useState, type MouseEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { downloadCsv } from '../../lib/csv';
import { usePoActions } from './poActions';
import { AwaitChip, HoldChip, InvChip, Och, PoChip2, PoInvCell, PoLoading, PoMeth, PoWho, TypeTag } from './PoBits';
import {
  NOW,
  POMETH,
  POST,
  SUP_NAMES,
  TYPE_L,
  daysTo,
  dmy,
  first,
  gbp,
  invStLabel,
  isOpen,
  jobName,
  mutate,
  noInv,
  poAll,
  poHeld,
  poInQ,
  poInv,
  poInvDue,
  poInvLabel,
  poInvNote,
  poInvSt,
  poInvWait,
  poLimitOf,
  poLog,
  poNeedsAppr,
  poNet,
  poOks,
  poTotal,
  supStale,
  usePoStore,
  type Po,
} from './poData';
import { PoUiProvider } from './PoUi';
import { usePoUi } from './poUiContext';

/** Purchase orders (the prototype's renderPOs), with its sample orders. */
export function PosPage() {
  return (
    <PoUiProvider>
      <PoList />
    </PoUiProvider>
  );
}

const PG = 25;
const fLab = (v: string[], all: string, many: string) =>
  !v.length ? all : v.length === 1 ? v[0] : `${v.length} ${many}`;
const bill = (p: Po) => ['To check', 'Query', 'Credit requested'].includes(poInvSt(p));
type SortKey = 'no' | 'sup' | 'job' | 'net' | 'date' | 'status' | 'meth';
const SORT: Record<SortKey, (p: Po) => string | number> = {
  no: (p) => +String(p.no).replace(/\D/g, ''),
  sup: (p) => p.sup,
  job: (p) => p.j.no,
  net: (p) => poNet(p),
  date: (p) => +new Date(p.d),
  status: (p) => Object.keys(POST).indexOf(p.status),
  meth: (p) => p.type,
};
/** Sub filters inside a tab (poSubDefs). */
function subDefs(tab: string): [string, string, (p: Po) => boolean][] | null {
  const st = (p: Po) => poInv(p)?.st;
  if (tab === 'Received' || tab === 'Partially received')
    return [
      ['noinv', 'Awaiting invoice', (p) => !poInv(p)],
      ['check', 'Invoice to check', (p) => st(p) === 'To check' && !poHeld(p)],
      ['q', 'Invoice in query or on hold', (p) => ['Query', 'Credit requested'].includes(st(p) || '') || poHeld(p)],
      ['ok', 'Approved to pay', (p) => st(p) === 'Matched' && !poHeld(p)],
      ['paid', 'Paid', (p) => st(p) === 'Paid'],
    ];
  if (tab === 'query')
    return [
      ['po', 'Order query', (p) => !!p.query],
      ['inv', 'Invoice query', (p) => st(p) === 'Query'],
      ['cr', 'Credit requested', (p) => st(p) === 'Credit requested'],
    ];
  if (tab === 'Cancelled')
    return [
      ['canc', 'Cancelled', (p) => !p.declined],
      ['dec', 'Declined by the office', (p) => !!p.declined],
    ];
  return null;
}
const tabIs = (tab: string, p: Po) =>
  tab === 'appr'
    ? poNeedsAppr(p)
    : tab === 'query'
      ? poInQ(p)
      : tab === 'Cancelled'
        ? p.status === 'Cancelled'
        : p.status === tab && !poNeedsAppr(p);

function PoList() {
  const store = usePoStore();
  const ui = usePoUi();
  const [params, setParams] = useSearchParams();
  const [sel, setSel] = useState<string[]>([]);
  const view = params.get('view') === 'inv' ? 'inv' : 'po';
  const tab = params.get('tab') || 'all';
  const itab = params.get('itab') || 'all';
  const sub = params.get('sub') || '';
  const oks = params.get('oks') || '';
  const q = params.get('q') || '';
  const sups = params.getAll('sup');
  const meths = params.getAll('meth');
  const bys = params.getAll('by');
  const sort = ((params.get('sort') as SortKey) in SORT ? params.get('sort') : 'date') as SortKey;
  const dir =
    params.get('dir') === '1' ? 1 : params.get('dir') === '-1' ? -1 : sort === 'date' && !params.get('sort') ? -1 : 1;

  const set = (next: Record<string, string | string[] | null>) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        for (const [k, v] of Object.entries(next)) {
          n.delete(k);
          if (Array.isArray(v)) v.forEach((x) => n.append(k, x));
          else if (v) n.set(k, v);
        }
        if (!('pg' in next)) n.delete('pg');
        return n;
      },
      { replace: true },
    );

  const all = poAll();
  const ql = q.trim().toLowerCase();
  const base = all.filter(
    (p) =>
      (!sups.length || sups.includes(p.sup)) &&
      (!bys.length || bys.includes(p.by)) &&
      (!meths.length || meths.includes(POMETH[p.type] ? p.type : 'Other')) &&
      (!ql ||
        `${p.no} ${p.sup} ${p.j.gen ? p.gen + ' ' + (p.genNote || '') : p.j.no + ' ' + p.j.name + ' ' + p.j.cl + ' ' + p.j.site} ${p.items.map((i) => i.d).join(' ')} ${p.by} ${poInv(p)?.no || ''}`
          .toLowerCase()
          .includes(ql)),
  );
  const defs = subDefs(tab);
  const subOk = (p: Po) => {
    if (!defs || !sub) return true;
    const x = defs.find((d) => d[0] === sub);
    return !x || x[2](p);
  };
  const tabF = (p: Po) =>
    (tab === 'all' ||
      (tab === 'open'
        ? isOpen(p)
        : tab === 'appr'
          ? poNeedsAppr(p)
          : tab === 'query'
            ? poInQ(p)
            : tab === 'app'
              ? !!p.app
              : tab === 'ok'
                ? ['Raised', 'Sent'].includes(p.status) && !poNeedsAppr(p) && poOks(p, oks)
                : p.status === tab && !poNeedsAppr(p))) &&
    subOk(p);
  const list = base.filter(tabF).sort((x, y) => {
    const p = SORT[sort](x);
    const r = SORT[sort](y);
    return (p > r ? 1 : p < r ? -1 : 0) * dir;
  });
  const pages = Math.ceil(list.length / PG) || 1;
  let pg = Number(params.get('pg')) || 0;
  if (pg >= pages) pg = 0;

  /* tiles */
  const tile = (k: string, on: boolean, n: number, t: string, s: string, cls: string, go: () => void) => (
    <button key={k} className={`alrt ${cls} ${on ? 'on' : ''} ${n ? '' : 'zero'}`} aria-pressed={on} onClick={go}>
      <span className="an num">{n}</span>
      <span className="at">
        <b>{t}</b>
        <small>{s}</small>
      </span>
      {on && (
        <span className="ax">
          <Icon name="x" />
        </span>
      )}
    </button>
  );
  const toAll = () => set({ view: null, tab: null, itab: null, sub: null, oks: null });
  const openOn = view === 'po' && tab === 'open';
  const noinvOn = view === 'inv' && itab === 'none';
  const billOn = view === 'inv' && itab === 'act';
  const stale = supStale();

  const head = (
    <>
      <section className="attn" aria-label="Purchase orders to check">
        <div className="alerts">
          {tile('open', openOn, all.filter(isOpen).length, 'Awaiting delivery', 'Not all received', 'rams', () =>
            openOn ? toAll() : set({ view: null, tab: 'open', itab: null, sub: null }),
          )}
          {tile('noinv', noinvOn, all.filter(noInv).length, 'No invoice yet', 'Received, chase it', '', () =>
            noinvOn ? toAll() : set({ view: 'inv', itab: 'none', tab: null, sub: null }),
          )}
          {tile(
            'bill',
            billOn,
            all.filter((p) => bill(p) || noInv(p)).length,
            'Invoices to action',
            'To check or in query',
            '',
            () => (billOn ? toAll() : set({ view: 'inv', itab: 'act', tab: null, sub: null })),
          )}
          <div className="lpstat">
            <small>On order</small>
            <b className="num">{gbp(all.filter(isOpen).reduce((s, p) => s + poNet(p), 0))}</b>
          </div>
        </div>
        <span className="potopb">
          <button className="btn" onClick={() => ui.open({ k: 'sip' })}>
            <Icon name="doc" />
            <span>Log supplier invoice</span>
          </button>
          <RaiseBtn />
        </span>
      </section>
      {stale.length > 0 && (
        <div className="njnote amber stale">
          <Icon name="clock" />
          <span>
            <b>
              {stale.length} {stale.length === 1 ? 'query has' : 'queries or credit requests have'} had no reply for 3
              days or more.
            </b>{' '}
            The oldest has waited {stale[0].n} days.
          </span>
          <button type="button" className="btn sm" onClick={() => ui.open({ k: 'stale' })}>
            Show {stale.length === 1 ? 'it' : 'them'}
          </button>
        </div>
      )}
    </>
  );

  const seg = (
    <div className="seg" role="group" aria-label="What to list">
      <button
        type="button"
        className={view === 'inv' ? '' : 'on'}
        onClick={() => set({ view: null, tab: null, sub: null, itab: null })}
      >
        Orders<span className="segc num">{all.length}</span>
      </button>
      <button
        type="button"
        className={view === 'inv' ? 'on' : ''}
        onClick={() => set({ view: 'inv', tab: null, sub: null })}
      >
        Supplier invoices<span className="segc num">{all.filter((p) => poInv(p)).length}</span>
      </button>
    </div>
  );
  const anyF = sups.length || meths.length || bys.length || q;
  const clear = anyF ? (
    <button className="clearf" onClick={() => set({ sup: null, meth: null, by: null, q: null, sub: null })}>
      Clear filters
    </button>
  ) : null;
  const supDd = (
    <Dropdown
      multi
      search
      value={sups}
      onChange={(v) => set({ sup: v })}
      label={fLab(sups, 'All suppliers', 'suppliers')}
      options={[{ value: '', label: 'All suppliers' }, ...SUP_NAMES.map((x) => ({ value: x, label: x }))]}
    />
  );
  const search = (label: string) => (
    <label className={q ? 'fsearch hasq' : 'fsearch'}>
      <Icon name="search" />
      <input value={q} onChange={(e) => set({ q: e.target.value || null })} placeholder="" aria-label={label} />
      <button type="button" className="fsx" aria-label="Clear search" onClick={() => set({ q: null })}>
        <Icon name="x" />
      </button>
    </label>
  );

  const body =
    view === 'inv' ? (
      <InvList
        base={base}
        itab={itab}
        pgRaw={Number(params.get('pg')) || 0}
        set={set}
        seg={seg}
        clear={sups.length || q ? clear : null}
        supDd={supDd}
        search={search('Search invoices or purchase orders')}
      />
    ) : (
      <section className="card">
        <div className="tabs" role="tablist">
          {(
            [
              ['all', 'All', base.length, ''],
              [
                'ok',
                'Approved',
                base.filter((p) => ['Raised', 'Sent'].includes(p.status) && !poNeedsAppr(p)).length,
                POST.Raised[0],
              ],
              ...(['Partially received', 'Received'] as const).map(
                (k) => [k, k, base.filter((p) => p.status === k && !poNeedsAppr(p)).length, POST[k][0]] as const,
              ),
              ['query', 'In query', base.filter((p) => poInQ(p)).length, '#D64545'],
              ['Cancelled', 'Cancelled', base.filter((p) => p.status === 'Cancelled').length, POST.Cancelled[0]],
            ] as const
          ).map(([k, l, c, col]) => (
            <button
              key={k}
              className={tab === k ? 'tab on' : 'tab'}
              onClick={() => set({ tab: k === 'all' ? null : k, sub: null, oks: null })}
            >
              {col && <span className="sd" style={{ background: col }} />}
              {l}
              <span className="c num">{c}</span>
            </button>
          ))}
        </div>
        {defs && (
          <div className="subrow poiv" role="group" aria-label={tab === 'query' ? 'In query' : tab}>
            <span className="poivl">{tab === 'query' ? 'In query' : tab}</span>
            {[['', 'All', () => true] as [string, string, (p: Po) => boolean], ...defs].map(([k, l, fn]) => (
              <button
                key={k}
                type="button"
                className={sub === k ? 'sbt on' : 'sbt'}
                onClick={() => set({ sub: k || null })}
              >
                {l}
                <span className="c num">{base.filter((p) => tabIs(tab, p)).filter(fn).length}</span>
              </button>
            ))}
          </div>
        )}
        {tab === 'ok' && (
          <div className="subrow poiv" role="group" aria-label="Approved orders">
            <span className="poivl">Approved</span>
            {[
              ['', 'All'],
              ['Raised', 'Not sent'],
              ['Sent', 'Sent to supplier'],
              ['Collect', 'Ready to collect'],
            ].map(([k, l]) => (
              <button
                key={k}
                type="button"
                className={oks === k ? 'sbt on' : 'sbt'}
                onClick={() => set({ oks: k || null })}
              >
                {l}
                <span className="c num">
                  {base.filter((p) => ['Raised', 'Sent'].includes(p.status) && !poNeedsAppr(p) && poOks(p, k)).length}
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="filters">
          {seg}
          {clear}
          <div className="fgrp">
            <Dropdown
              multi
              value={bys}
              onChange={(v) => set({ by: v })}
              label={fLab(bys, 'All staff', 'staff')}
              options={[
                { value: '', label: 'All staff' },
                ...[...new Set(all.map((p) => p.by).filter(Boolean))].sort().map((x) => ({ value: x, label: x })),
              ]}
            />
            <Dropdown
              multi
              value={meths}
              onChange={(v) => set({ meth: v })}
              label={fLab(meths, 'All methods', 'methods')}
              options={[
                { value: '', label: 'All methods' },
                { value: 'Delivery', label: 'Delivery', sub: 'Supplier brings it' },
                { value: 'Collection', label: 'Collection', sub: 'We pick it up from the branch' },
                { value: 'Other', label: 'Other' },
              ]}
            />
            {supDd}
            {search('Search purchase orders')}
            <button
              className="btn sm"
              onClick={() =>
                downloadCsv(
                  'Purchase orders.csv',
                  ['PO', 'Supplier', 'Job', 'Client', 'Site', 'Items', 'Raised', 'Raised by', 'Net', 'Status'],
                  all.map((p) => [
                    p.no,
                    p.sup,
                    p.j.no,
                    p.j.cl,
                    p.j.site,
                    p.items.map((i) => i.d + ' x ' + i.qty).join('; '),
                    dmy(p.d),
                    p.by,
                    poNet(p).toFixed(2),
                    p.status,
                  ]),
                )
              }
            >
              <Icon name="down" />
              Export
            </button>
          </div>
        </div>
        {list.length ? (
          <>
            <div className="tw">
              <table className="jobs lpt">
                <colgroup>
                  <col style={{ width: 152 }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '16%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <Th k="no" l="PO" sort={sort} dir={dir} set={set} cls="lk1">
                      <span className="c-lk">
                        <input
                          type="checkbox"
                          aria-label="Select all"
                          checked={list.slice(pg * PG, pg * PG + PG).every((p) => sel.includes(p.no))}
                          onChange={(e) => {
                            const ids = list.slice(pg * PG, pg * PG + PG).map((p) => p.no);
                            setSel((s) =>
                              e.target.checked ? [...new Set([...s, ...ids])] : s.filter((x) => !ids.includes(x)),
                            );
                          }}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </span>
                    </Th>
                    <Th k="sup" l="Supplier" sort={sort} dir={dir} set={set} />
                    <Th k="job" l="Charged to" sort={sort} dir={dir} set={set} />
                    <th>Items</th>
                    <Th k="meth" l="Delivery method" sort={sort} dir={dir} set={set} />
                    <Th k="date" l="Raised" sort={sort} dir={dir} set={set} />
                    <Th k="net" l="Net" sort={sort} dir={dir} set={set} />
                    <Th k="status" l="Status" sort={sort} dir={dir} set={set} />
                    <th>Supplier invoice</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.slice(pg * PG, pg * PG + PG).map((p) => (
                    <PoRow
                      key={p.no}
                      p={p}
                      sel={sel.includes(p.no)}
                      onSel={(on) => setSel((s) => (on ? [...s, p.no] : s.filter((x) => x !== p.no)))}
                    />
                  ))}
                </tbody>
                <Totals
                  rows={list.slice(pg * PG, pg * PG + PG)}
                  sel={sel}
                  paged={pages > 1}
                  cols={10}
                  money={{ 6: (p) => poNet(p) }}
                />
              </table>
            </div>
            {pages > 1 && <Pager pg={pg} pages={pages} n={list.length} go={(n) => set({ pg: String(n) })} />}
            <div className="lpfoot">
              <span>
                {list.length} purchase order{list.length === 1 ? '' : 's'}
              </span>
              <span className="grow" />
              <span>
                Net{' '}
                <b className="num">
                  {gbp(list.filter((p) => p.status !== 'Cancelled').reduce((s, p) => s + poNet(p), 0))}
                </b>
              </span>
            </div>
          </>
        ) : (
          <div className="empty">
            <b>{all.length ? 'No purchase orders match these filters' : 'No purchase orders yet'}</b>
            <p>Raise one here, or from the Purchase orders tab inside a job.</p>
          </div>
        )}
      </section>
    );

  return (
    <>
      <Topbar title="Purchase orders" />
      {head}
      {store.loaded ? body : <PoLoading err={store.err} />}
    </>
  );
}

/** Raise PO: for a job, or not for a job. */
function RaiseBtn() {
  const ui = usePoUi();
  return (
    <button
      className="btn go"
      onClick={(e) =>
        ui.menu(e.currentTarget, [
          { h: 'For a job', f: () => ui.open({ k: 'jobs' }) },
          {
            h: (
              <>
                Not for a job
                <br />
                <small className="muted">Van stock, tools, PPE, office</small>
              </>
            ),
            f: () => ui.open({ k: 'gen' }),
          },
        ])
      }
    >
      <Icon name="plus" />
      <span>Raise PO</span>
    </button>
  );
}

function Th({
  k,
  l,
  sort,
  dir,
  set,
  cls,
  children,
}: {
  k: SortKey;
  l: string;
  sort: SortKey;
  dir: number;
  set: (n: Record<string, string | null>) => void;
  cls?: string;
  children?: ReactNode;
}) {
  const on = sort === k;
  return (
    <th
      className={['sortable', cls, on && 'sorted'].filter(Boolean).join(' ')}
      aria-sort={on ? (dir > 0 ? 'ascending' : 'descending') : 'none'}
      onClick={() => set({ sort: k, dir: on ? String(-dir) : '1' })}
    >
      {children}
      {l}
      <span className="ar">{on && dir < 0 ? '↓' : '↑'}</span>
    </th>
  );
}

export function Pager({ pg, pages, n, go }: { pg: number; pages: number; n: number; go: (n: number) => void }) {
  return (
    <div className="rcpg">
      <button type="button" className="circ xs" disabled={!pg} aria-label="Previous page" onClick={() => go(pg - 1)}>
        ‹
      </button>
      <span className="num">
        {pg * PG + 1} to {Math.min(n, pg * PG + PG)} of {n}
      </span>
      <button
        type="button"
        className="circ xs"
        disabled={pg >= pages - 1}
        aria-label="Next page"
        onClick={() => go(pg + 1)}
      >
        ›
      </button>
    </div>
  );
}

/** The totals row the prototype adds under list tables: this page, or the ticked rows. */
function Totals({
  rows,
  sel,
  paged,
  cols,
  money,
  cls = {},
}: {
  rows: Po[];
  sel: string[];
  paged: boolean;
  cols: number;
  money: Record<number, (p: Po) => number>;
  cls?: Record<number, string>;
}) {
  const picked = rows.filter((p) => sel.includes(p.no));
  const use = picked.length ? picked : rows;
  return (
    <tfoot>
      <tr className="ltot">
        {Array.from({ length: cols }, (_, i) => {
          const f = money[i];
          if (f) {
            const s = use.reduce((a, p) => a + f(p), 0);
            return (
              <td key={i} className={cls[i] ?? 'num'}>
                <b className="num">
                  {s < 0 ? '−' : ''}
                  {gbp(Math.abs(s))}
                </b>
              </td>
            );
          }
          return (
            <td key={i}>
              {i === 0 && (
                <b>{picked.length ? `Total of ${picked.length} ticked` : paged ? 'Total, this page' : 'Total'}</b>
              )}
            </td>
          );
        })}
      </tr>
    </tfoot>
  );
}

const stopRow = (e: MouseEvent) => !!(e.target as HTMLElement).closest('button,a,input,select,label,.dd');

function PoRow({ p, sel, onSel }: { p: Po; sel: boolean; onSel: (on: boolean) => void }) {
  const a = usePoActions();
  const navigate = useNavigate();
  const age = Math.max(0, -daysTo(p.d));
  const n = p.items.length;
  const need = poNeedsAppr(p);
  const lim = poLimitOf(p);
  const j = p.j;
  const notSent = p.status === 'Raised' && p.type !== 'Collection' && !p.declined;
  const done = ['Received', 'Cancelled'].includes(p.status);
  const sp = (l: string, go: () => void) => (
    <span className="posplit plain">
      <button type="button" className="btn sm " onClick={go}>
        {l}
      </button>
      <button
        type="button"
        className="btn sm "
        aria-label={`More options for ${p.no}`}
        onClick={(e) => a.moreMenu(e.currentTarget, p.no)}
      >
        <Icon name="chev" />
      </button>
    </span>
  );
  return (
    <tr
      tabIndex={0}
      className={[p.status === 'Cancelled' && 'lpx', sel && 'sel'].filter(Boolean).join(' ')}
      onClick={(e) => {
        if (!stopRow(e)) a.view(p.no);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) a.view(p.no);
      }}
    >
      <td className="c-no lk1">
        <span className="c-lk">
          <input type="checkbox" aria-label="Select row" checked={sel} onChange={(e) => onSel(e.target.checked)} />
        </span>
        <div className="jt">
          <b className="num">{p.no}</b>
        </div>
        {p.app && (
          <div className="flags">
            <span className="flag">
              <Icon name="phone" />
              Engineer app
            </span>
          </div>
        )}
      </td>
      <td className="cl">
        <button
          type="button"
          className="lnk posup"
          title={`Open ${p.sup}`}
          onClick={() => navigate(`/suppliers/${encodeURIComponent(p.sup)}`)}
        >
          {p.sup}
        </button>
      </td>
      <td>
        <div className="pofor">
          {j.gen ? (
            <>
              <span className="pogen">{p.gen}</span>
              <b>{p.genNote || 'Not for a job'}</b>
              <small>ION Group</small>
            </>
          ) : (
            <>
              <TypeTag type={j.type!} l={TYPE_L[j.type!]} />
              <b>
                <button
                  type="button"
                  className="lnk num"
                  title={`Open job ${j.no}`}
                  onClick={() => navigate(`/jobs/${j.no}`)}
                >
                  {j.no}
                </button>{' '}
                {jobName(j)}
              </b>
              <small>
                {j.cl}, {j.site}
              </small>
            </>
          )}
        </div>
      </td>
      <td title={p.items.map((i) => `${i.qty} × ${i.d}`).join('\n')}>
        <b className="num">
          {n} item{n === 1 ? '' : 's'}
        </b>
        <small className="lps lpi1">
          {p.items[0] ? p.items[0].qty + ' × ' + p.items[0].d : ''}
          {n > 1 ? `, +${n - 1} more` : ''}
        </small>
      </td>
      <td>
        {done ? (
          <PoMeth p={p} />
        ) : (
          <button
            type="button"
            className="postb"
            style={{ color: (POMETH[p.type] || POMETH.Other)[3] }}
            aria-label={`Change delivery method of ${p.no}, now ${p.type}`}
            onClick={(e) => a.methMenu(e.currentTarget, p.no)}
          >
            <PoMeth p={p} />
            <Icon name="chev" />
          </button>
        )}
      </td>
      <td className="sch">
        <div className="poby">
          <PoWho name={p.by} />
          <b>{dmy(p.d)}</b>
        </div>
      </td>
      <td className="num">
        <b>{gbp(poNet(p))}</b>
      </td>
      <td>
        {need ? (
          <Och t={['#D64545', '#FCEBEA', '#A92F2F']} l="Needs approval" />
        ) : (
          <>
            <button
              type="button"
              className="postb"
              style={{ color: (POST[p.status] || POST.Raised)[2] }}
              title={[
                p.rec ? `${p.rec.how}${p.rec.by ? ' by ' + p.rec.by : ''}, ${dmy(p.rec.d)}` : '',
                p.app && p.appr ? `Approved by ${p.appr.by}, ${dmy(p.appr.d)}` : '',
              ]
                .filter(Boolean)
                .join('. ')}
              aria-label={`Change status of ${p.no}, now ${p.status === 'Raised' ? (p.type === 'Collection' ? 'Ready to collect' : 'Approved, not sent') : p.status}`}
              onClick={(e) => a.statusMenu(e.currentTarget, p.no)}
            >
              {notSent ? <Och t={POST.Raised} l="Approved" /> : <PoChip2 p={p} />}
              <Icon name="chev" />
            </button>
            {notSent && <small className="pons">Not sent yet</small>}
          </>
        )}
        {p.query && (
          <span
            className="poq"
            title={p.query.why + (p.query.note ? ': ' + p.query.note : '')}
            onClick={() => a.view(p.no)}
          >
            <Icon name="alert" />
            In query: {p.query.why.toLowerCase()}
          </span>
        )}
        {need ? (
          <small className="lps">
            {p.hold
              ? 'Approval withdrawn, ' + dmy(p.hold.d)
              : lim
                ? 'Over £' + lim + ' limit'
                : 'No PO limit set for ' + first(p.by || 'them')}
          </small>
        ) : p.app && !p.appr && p.status === 'Raised' ? (
          isFinite(lim) ? (
            <small className="lps">Within £{lim} limit</small>
          ) : null
        ) : isOpen(p) && age >= 3 ? (
          <small className="lpr">{age} days, not received</small>
        ) : null}
      </td>
      <td>
        <button type="button" className="poinvb" title={`Supplier invoice for ${p.no}`} onClick={() => a.invOpen(p.no)}>
          <PoInvCell p={p} />
        </button>
      </td>
      <td>
        <div className="ivact poact">
          <button
            type="button"
            className="circ sm"
            title="View the purchase order"
            aria-label={`View purchase order ${p.no}`}
            onClick={() => a.doc(p.no)}
          >
            <Icon name="eye" />
          </button>
          {need ? (
            <span className="posplit">
              <button
                type="button"
                className="btn sm go"
                title={
                  p.type === 'Collection'
                    ? 'Approve. The engineer is told it is ready to collect'
                    : 'Approve and open the email to the supplier'
                }
                onClick={() => a.approve(p.no, true, true)}
              >
                Approve
              </button>
              <button
                type="button"
                className="btn sm go"
                aria-label="More approval options"
                onClick={(e) => a.apprMenu(e.currentTarget, p.no, true)}
              >
                <Icon name="chev" />
              </button>
            </span>
          ) : p.status === 'Cancelled' ? (
            <button type="button" className="btn sm" onClick={() => a.reinstate(p.no)}>
              Reinstate
            </button>
          ) : isOpen(p) ? (
            sp('Receive', () => a.receive(p.no))
          ) : (
            sp(poInvLabel(p), () => a.invOpen(p.no))
          )}
          {done ? (
            <span />
          ) : (
            <button
              type="button"
              className="circ sm pox"
              title="Cancel purchase order"
              aria-label={`Cancel purchase order ${p.no}`}
              onClick={() => a.cancel(p.no)}
            >
              <Icon name="x" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

const ITABS: [string, string][] = [
  ['all', 'All invoices'],
  ['act', 'Needs action'],
  ['none', 'Awaiting invoice'],
  ['To check', 'To check'],
  ['Matched', 'Approved to pay'],
  ['Paid', 'Paid'],
  ['Query', 'In query'],
  ['Credit requested', 'Credit requested'],
];
const ICOL: Record<string, string> = {
  act: '#D64545',
  none: '#E39B2D',
  'To check': '#E39B2D',
  Matched: '#3D7CC0',
  Paid: '#2E9A5B',
  Query: '#D64545',
  'Credit requested': '#7A62C2',
};

/** The Supplier invoices view (poInvList). */
function InvList({
  base,
  itab,
  pgRaw,
  set,
  seg,
  clear,
  supDd,
  search,
}: {
  base: Po[];
  itab: string;
  pgRaw: number;
  set: (n: Record<string, string | string[] | null>) => void;
  seg: ReactNode;
  clear: ReactNode;
  supDd: ReactNode;
  search: ReactNode;
}) {
  const a = usePoActions();
  const ui = usePoUi();
  const navigate = useNavigate();
  const [sel, setSel] = useState<string[]>([]);
  const rows = base.filter((p) => poInv(p) || noInv(p));
  const st = (p: Po) => (noInv(p) ? 'none' : poInv(p)!.st);
  const tf = (p: Po, k: string) =>
    k === 'all'
      ? st(p) !== 'none'
      : k === 'act'
        ? ['none', 'To check', 'Query', 'Credit requested'].includes(st(p))
        : st(p) === k;
  const list = rows
    .filter((p) => tf(p, itab))
    .sort((x, y) => {
      const i = poInv(x);
      const k = poInv(y);
      return (k ? +new Date(k.d) : +new Date(y.d)) - (i ? +new Date(i.d) : +new Date(x.d));
    });
  const pages = Math.ceil(list.length / PG) || 1;
  const pg = pgRaw >= pages ? 0 : pgRaw;
  const page = list.slice(pg * PG, pg * PG + PG);
  const tot = list.filter((p) => poInv(p) && poInv(p)!.st !== 'Paid').reduce((s, p) => s + poInvDue(poInv(p)!), 0);

  /** listCsv: what the table shows, the ticked rows or every page. */
  const exportCsv = () => {
    const picked = list.filter((p) => sel.includes(p.no));
    const rows = (picked.length ? picked : list).map((p) => {
      const i = poInv(p);
      const j = p.j;
      const due = i ? poInvDue(i) : 0;
      const diff = i ? +(due - i.poAmt).toFixed(2) : 0;
      const wait = i ? poInvWait(i) : null;
      return [
        i ? i.no : 'Not in yet',
        p.sup,
        [p.no, p.status + (p.rec ? ', ' + dmy(p.rec.d) : '')].join('; '),
        j.gen
          ? [p.gen, p.genNote || 'Not for a job'].join('; ')
          : [TYPE_L[j.type!], `${j.no} ${jobName(j)}`].join('; '),
        i
          ? [dmy(i.d), ...(i.due && i.st !== 'Paid' ? ['Due ' + dmy(i.due)] : [])].join('; ')
          : `${Math.max(0, -daysTo(p.rec ? p.rec.d : p.d))} days since received`,
        gbp(poTotal(p)),
        i
          ? [
              gbp(i.amt),
              ...(i.credit ? ['less credit ' + gbp(i.credit)] : []),
              ...(Math.abs(diff) >= 0.01 ? [`${diff > 0 ? '+' : '−'}${gbp(Math.abs(diff))} against PO`] : []),
            ].join('; ')
          : '',
        [
          poHeld(p) ? 'On hold, PO in query' : !i ? 'Awaiting invoice' : invStLabel(i.st),
          ...(i && ['Query', 'Credit requested'].includes(i.st) && wait
            ? [`Waiting ${wait.n} day${wait.n === 1 ? '' : 's'}${wait.chased ? ', chased' : ''}`]
            : []),
        ].join('; '),
      ];
    });
    downloadCsv(
      `pos${picked.length ? ' selected' : ''}.csv`,
      ['Invoice', 'Supplier', 'Purchase order', 'Charged to', 'Invoice date', 'PO total', 'Invoice total', 'Stage'],
      rows,
    );
  };

  const act = (p: Po, k: string) => {
    const i = poInv(p);
    if ((k === 'Approve' || k === 'Mark paid') && poHeld(p)) return a.invOpen(p.no);
    if (k === 'Approve' && p.status !== 'Received') return a.invOpen(p.no);
    if (k === 'Approve' && i) {
      mutate(() => {
        i.st = 'Matched';
        poInvNote(i, 'Approved to pay');
        poLog(p, `Supplier invoice ${i.no} approved to pay, ${gbp(poInvDue(i))}`);
      });
      return ui.toast(`${i.no} approved to pay`);
    }
    if (k === 'Mark paid' && i) {
      mutate(() => {
        i.st = 'Paid';
        poInvNote(i, `Paid, ${gbp(poInvDue(i))}`);
        poLog(p, `Supplier invoice ${i.no} paid`);
      });
      return ui.toast(`${i.no} marked as paid`);
    }
    a.invOpen(p.no);
  };

  return (
    <section className="card">
      <div className="tabs" role="tablist">
        {ITABS.map(([k, l]) => (
          <button
            key={k}
            className={itab === k ? 'tab on' : 'tab'}
            onClick={() => set({ itab: k === 'all' ? null : k })}
          >
            {ICOL[k] && <span className="sd" style={{ background: ICOL[k] }} />}
            {l}
            <span className="c num">{rows.filter((p) => tf(p, k)).length}</span>
          </button>
        ))}
      </div>
      <div className="filters">
        {seg}
        {clear}
        <div className="fgrp fgr15">
          {supDd}
          {search}
          <button
            type="button"
            className="btn sm lcsv"
            title={sel.length ? 'Download the ticked rows as a spreadsheet' : 'Download this list as a spreadsheet'}
            onClick={exportCsv}
          >
            <Icon name="down" />
            Export{sel.length ? ` (${sel.length})` : ''}
          </button>
        </div>
      </div>
      {list.length ? (
        <>
          <div className="tw">
            <table className="jobs lpt">
              <colgroup>
                <col style={{ width: 152 }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '8%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th className="lk1">
                    <span className="c-lk">
                      <input
                        type="checkbox"
                        aria-label="Select all"
                        checked={page.every((p) => sel.includes(p.no))}
                        onChange={(e) => {
                          const ids = page.map((p) => p.no);
                          setSel((s) =>
                            e.target.checked ? [...new Set([...s, ...ids])] : s.filter((x) => !ids.includes(x)),
                          );
                        }}
                      />
                    </span>
                    Invoice
                  </th>
                  <th>Supplier</th>
                  <th>Purchase order</th>
                  <th>Charged to</th>
                  <th>Invoice date</th>
                  <th>PO total</th>
                  <th>Invoice total</th>
                  <th>Stage</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {page.map((p) => {
                  const j = p.j;
                  const i = poInv(p);
                  const due = i ? poInvDue(i) : 0;
                  const diff = i ? +(due - i.poAmt).toFixed(2) : 0;
                  const off = Math.abs(diff) >= 0.01;
                  const s0 = st(p);
                  const held = poHeld(p);
                  const wait = i ? poInvWait(i) : null;
                  const ac: [string, string] | null =
                    held || (s0 === 'To check' && p.status !== 'Received')
                      ? ['Review', '']
                      : s0 === 'none' || !i
                        ? ['Log invoice', 'go']
                        : s0 === 'To check'
                          ? [off ? 'Sort out' : 'Approve', off ? '' : 'go']
                          : s0 === 'Matched'
                            ? ['Mark paid', 'go']
                            : s0 === 'Paid'
                              ? null
                              : ['Review', ''];
                  const on = sel.includes(p.no);
                  return (
                    <tr
                      key={p.no}
                      tabIndex={0}
                      className={on ? 'sel' : undefined}
                      onClick={(e) => {
                        if (!stopRow(e)) a.invOpen(p.no);
                      }}
                    >
                      <td className="c-no lk1">
                        <span className="c-lk">
                          <input
                            type="checkbox"
                            aria-label="Select row"
                            checked={on}
                            onChange={(e) =>
                              setSel((s) => (e.target.checked ? [...s, p.no] : s.filter((x) => x !== p.no)))
                            }
                          />
                        </span>
                        <div className="jt">
                          <b className="num">{i ? i.no : <span className="muted">Not in yet</span>}</b>
                        </div>
                      </td>
                      <td className="cl">
                        <b>{p.sup}</b>
                      </td>
                      <td>
                        <button type="button" className="lnk num" onClick={() => a.view(p.no)}>
                          {p.no}
                        </button>
                        <small className="lps">
                          {p.status}
                          {p.rec ? ', ' + dmy(p.rec.d) : ''}
                        </small>
                      </td>
                      <td>
                        <div className="pofor">
                          {j.gen ? (
                            <>
                              <span className="pogen">{p.gen}</span>
                              <b>{p.genNote || 'Not for a job'}</b>
                            </>
                          ) : (
                            <>
                              <TypeTag type={j.type!} l={TYPE_L[j.type!]} />
                              <b>
                                <button
                                  type="button"
                                  className="lnk num"
                                  title={`Open job ${j.no}`}
                                  onClick={() => navigate(`/jobs/${j.no}`)}
                                >
                                  {j.no}
                                </button>{' '}
                                {jobName(j)}
                              </b>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="sch">
                        <b>{i ? dmy(i.d) : ''}</b>
                        {i && i.due && i.st !== 'Paid' && (
                          <small className={new Date(i.due) < NOW ? 'lpr' : ''}>Due {dmy(i.due)}</small>
                        )}
                        {!i && <small>{Math.max(0, -daysTo(p.rec ? p.rec.d : p.d))} days since received</small>}
                      </td>
                      <td className="num">{gbp(poTotal(p))}</td>
                      <td className="num">
                        {i && (
                          <>
                            <b>{gbp(i.amt)}</b>
                            {i.credit ? <small className="lps">less credit {gbp(i.credit)}</small> : null}
                            {off && (
                              <small className={diff > 0 ? 'lpr' : 'lps'}>
                                {diff > 0 ? '+' : '−'}
                                {gbp(Math.abs(diff))} against PO
                              </small>
                            )}
                          </>
                        )}
                      </td>
                      <td>
                        {held ? <HoldChip /> : s0 === 'none' || !i ? <AwaitChip /> : <InvChip s={i.st} />}
                        {i && ['Query', 'Credit requested'].includes(i.st) && wait && (
                          <small className={wait.n >= 7 ? 'lpr' : 'lps'} style={{ display: 'block', marginTop: 3 }}>
                            Waiting {wait.n} day{wait.n === 1 ? '' : 's'}
                            {wait.chased ? ', chased' : ''}
                          </small>
                        )}
                      </td>
                      <td>
                        <div className="ivact">
                          {ac && (
                            <button type="button" className={`btn sm ${ac[1]}`} onClick={() => act(p, ac[0])}>
                              {ac[0]}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <Totals
                rows={page}
                sel={sel}
                paged={pages > 1}
                cols={9}
                money={{ 5: (p) => poTotal(p), 6: (p) => poInv(p)?.amt ?? 0 }}
              />
            </table>
          </div>
          {pages > 1 && <Pager pg={pg} pages={pages} n={list.length} go={(n) => set({ pg: String(n) })} />}
          <div className="lpfoot">
            <span>
              {itab === 'none'
                ? `${list.length} purchase order${list.length === 1 ? '' : 's'} with no invoice yet`
                : `${list.length} line${list.length === 1 ? '' : 's'}`}
            </span>
            <span className="grow" />
            <span>
              Still to pay <b className="num">{gbp(tot)}</b>
            </span>
          </div>
        </>
      ) : (
        <div className="empty">
          <b>Nothing at this stage</b>
          <p>Supplier invoices appear here once a PO is received or an invoice is logged.</p>
        </div>
      )}
    </section>
  );
}
