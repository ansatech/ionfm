import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Topbar } from '../../components/layout/Topbar';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/toastContext';
import { downloadCsv } from '../../lib/csv';
import { AjTag, CondChip, WarrTag } from './AssetBits';
import { startJobFromAssets, startQuoteFromAssets } from './assetActions';
import { ATYPES, CONDS, DAY, dmy, inWarr, isOverdue, lastFailed, toAsset, type Asset } from './assetModel';
import { useAssets, useJobsFromAssets } from './assetsApi';
import { ajText } from './assetText';
import { AssetFormModal } from './AssetFormModal';

type Due = '' | 'over' | 'soon' | 'fail' | 'repl';
type SortKey = 'name' | 'type' | 'client' | 'cond' | 'last' | 'next' | 'repl' | 'make';

const DUES = new Set(['over', 'soon', 'fail', 'repl']);
/** A date for sorting; no date sorts after every date. */
const t = (d: Date | null) => (d ? +d : Number.MAX_SAFE_INTEGER);
const SORT_KEY: Record<SortKey, (a: Asset) => string | number> = {
  name: (a) => a.name.toLowerCase(),
  type: (a) => a.type,
  client: (a) => a.client.name + a.site.name,
  cond: (a) => CONDS.indexOf(a.cond),
  last: (a) => t(a.last),
  next: (a) => t(a.next),
  repl: (a) => t(a.repl),
  make: (a) => (a.make + a.model).toLowerCase(),
};
const SORTS = new Set(Object.keys(SORT_KEY));
const TABS: [Due, string, string | null][] = [
  ['', 'All assets', null],
  ['over', 'Overdue', '#D64545'],
  ['soon', 'Due in 30 days', '#E39B2D'],
  ['fail', 'Failed', '#B33A3A'],
  ['repl', 'Replacement due', '#7A62C2'],
];
const PG = 50;

/** The prototype's fLab: "All clients", the one picked, or "3 clients". */
const fLab = (v: string[], all: string, many: string, nm?: (k: string) => string) =>
  !v.length ? all : v.length === 1 ? (nm ? nm(v[0]) : v[0]) : `${v.length} ${many}`;

