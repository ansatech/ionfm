import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../api/client';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { downloadCsv } from '../../lib/csv';
import { SearchField } from '../assets/AssetsPage';
import { poPath } from '../pos/poActions';
import { Och, PoChipX, PoWho } from '../pos/PoBits';
import { ENG, ITEMS, STAFF, TONES, TYPE_L, addSyncer, dmy, gbp, hm, poAll, poNet, usePoStore, type Po } from '../pos/poData';
import { usePoUi } from '../pos/poUiContext';
import { clean, firstError, inputProps } from '../../lib/fieldRules';
import { VANSTOCK, type Engineer, type StockLine, type VanLog, type VanUse } from './peopleData';
import { RcPager } from './RecParts';

/* The Van stock page, shown as a tab on each engineer (the prototype folds renderStock into Staff). Each line
   is a StockItem on the engineer, from GET /api/stock/vans with its history (StockMovement) and what was used
   on jobs (job cost lines taken from the van). Changes go straight to the API. */

type VanLine = StockLine & { id: number; eng: string; min: number };
type VanData = { lines: VanLine[]; log: (VanLog & { eng: string })[]; used: VanUse[] };
const VAN_KEY = ['stock', 'vans'] as const;
function useVans() {
  usePoStore();
  return useQuery({
    queryKey: VAN_KEY,
    queryFn: ({ signal }) => api.get<VanData>('/stock/vans', undefined, signal),
  });
}
/** Run a change, then show the vans as the API has them. */
function useVanChange() {
  const ui = usePoUi();
  const qc = useQueryClient();
  return async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn();
      if (done) ui.toast(done);
      return true;
    } catch (e) {
      ui.toast(e instanceof Error ? e.message : String(e), true);
      return false;
    } finally {
      await qc.invalidateQueries({ queryKey: VAN_KEY });
    }
  };
}
// Every staff engineer has a van: the engineer page shows the Van stock tab for those in VANSTOCK.
addSyncer({
  load: async () => {},
  flush: async () => {},
  after: () => {
    for (const k of Object.keys(VANSTOCK)) if (!STAFF.some((e) => e.k === k)) delete VANSTOCK[k];
    STAFF.forEach((e) => (VANSTOCK[e.k] ??= []));
  },
});

const vanMin = (r: StockLine) => (r.min == null ? 2 : r.min);
const vanSt = (r: StockLine) => (r.qty <= 0 ? 'out' : r.qty <= vanMin(r) ? 'low' : 'ok');
const VC: Record<string, [string, string]> = {
  ok: ['In stock', 'green'],
  low: ['Low', 'amber'],
  out: ['Out of stock', 'red'],
};
const engName = (k: string) => ENG.find((e) => e.k === k)?.name ?? k;
const vans = () => STAFF;

type SortKey = 'item' | 'qty' | 'cost' | 'val' | 'status';
const SORTS: Record<SortKey, (r: StockLine) => string | number> = {
  item: (r) => r.d.toLowerCase(),
  qty: (r) => r.qty,
  cost: (r) => r.cost,
  val: (r) => r.qty * r.cost,
  status: (r) => ['out', 'low', 'ok'].indexOf(vanSt(r)),
};

type Form = { mode: 'add' | 'edit' | 'move'; i?: number };

export function VanStockTab({ e }: { e: Engineer }) {
  const ui = usePoUi();
  const k = e.k;
  const q0 = useVans();
  const change = useVanChange();
  const all = q0.data?.lines ?? [];
  const L = all.filter((r) => r.eng === k);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortKey>('item');
  const [dir, setDir] = useState(1);
  const [form, setForm] = useState<Form | null>(null);
  const ql = q.trim().toLowerCase();
  const list = L.map((r, i) => ({ r, i }))
    .filter((x) => !ql || x.r.d.toLowerCase().includes(ql))
    .sort((a, b) => {
      const x = SORTS[sort](a.r);
      const y = SORTS[sort](b.r);
      return (x > y ? 1 : x < y ? -1 : 0) * dir;
    });
  const value = L.reduce((a, r) => a + r.qty * r.cost, 0);
  const th = (key: SortKey, l: string) => (
    <th
      className={sort === key ? 'sortable  sorted' : 'sortable  '}
      aria-sort={sort === key ? (dir > 0 ? 'ascending' : 'descending') : 'none'}
      onClick={() => {
        if (sort === key) setDir(-dir);
        else {
          setSort(key);
          setDir(1);
        }
      }}
    >
      {l}
      <span className="ar">{sort === key && dir < 0 ? '↓' : '↑'}</span>
    </th>
  );
  const adj = (i: number, d: number) => {
    const r = L[i];
    const n = Math.max(0, r.qty + d);
    void change(() =>
      api.post(`/stock/${r.id}/adjust`, {
        delta: n - r.qty,
        reason: `${r.d} on ${e.name}'s van ${d > 0 ? 'increased' : 'reduced'} to ${n}`,
      }),
    );
  };
  const more = (el: HTMLElement, i: number) => {
    const r = L[i];
    ui.menu(el, [
      { h: 'Edit count, minimum and cost', f: () => setForm({ mode: 'edit', i }) },
      { h: 'Move to another van', f: () => setForm({ mode: 'move', i }) },
      {
        h: <span style={{ color: '#A92F2F' }}>Remove from the van</span>,
        f: () =>
          ui.confirm({
            title: 'Remove this stock line?',
            head: `${r.qty} × ${r.d}`,
            body: `Comes off ${e.name}'s van. Engineers will no longer see it in the app.`,
            btn: 'Remove',
            fn: () =>
              void change(
                () => api.post(`/stock/${r.id}/remove`, { reason: `${r.d} removed from ${e.name}'s van` }),
                'Removed from the van',
              ),
          }),
      },
    ]);
  };
  const exportCsv = () =>
    downloadCsv(
      'Van stock.csv',
      ['Item', 'Van', 'In stock', 'Minimum', 'Unit cost', 'Value'],
      vans().flatMap((v) =>
        all
          .filter((r) => r.eng === v.k)
          .map((r) => [r.d, v.name, r.qty, vanMin(r), r.cost.toFixed(2), (r.qty * r.cost).toFixed(2)]),
      ),
    );
  return (
    <>
      <section className="card">
        <div className="filters">
          <div className="lpstat vsval">
            <small>Stock value, {e.name.split(' ')[0]}</small>
            <b className="num">{gbp(value)}</b>
          </div>
          <div className="fgrp" style={{ marginLeft: 'auto' }}>
            <SearchField value={q} onChange={setQ} placeholder="" />
            <button type="button" className="btn sm" onClick={exportCsv}>
              <Icon name="down" />
              Export
            </button>
            <button type="button" className="btn go sm" onClick={() => setForm({ mode: 'add' })}>
              <Icon name="plus" />
              <span>Add stock</span>
            </button>
          </div>
        </div>
        {q0.isPending || q0.isError ? (
          <div className="empty">
            <b>{q0.isPending ? 'Loading van stock…' : 'Couldn\u2019t load the van stock'}</b>
            {q0.error && <p>{q0.error.message}</p>}
          </div>
        ) : list.length ? (
          <div className="tw">
            <table className="jobs lpt">
              <colgroup>
                <col style={{ width: '30%' }} />
                <col style={{ width: '13%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '3%' }} />
              </colgroup>
              <thead>
                <tr>
                  {th('item', 'Item')}
                  {th('qty', 'In stock')}
                  <th>Minimum</th>
                  {th('cost', 'Unit cost')}
                  {th('val', 'Value')}
                  {th('status', 'Status')}
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map(({ r, i }) => {
                  const st = vanSt(r);
                  return (
                    <tr key={i} className="lpn">
                      <td>
                        <b>{r.d}</b>
                      </td>
                      <td>
                        <div className="vstep">
                          <button
                            type="button"
                            aria-label="Take one off"
                            disabled={r.qty <= 0}
                            onClick={() => adj(i, -1)}
                          >
                            −
                          </button>
                          <b className="num">{r.qty}</b>
                          <button type="button" aria-label="Add one" onClick={() => adj(i, 1)}>
                            +
                          </button>
                        </div>
                      </td>
                      <td className="num">{vanMin(r)}</td>
                      <td className="num">{gbp(r.cost)}</td>
                      <td className="num">
                        <b>{gbp(r.qty * r.cost)}</b>
                      </td>
                      <td>
                        <Och t={TONES[VC[st][1]]} l={VC[st][0]} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="circ sm lpm"
                          aria-label="Stock options"
                          onClick={(ev) => more(ev.currentTarget, i)}
                        >
                          <Icon name="more" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <b>{L.length ? 'No stock matches these filters' : `Nothing on ${e.name}'s van`}</b>
            <p>Add stock, or move unused parts here from a job&rsquo;s costs.</p>
          </div>
        )}
      </section>
      <StockHistory e={e} data={q0.data} />
      {form && <VanForm e={e} form={form} lines={all} onClose={() => setForm(null)} />}
    </>
  );
}

const jobLabel = (u: { name: string; type: string; cat: string }) =>
  u.name || (u.type === 'service' ? u.cat + ' service' : u.cat);

function StockHistory({ e, data }: { e: Engineer; data: VanData | undefined }) {
  const ui = usePoUi();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'jobs' | 'pos' | 'adj'>('jobs');
  const [pg, setPg] = useState(0);
  const used = (data?.used ?? [])
    .filter((u) => u.eng === e.k)
    .slice()
    .reverse();
  const pos = poAll()
    .filter((p) => p.gen === 'Van stock' && p.van === e.k)
    .sort((a, b) => +new Date(b.d) - +new Date(a.d));
  const adj = (data?.log ?? []).filter((l) => !l.po && l.eng === e.k);
  const up = Math.min(pg, Math.max(0, Math.ceil(used.length / 10) - 1));
  const tb = (k: typeof tab, l: string, n: number) => (
    <button type="button" className={tab === k ? 'on' : ''} role="tab" onClick={() => setTab(k)}>
      {l}
      <span className="c num">{n}</span>
    </button>
  );
  const openCosts = (no: number) => navigate(`/jobs/${no}`, { state: { tab: 'costs' } });
  return (
    <section className="card vhist">
      <div className="vhh">
        <h2>
          <span className="av sm" style={{ background: e.c }} title={e.name} aria-label={e.name}>
            {e.k}
          </span>
          Stock history
        </h2>
        <nav className="seg" role="tablist" aria-label="Stock history">
          {tb('jobs', 'Used on jobs', used.length)}
          {tb('pos', 'Purchase orders', pos.length)}
          {tb('adj', 'Adjustments', adj.length)}
        </nav>
      </div>
      {tab === 'jobs' ? (
        used.length ? (
          <>
            <div className="tw">
              <table className="jobs lpt">
                <colgroup>
                  <col style={{ width: '34%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '20%' }} />
                  <col style={{ width: '38%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Engineer</th>
                    <th>Job</th>
                  </tr>
                </thead>
                <tbody>
                  {used.slice(up * 10, up * 10 + 10).map((u, i) => (
                    <tr
                      key={i}
                      className="lpn"
                      tabIndex={0}
                      style={{ cursor: 'pointer' }}
                      title={`Open the costs on job ${u.no}`}
                      onClick={() => openCosts(u.no)}
                    >
                      <td>
                        <b>{u.d}</b>
                      </td>
                      <td className="num">{u.qty}</td>
                      <td>
                        <div className="engs">
                          <span className="av sm" style={{ background: e.c }}>
                            {u.eng}
                          </span>
                          {engName(u.eng)}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="vsjl"
                          title={`Open job ${u.no}`}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            navigate(`/jobs/${u.no}`);
                          }}
                        >
                          <div className="jt">
                            <span className={`ttag ${u.type}`} style={{ margin: 0 }}>
                              {TYPE_L[u.type]}
                            </span>
                            <b className="num">{u.no}</b>
                            <span className="nm">{jobLabel(u)}</span>
                          </div>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {used.length > 10 && <RcPager pg={up} per={10} n={used.length} go={setPg} />}
          </>
        ) : (
          <p className="muted vhe">Nothing booked out to a job yet from this van.</p>
        )
      ) : tab === 'pos' ? (
        pos.length ? (
          <div className="tw">
            <table className="jobs lpt">
              <colgroup>
                <col style={{ width: '9%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '22%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '4%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>PO</th>
                  <th>Supplier</th>
                  <th>Van</th>
                  <th>Items</th>
                  <th>Raised</th>
                  <th>Net</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pos.map((p) => (
                  <VanPoRow
                    key={p.no}
                    p={p}
                    onOpen={() => navigate(poPath(p.no))}
                    onDoc={() => ui.open({ k: 'doc', no: p.no })}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted vhe">
            No van stock orders for this van yet. Raise one from Purchase orders, Raise PO, Not for a job.
          </p>
        )
      ) : adj.length ? (
        <div className="tw">
          <table className="jobs lpt">
            <colgroup>
              <col style={{ width: '62%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '18%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Change</th>
                <th>By</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {adj.slice(0, 20).map((l, i) => (
                <tr key={i} className="lpn">
                  <td>
                    <b>{l.t}</b>
                  </td>
                  <td>{l.who}</td>
                  <td className="num">
                    {dmy(l.d)} {hm(l.d)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted vhe">No adjustments yet. Counts changed, transfers and stock added by hand show here.</p>
      )}
    </section>
  );
}

/** A van stock order in the history (vanPoTable). */
function VanPoRow({ p, onOpen, onDoc }: { p: Po; onOpen: () => void; onDoc: () => void }) {
  const n = p.items.length;
  const v = ENG.find((e) => e.k === p.van);
  const got = p.items.reduce((a, i) => a + (i.got || 0), 0);
  const ord = p.items.reduce((a, i) => a + (+i.qty || 0), 0);
  return (
    <tr
      className="lpn"
      tabIndex={0}
      onClick={(ev) => {
        if (!(ev.target as HTMLElement).closest('button')) onOpen();
      }}
    >
      <td className="c-no">
        <div className="jt">
          <b className="num">{p.no}</b>
        </div>
      </td>
      <td className="cl">
        <b>{p.sup}</b>
      </td>
      <td>
        {v ? (
          <div className="engs">
            <span className="av sm" style={{ background: v.c }}>
              {v.k}
            </span>
            {v.name}
          </div>
        ) : (
          <span className="muted">Not chosen</span>
        )}
      </td>
      <td className="vhi" title={p.items.map((i) => `${i.qty} × ${i.d}`).join('\n')}>
        <b className="num">
          {n} item{n === 1 ? '' : 's'}
        </b>
        <small className="lps lpi1">
          {p.items[0] ? p.items[0].qty + ' × ' + p.items[0].d : ''}
          {n > 1 ? `, +${n - 1} more` : ''}
        </small>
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
        <PoChipX p={p} />
        <small className="lps" style={{ display: 'block', marginTop: 3 }}>
          {p.status === 'Cancelled'
            ? ''
            : got >= ord
              ? `All ${ord} added to the van${p.rec ? ', ' + dmy(p.rec.d) : ''}`
              : got
                ? `${got} of ${ord} added so far`
                : 'Nothing added yet'}
        </small>
      </td>
      <td className="r">
        <button
          type="button"
          className="circ sm"
          aria-label={`Preview ${p.no}`}
          title="Preview the purchase order"
          onClick={onDoc}
        >
          <Icon name="eye" />
        </button>
      </td>
    </tr>
  );
}

/* ---------- add, edit and move stock (vanForm) ---------- */

const OTHER = 'Other item, not in a catalogue';

/** Pick a van: the prototype's avatar dropdown (vfdd). */
function VanPick({ value, exclude, onChange }: { value: string; exclude?: string; onChange: (k: string) => void }) {
  const ui = usePoUi();
  const L = vans().filter((v) => v.k !== exclude);
  const cur = L.find((v) => v.k === value) ?? L[0];
  const b = useRef<HTMLButtonElement>(null);
  if (!cur) return null;
  return (
    <button
      ref={b}
      type="button"
      className="in vfdd"
      onClick={() =>
        ui.menu(
          b.current!,
          L.map((v) => ({
            h: (
              <span className="vfmi" style={{ minWidth: (b.current?.offsetWidth ?? 200) - 24 }}>
                <span className="av sm" style={{ background: v.c }}>
                  {v.k}
                </span>
                {v.name}
                {v.k === cur.k && <Icon name="check" />}
              </span>
            ),
            f: () => onChange(v.k),
          })),
        )
      }
    >
      <span className="av sm" style={{ background: cur.c }}>
        {cur.k}
      </span>
      <span className="grow">{cur.name}</span>
      <Icon name="chev" />
    </button>
  );
}

function VanForm({ e, form, lines, onClose }: { e: Engineer; form: Form; lines: VanLine[]; onClose: () => void }) {
  const ui = usePoUi();
  const change = useVanChange();
  const k = e.k;
  const r = form.i === undefined ? null : lines.filter((x) => x.eng === k)[form.i];
  const [to, setTo] = useState(form.mode === 'move' ? (vans().find((v) => v.k !== k)?.k ?? '') : k);
  const [sup, setSup] = useState<string | null>(null);
  const [supQ, setSupQ] = useState('');
  const [d, setD] = useState('');
  const [sugOpen, setSugOpen] = useState(false);
  const [qty, setQty] = useState(
    form.mode === 'add' ? '1' : String(form.mode === 'move' ? Math.max(1, r!.qty) : r!.qty),
  );
  const [cost, setCost] = useState(r ? String(r.cost) : '');
  const [min, setMin] = useState(r ? String(vanMin(r)) : '2');
  const qtyRef = useRef<HTMLInputElement>(null);
  const sups = [...new Set(ITEMS.map((x) => x.sup).filter(Boolean))].sort();

  const sug = (() => {
    if (!sup) return [];
    const ql = d.trim().toLowerCase();
    let L: { d: string; sub: string; cost: number | null }[] = [];
    if (sup === OTHER) {
      if (!ql) return [];
      const seen = new Set<string>();
      lines.forEach((x) => {
          if (!seen.has(x.d)) {
            seen.add(x.d);
            L.push({ d: x.d, sub: 'Already in van stock', cost: x.cost });
          }
        });
    } else L = ITEMS.filter((x) => x.sup === sup).map((x) => ({ d: x.d, sub: x.code || '', cost: x.cost }));
    if (ql) L = L.filter((x) => ql.split(/\s+/).every((w) => (x.d + ' ' + x.sub).toLowerCase().includes(w)));
    return L.sort((a, b) => a.d.localeCompare(b.d));
  })();

  // The prototype's form opens with nothing focused.
  useEffect(() => {
    const t = setTimeout(() => (document.activeElement as HTMLElement | null)?.blur(), 0);
    return () => clearTimeout(t);
  }, []);
  const submit = () => {
    const bad = firstError([
      ['Quantity', 'integer', qty],
      ['Minimum level', 'integer', min],
      ['Unit cost', 'money', cost],
    ]);
    if (bad) {
      ui.toast(bad, true);
      return;
    }
    const qn = +qty;
    let save: () => Promise<unknown>;
    if (form.mode === 'add') {
      const item = d.trim();
      if (!item || !(qn > 0)) {
        ui.toast('Add the item and quantity', true);
        return;
      }
      save = () =>
        api.post(`/stock/vans/${encodeURIComponent(to)}`, {
          name: item,
          qty: qn,
          ...(cost ? { unitCost: +cost } : {}),
          minQty: +min || 0,
          reason: `${qn} × ${item} added to ${engName(to)}'s van`,
        });
    } else if (form.mode === 'move') {
      if (!(qn > 0) || qn > r!.qty) {
        ui.toast(`Enter a quantity up to ${r!.qty}`, true);
        return;
      }
      save = () =>
        api.post(`/stock/${r!.id}/move`, {
          to,
          qty: qn,
          reason: `${qn} × ${r!.d} moved from ${e.name} to ${engName(to)}`,
        });
    } else {
      const line = r!;
      const n = Math.max(0, +qty || 0);
      save = () =>
        api.post(`/stock/${line.id}/count`, {
          qty: n,
          minQty: Math.max(0, +min || 0),
          unitCost: +cost || 0,
          reason: `${line.d} on ${e.name}'s van counted, ${line.qty} changed to ${n}`,
        });
    }
    onClose();
    void change(save, 'Van stock updated');
  };

  const nf = (
    label: string,
    body: React.ReactNode,
    opts: { full?: boolean; req?: boolean; hint?: string; hidden?: boolean } = {},
  ) => (
    <div className={opts.full ? 'nf full' : 'nf'} hidden={opts.hidden}>
      <div className="nfl">
        <span>
          {label}
          {opts.req && <i className="req"> *</i>}
        </span>
        {opts.hint && <small>{opts.hint}</small>}
      </div>
      {body}
    </div>
  );
  const sel = (ex?: string) => <VanPick value={to} exclude={ex} onChange={setTo} />;

  return (
    <Modal
      open
      title={form.mode === 'add' ? 'Add stock' : form.mode === 'move' ? 'Move to another van' : 'Edit stock line'}
      onClose={onClose}
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={submit}>
            <Icon name="check" />
            {form.mode === 'move' ? 'Move' : 'Save'}
          </button>
        </>
      }
    >
      <div
        style={{ display: 'contents' }}
        onKeyDown={(ev) => {
          if (
            ev.key === 'Enter' &&
            (ev.target as HTMLElement).tagName === 'INPUT' &&
            ['numeric', 'decimal'].includes((ev.target as HTMLInputElement).inputMode)
          )
            submit();
        }}
      >
        {form.mode === 'add' ? (
          <div className="ng">
            {nf('Add to van', sel(), { full: true })}
            {nf(
              'Supplier',
              sup ? (
                <div className="vfsel">
                  <span className="grow">
                    <b>{sup === OTHER ? 'Other item' : sup}</b>
                    <small>
                      {sup === OTHER
                        ? 'Added by hand'
                        : ITEMS.filter((x) => x.sup === sup).length + ' items in the catalogue'}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      setSup(null);
                      setD('');
                    }}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div id="vfSupBox">
                  <input
                    className="in"
                    placeholder="Search suppliers"
                    autoComplete="off"
                    value={supQ}
                    onChange={(ev) => setSupQ(ev.target.value)}
                  />
                  <div className="vfsug" id="vfSupL">
                    {sups
                      .filter((s) => !supQ.trim() || s.toLowerCase().includes(supQ.trim().toLowerCase()))
                      .map((s) => (
                        <button
                          key={s}
                          type="button"
                          className="vfsi"
                          onClick={() => {
                            setSup(s);
                            setD('');
                            setSugOpen(true);
                            setTimeout(() => document.getElementById('vfD')?.focus(), 0);
                          }}
                        >
                          <span className="grow">
                            <b>{s}</b>
                          </span>
                          <small>{ITEMS.filter((x) => x.sup === s).length} items</small>
                        </button>
                      ))}
                    <button
                      type="button"
                      className="vfsi vfso"
                      onClick={() => {
                        setSup(OTHER);
                        setD('');
                        setSugOpen(true);
                        setTimeout(() => document.getElementById('vfD')?.focus(), 0);
                      }}
                    >
                      <span className="grow">
                        <b>
                          <Icon name="plus" />
                          Other item
                        </b>
                        <small>Not in a catalogue. Add it by hand</small>
                      </span>
                    </button>
                  </div>
                </div>
              ),
              { full: true, req: true },
            )}
            {nf(
              'Item',
              <>
                <input
                  id="vfD"
                  className="in"
                  autoComplete="off"
                  value={d}
                  placeholder={sup === OTHER ? 'Item name' : 'Search the ' + sup + ' catalogue'}
                  onChange={(ev) => {
                    setD(ev.target.value);
                    setSugOpen(true);
                  }}
                  onClick={() => sup !== OTHER && setSugOpen(true)}
                />
                {sugOpen && !(sup === OTHER && !sug.length) && (sup !== OTHER || d.trim()) && (
                  <div className="vfsug">
                    {sug.length ? (
                      sug.slice(0, 80).map((x) => (
                        <button
                          key={x.d}
                          type="button"
                          className="vfsi"
                          onClick={() => {
                            setD(x.d);
                            if (x.cost != null) setCost((+x.cost).toFixed(2));
                            setSugOpen(false);
                            setTimeout(() => qtyRef.current?.select(), 0);
                          }}
                        >
                          <span className="grow">
                            <b>{x.d}</b>
                            <small>{x.sub}</small>
                          </span>
                          <span className="num">{x.cost == null ? '' : gbp(x.cost)}</span>
                        </button>
                      ))
                    ) : (
                      <div className="vfsh">
                        Nothing in this catalogue matches. Change the supplier and choose Other item to add it by hand.
                      </div>
                    )}
                  </div>
                )}
              </>,
              {
                full: true,
                req: true,
                hidden: !sup,
                hint: !sup ? '' : sup === OTHER ? 'Matches from van stock show as you type' : 'Pick from the list',
              },
            )}
            {nf(
              'Quantity',
              <input
                ref={qtyRef}
                className="in"
                {...inputProps('integer')}
                value={qty}
                onChange={(ev) => setQty(clean('integer', ev.target.value))}
              />,
              { req: true },
            )}
            {nf(
              'Unit cost',
              <div className="money">
                £
                <input
                  className="in"
                  {...inputProps('money')}
                  value={cost}
                  onChange={(ev) => setCost(clean('money', ev.target.value))}
                />
              </div>,
            )}
            {nf(
              'Minimum level',
              <input className="in" {...inputProps('integer')} value={min} onChange={(ev) => setMin(clean('integer', ev.target.value))} />,
              { hint: 'Flags as low at or below this' },
            )}
          </div>
        ) : form.mode === 'move' ? (
          <>
            <p className="muted" style={{ margin: '0 0 12px' }}>
              {r!.d}, {r!.qty} on {e.name}&apos;s van.
            </p>
            <div className="ng">
              {nf('Move to', sel(k))}
              {nf(
                'Quantity',
                <input
                  className="in"
                  {...inputProps('integer')}
                  value={qty}
                  onChange={(ev) => setQty(clean('integer', ev.target.value))}
                />,
                { req: true },
              )}
            </div>
          </>
        ) : (
          <>
            <p className="muted" style={{ margin: '0 0 12px' }}>
              {r!.d} on {e.name}&apos;s van.
            </p>
            <div className="ng">
              {nf(
                'In stock',
                <input className="in" {...inputProps('integer')} value={qty} onChange={(ev) => setQty(clean('integer', ev.target.value))} />,
              )}
              {nf(
                'Minimum level',
                <input className="in" {...inputProps('integer')} value={min} onChange={(ev) => setMin(clean('integer', ev.target.value))} />,
              )}
              {nf(
                'Unit cost',
                <div className="money">
                  £
                  <input
                    className="in"
                    {...inputProps('money')}
                    value={cost}
                    onChange={(ev) => setCost(clean('money', ev.target.value))}
                  />
                </div>,
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