/** Assets list (the prototype's renderAssets). */
export function AssetsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const q0 = useAssets();
  const ASSETS = useMemo(() => (q0.data ?? []).map(toAsset), [q0.data]);
  const [params, setParams] = useSearchParams();
  const cl = params.getAll('cl');
  const si = params.getAll('si');
  const ty = params.getAll('ty');
  const co = params.getAll('co');
  const due = (DUES.has(params.get('due') ?? '') ? params.get('due') : '') as Due;
  const q = params.get('q') ?? '';
  const sort = (SORTS.has(params.get('sort') ?? '') ? params.get('sort') : 'next') as SortKey;
  const dir = params.get('dir') === 'desc' ? -1 : 1;
  const [sel, setSel] = useState<number[]>([]);
  const [abOpen, setAbOpen] = useState(false);
  const [multi, setMulti] = useState<Asset[] | null>(null);
  const [adding, setAdding] = useState(false);
  const abRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!abOpen) return;
    const close = (e: MouseEvent) => {
      if (!abRef.current?.contains(e.target as Node)) setAbOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [abOpen]);

  const now = new Date();
  const IN30 = new Date(+now + 30 * DAY);
  const IN12 = new Date(+now + 365 * DAY);
  const DUE: Record<Exclude<Due, ''>, (a: Asset) => boolean> = {
    fail: lastFailed,
    over: isOverdue,
    soon: (a) => !!a.next && a.next >= now && a.next <= IN30,
    repl: (a) => (!!a.repl && a.repl <= IN12) || a.cond === 'Replace',
  };
  const clients = [...new Map(ASSETS.map((a) => [String(a.client.id), a.client.name])).entries()].sort((x, y) =>
    x[1].localeCompare(y[1]),
  );
  const siteNames = new Map(ASSETS.map((a) => [String(a.site.id), a.site.name]));
  const siteName = (s: string) => siteNames.get(s) ?? s;
  const clientName = (c: string) => clients.find(([k]) => k === c)?.[1] ?? c;
  const types = [...new Set([...ATYPES, ...ASSETS.map((a) => a.type)])];

  const inF = (v: string[], x: string) => !v.length || v.includes(x);
  const ql = q.trim().toLowerCase();
  const list = ASSETS.filter(
    (a) =>
      inF(cl, String(a.client.id)) &&
      inF(si, String(a.site.id)) &&
      inF(ty, a.type) &&
      inF(co, a.cond) &&
      (!due || DUE[due](a)) &&
      (!ql ||
        [a.name, a.no, a.type, a.loc, a.make, a.model, a.client.name, a.site.name, a.desc]
          .join(' ')
          .toLowerCase()
          .includes(ql)),
  ).sort((x, y) => {
    const p = SORT_KEY[sort](x);
    const r = SORT_KEY[sort](y);
    return (p < r ? -1 : p > r ? 1 : 0) * dir;
  });
  const cnt = (k: Exclude<Due, ''>) => ASSETS.filter(DUE[k]).length;
  const noJobSoon = ASSETS.filter(DUE.soon).filter((a) => !a.openJob).length;
  const any = q || cl.length || si.length || ty.length || co.length || due;
  const pages = Math.max(1, Math.ceil(list.length / PG));
  const pg = Math.min(Number(params.get('pg')) || 0, pages - 1);
  const page = list.slice(pg * PG, pg * PG + PG);
  const picked = page.filter((a) => sel.includes(a.id));

  const toggleDue = (k: Due) => set({ due: due === k ? null : k || null });
  const sortBy = (k: SortKey) => set({ sort: k, dir: sort === k && dir > 0 ? 'desc' : null, pg: String(pg) });
  const th = (k: SortKey, l: string) => (
    <th className={sort === k ? 'sortable sorted' : 'sortable'} onClick={() => sortBy(k)}>
      {l}
      <span className="ar">{sort === k && dir < 0 ? '↓' : '↑'}</span>
    </th>
  );
  const tile = (k: 'over' | 'soon' | 'fail', cls: string, b: string, s: string) => (
    <button
      type="button"
      className={['alrt', cls, due === k && 'on', !cnt(k) && 'zero'].filter(Boolean).join(' ')}
      onClick={() => toggleDue(k)}
    >
      <span className="an num">{cnt(k)}</span>
      <span className="at">
        <b>{b}</b>
        <small>{s}</small>
      </span>
    </button>
  );

  const exportCsv = () => {
    const rows = (picked.length ? picked : list).map((a) => [
      [a.name, a.no + (lastFailed(a) ? ' Failed' : ''), ...(inWarr(a) ? ['In warranty'] : [])].join('; '),
      a.type,
      `${a.site.name}; ${a.client.name}${a.loc ? ', ' + a.loc : ''}`,
      `${a.make}; ${a.model}`,
      a.cond,
      dmy(a.last),
      [dmy(a.next), isOverdue(a) ? 'Overdue' : a.freq, ...ajText(a)].filter(Boolean).join('; '),
      dmy(a.repl),
    ]);
    downloadCsv(
      `Assets${picked.length ? ' selected' : ''}.csv`,
      [
        'Asset',
        'Type',
        'Client and site',
        'Make and model',
        'Condition',
        'Last service',
        'Next service',
        'Replacement due',
      ],
      rows,
    );
  };

  const bulk = (what: 'job' | 'quote') => {
    setAbOpen(false);
    const as = sel.map((id) => ASSETS.find((a) => a.id === id)).filter((a): a is Asset => !!a);
    if (!as.length) return;
    const sites = new Set(as.map((a) => a.site.id));
    if (what === 'quote') {
      if (sites.size > 1) return toast('A quote is for one site. Select assets from a single site', { warn: true });
      const r = startQuoteFromAssets(as, false);
      if (!r) {
        toast('Finish or cancel the new job first', { warn: true });
        return navigate('/jobs/new');
      }
      setSel([]);
      toast(r.msg, { warn: r.warn });
      return navigate('/jobs/new');
    }
    if (sites.size > 1) return setMulti(as);
    setSel([]);
    toast(startJobFromAssets(as));
    navigate('/jobs/new');
  };

  const sitesInClients = [...new Set(ASSETS.filter((a) => inF(cl, String(a.client.id))).map((a) => String(a.site.id)))];
  const allOnPage = page.length > 0 && page.every((a) => sel.includes(a.id));

  return (
    <>
      <Topbar title="Assets" />
      <section className="attn">
        <div className="alerts">
          {tile('over', 'overdue', 'Services overdue', 'Next service date has passed')}
          {tile('soon', 'rams', 'Due in 30 days', noJobSoon ? `${noJobSoon} with no job yet` : 'All have a job')}
          {tile('fail', 'failed', 'Failed last service', 'Remedials to quote or book')}
        </div>
        {sel.length > 0 && (
          <div className="abulk3">
            <b className="num">{sel.length}</b>
            <span>selected</span>
            <button
              type="button"
              className="lnk"
              onClick={() => {
                setSel([]);
                setAbOpen(false);
              }}
            >
              Clear
            </button>
            <div className="abwrap" ref={abRef}>
              <button type="button" className="btn go" onClick={() => setAbOpen((o) => !o)}>
                <Icon name="plus" />
                Create
                <Icon name="chev" />
              </button>
              {abOpen && (
                <div className="abpop">
                  <button type="button" onClick={() => bulk('job')}>
                    <Icon name="jobs" />
                    <span>
                      <b>Create job</b>
                      <small>One job for the selected assets</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => bulk('quote')}>
                    <Icon name="doc" />
                    <span>
                      <b>Create quote</b>
                      <small>Quote the selected assets</small>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
        <button type="button" className="btn go" onClick={() => setAdding(true)}>
          <Icon name="plus" />
          <span>Add asset</span>
        </button>
      </section>
      <section className="card">
        <div className="tabs atabs" role="tablist">
          {TABS.map(([k, l, c]) => (
            <button
              key={k || 'all'}
              type="button"
              className={due === k ? 'tab on' : 'tab'}
              onClick={() => set({ due: k || null })}
            >
              {c && <span className="sd" style={{ background: c }} />}
              {l}
              <span className="c num">{k ? cnt(k) : ASSETS.length}</span>
            </button>
          ))}
        </div>
        <div className="filters">
          {any ? (
            <button
              type="button"
              className="clearf"
              onClick={() => set({ q: null, cl: null, si: null, ty: null, co: null, due: null })}
            >
              Clear filters
            </button>
          ) : null}
          <div className="fgrp fgr15">
            <Dropdown
              multi
              search
              ariaLabel="Clients"
              value={cl}
              label={fLab(cl, 'All clients', 'clients', clientName)}
              onChange={(v) => set({ cl: v })}
              options={[{ value: '', label: 'All clients' }, ...clients.map(([v, l]) => ({ value: v, label: l }))]}
            />
            <Dropdown
              multi
              search
              ariaLabel="Sites"
              value={si}
              label={fLab(si, 'All sites', 'sites', siteName)}
              onChange={(v) => set({ si: v })}
              options={[
                { value: '', label: 'All sites' },
                ...sitesInClients.map((s) => ({ value: s, label: siteName(s) })),
              ]}
            />
            <Dropdown
              multi
              search
              ariaLabel="Types"
              value={ty}
              label={fLab(ty, 'All types', 'types')}
              onChange={(v) => set({ ty: v })}
              options={[{ value: '', label: 'All types' }, ...types.map((x) => ({ value: x, label: x }))]}
            />
            <Dropdown
              multi
              ariaLabel="Condition"
              value={co}
              label={fLab(co, 'Any condition', 'conditions')}
              onChange={(v) => set({ co: v })}
              options={[{ value: '', label: 'Any condition' }, ...CONDS.map((c) => ({ value: c, label: c }))]}
            />
            <SearchField value={q} onChange={(v) => set({ q: v || null })} placeholder="Search assets" />
            <button
              type="button"
              className="btn sm lcsv"
              title={
                picked.length ? 'Download the ticked rows as a spreadsheet' : 'Download this list as a spreadsheet'
              }
              disabled={!list.length}
              onClick={exportCsv}
            >
              <Icon name="down" />
              Export{picked.length ? ` (${picked.length})` : ''}
            </button>
          </div>
        </div>
        {q0.isLoading ? (
          <div className="empty2">
            <b>Loading assets…</b>
          </div>
        ) : q0.isError ? (
          <div className="empty2">
            <b>Assets could not be loaded</b>
            <p>{(q0.error as Error).message}</p>
            <button type="button" className="btn sm" onClick={() => void q0.refetch()}>
              Try again
            </button>
          </div>
        ) : page.length ? (
          <>
            <div className="tw">
              <table className="jobs assets">
                <colgroup>
                  <col style={{ width: 40 }} />
                  <col style={{ width: 68 }} />
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '19%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '10%' }} />
                  <col style={{ width: '10%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>
                      <Tick
                        title="Select this page"
                        checked={allOnPage}
                        onChange={(on) =>
                          setSel((s) =>
                            on
                              ? [...new Set([...s, ...page.map((a) => a.id)])]
                              : s.filter((id) => !page.some((a) => a.id === id)),
                          )
                        }
                      />
                    </th>
                    <th style={{ width: 56 }} />
                    {th('name', 'Asset')}
                    {th('type', 'Type')}
                    {th('client', 'Client and site')}
                    {th('make', 'Make and model')}
                    {th('cond', 'Condition')}
                    {th('last', 'Last service')}
                    {th('next', 'Next service')}
                    {th('repl', 'Replacement due')}
                  </tr>
                </thead>
                <tbody>
                  {page.map((a) => {
                    const over = isOverdue(a);
                    const on = sel.includes(a.id);
                    return (
                      <tr
                        key={a.id}
                        tabIndex={0}
                        className={on ? 'arsel' : ''}
                        onClick={() => navigate(`/assets/${a.id}`)}
                        onKeyDown={(e) => e.key === 'Enter' && navigate(`/assets/${a.id}`)}
                      >
                        <td className="acb" onClick={(e) => e.stopPropagation()}>
                          <Tick
                            checked={on}
                            onChange={(v) => setSel((s) => (v ? [...s, a.id] : s.filter((x) => x !== a.id)))}
                          />
                        </td>
                        <td>
                          {a.photo ? (
                            <img className="athumb" src={a.photo} alt="" loading="lazy" />
                          ) : (
                            <span className="athumb athph">
                              <Icon name="asset" />
                            </span>
                          )}
                        </td>
                        <td>
                          <b className="an2">{a.name}</b>
                          <small className="num muted">
                            {a.no}
                            {lastFailed(a) && (
                              <>
                                {' '}
                                <span className="afail">Failed</span>
                              </>
                            )}
                          </small>
                          <WarrTag a={a} />
                        </td>
                        <td>{a.type}</td>
                        <td>
                          <b className="an2">{a.site.name}</b>
                          <small className="muted">
                            {a.client.name}
                            {a.loc ? `, ${a.loc}` : ''}
                          </small>
                        </td>
                        <td>
                          {a.make}
                          <small className="muted">{a.model}</small>
                        </td>
                        <td>
                          <CondChip c={a.cond} />
                        </td>
                        <td className="num">{dmy(a.last)}</td>
                        <td className={over ? 'num red b' : 'num'}>
                          {a.next ? dmy(a.next) : <span className="muted">Not set</span>}
                          <small className={over ? '' : 'muted'}>{over ? 'Overdue' : a.freq}</small>
                          <AjTag a={a} />
                        </td>
                        <td className="num">{dmy(a.repl)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="wshf" style={{ padding: '12px 18px' }}>
                <div className="wpg">
                  <button
                    type="button"
                    className="circ xs"
                    disabled={!pg}
                    aria-label="Previous page"
                    onClick={() => set({ pg: String(pg - 1) })}
                  >
                    ‹
                  </button>
                  <span className="num">
                    {pg * PG + 1} to {Math.min(list.length, pg * PG + PG)} of {list.length}
                  </span>
                  <button
                    type="button"
                    className="circ xs"
                    disabled={pg >= pages - 1}
                    aria-label="Next page"
                    onClick={() => set({ pg: String(pg + 1) })}
                  >
                    ›
                  </button>
                </div>
              </div>
            )}
          </>
        ) : ASSETS.length ? (
          <div className="empty2">
            <b>No assets match</b>
            <p>Try a different search or clear the filters.</p>
          </div>
        ) : (
          <div className="empty2">
            <b>No assets yet</b>
            <p>Add an asset to a site to track its services, certificates and documents.</p>
          </div>
        )}
      </section>
      {multi && (
        <MultiSiteJobs
          as={multi}
          onClose={() => setMulti(null)}
          onDone={(msg) => {
            setMulti(null);
            setSel([]);
            toast(msg);
          }}
        />
      )}
      <AssetFormModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

/** The prototype's tick box (.ack). */
export function Tick({
  checked,
  onChange,
  title,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  title?: string;
}) {
  return (
    <label className="ack" title={title}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="bx">
        <Icon name="check" />
      </span>
    </label>
  );
}

/** List search box with the prototype's clear button (decorateSearch). */
export function SearchField({
  value,
  onChange,
  placeholder,
  className,
  children,
}: {
  className?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  children?: ReactNode;
}) {
  return (
    <label className={['fsearch', className, value && 'hasq'].filter(Boolean).join(' ')}>
      <Icon name="search" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? ''}
        aria-label={placeholder ?? 'Search jobs'}
      />
      <button type="button" className="fsx" aria-label="Clear search" onClick={() => onChange('')}>
        <Icon name="x" />
      </button>
      {children}
    </label>
  );
}

/** "Create N jobs?" for assets across several sites (multiSiteJobs): one New job per site. */
function MultiSiteJobs({ as, onClose, onDone }: { as: Asset[]; onClose: () => void; onDone: (msg: string) => void }) {
  const toast = useToast();
  const make = useJobsFromAssets();
  const by = new Map<number, Asset[]>();
  as.forEach((a) => by.set(a.site.id, [...(by.get(a.site.id) ?? []), a]));
  const G = [...by.entries()];
  return (
    <Modal
      open
      title={`Create ${G.length} jobs?`}
      onClose={onClose}
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn go"
            disabled={make.isPending}
            onClick={() =>
              make.mutate(
                as.map((a) => a.id),
                {
                  onSuccess: (made) =>
                    onDone(`${made.length} jobs created: ${made.map((m) => m.jobNumber).join(', ')}`),
                  onError: (e) => toast(`Couldn't create the jobs: ${(e as Error).message}`, { warn: true }),
                },
              )
            }
          >
            <Icon name="plus" />
            {make.isPending ? 'Creating…' : `Create ${G.length} jobs`}
          </button>
        </>
      }
    >
      <p className="muted" style={{ margin: '0 0 10px' }}>
        A job covers one site, so these {as.length} assets need {G.length} jobs. Each one is logged as New, ready to
        book.
      </p>
      {G.map(([s, L]) => (
        <div key={s} className="msj">
          <b>{L[0].site.name}</b>
          <small>
            {L[0].client.name} · {L.length} asset{L.length > 1 ? 's' : ''}:{' '}
            {L.map((a) => a.name + ' ' + a.no).join(', ')}
          </small>
        </div>
      ))}
    </Modal>
  );
}
