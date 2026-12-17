import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { PoUiProvider } from '../pos/PoUi';
import { poPath } from '../pos/poActions';
import { PoChipX, PoLoading, ToneChip } from '../pos/PoBits';
import {
  ITEMS,
  NOW,
  POST,
  addInv,
  SUPPLIERS,
  dmy,
  gbp,
  mutate,
  poInQ,
  poInv,
  poNeedsAppr,
  poNet,
  supInvs,
  usePoStore,
  type Po,
} from '../pos/poData';
import { usePoUi } from '../pos/poUiContext';
import { clean, fieldError, inputProps } from '../../lib/fieldRules';
import { RecordCard } from '../records/RecordParts';
import { RecordList, type RecordCol } from '../records/RecordList';
import {
  SUPX,
  addSupplier,
  archiveSup,
  deleteSup,
  supItems,
  supOpenPos,
  supPos,
  supTerms,
  supToCheck,
  supX,
} from './peopleData';
import {
  ContactCards,
  DocList,
  F,
  FChoice,
  FName,
  Grid,
  RcPager,
  RecNew,
  RecShell,
  Saved,
  SubHead,
  Two,
} from './RecParts';
import { moreMenu, useRecTab, useSavedToast, type RecTab } from './recUtil';
import { supDocFile } from './supSync';

const FNS = ['Orders', 'Accounts', 'Returns', 'Technical'];
type Row = { id: string; name: string };

const COLS: RecordCol<Row>[] = [
  { head: 'Supplier', width: '22%', cell: (r) => <b>{r.id}</b>, sort: (r) => r.id.toLowerCase() },
  { head: 'Account no.', width: '12%', cell: (r) => <span className="num">{SUPPLIERS[r.id].acc || ''}</span> },
  { head: 'Orders email', width: '22%', cell: (r) => SUPPLIERS[r.id].email || '' },
  { head: 'Phone', width: '13%', cell: (r) => <span className="num">{SUPPLIERS[r.id].phone || ''}</span> },
  {
    head: 'Open POs',
    width: '9%',
    cls: 'num',
    cell: (r) => supOpenPos(r.id) || <span className="muted">0</span>,
    sort: (r) => supOpenPos(r.id),
  },
  {
    head: 'Invoices to check',
    width: '12%',
    cls: 'num',
    cell: (r) => {
      const n = supToCheck(r.id);
      return n ? <b className="num amberT">{n}</b> : <span className="muted">0</span>;
    },
    sort: (r) => supToCheck(r.id),
  },
  { head: 'Terms', width: '10%', cell: (r) => supTerms(r.id) },
];

/** Suppliers (the prototype's rcList for sup). */
export function SuppliersPage() {
  const store = usePoStore();
  const [adding, setAdding] = useState(false);
  const rows: Row[] = Object.keys(SUPPLIERS).map((k) => ({ id: k, name: k }));
  return (
    <PoUiProvider>
      <RecordList
        title="Suppliers"
        one="supplier"
        path="/suppliers"
        cols={COLS}
        query={{
          data: rows,
          isPending: !store.loaded && !store.err,
          isError: !store.loaded && !!store.err,
          error: store.err ? new Error(store.err) : null,
        }}
        hay={(r) => {
          const s = SUPPLIERS[r.id];
          return `${r.id} Account ${s.acc || 'not set'} ${s.acc} ${s.email}`.toLowerCase();
        }}
        emptyHint="Add the suppliers you buy from."
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <RecNew
          one="supplier"
          nameLabel="Supplier name"
          onClose={() => setAdding(false)}
          onAdd={(n) => {
            if (SUPPLIERS[n]) return { err: 'There is already a supplier called ' + n };
            mutate(() => addSupplier(n));
            return { go: '/suppliers/' + encodeURIComponent(n) };
          }}
        />
      )}
    </PoUiProvider>
  );
}

/** One supplier (rcDetail for sup). */
export function SupplierPage() {
  return (
    <PoUiProvider>
      <Supplier />
    </PoUiProvider>
  );
}

function Supplier() {
  const store = usePoStore();
  const id = useParams().supId ?? '';
  const ui = usePoUi();
  const navigate = useNavigate();
  const s = SUPPLIERS[id];
  const tabs: RecTab[] = [
    { key: 'details', label: 'Details', icon: 'build' },
    { key: 'contacts', label: 'Contacts', icon: 'users', count: s?.contacts.length ?? 0 },
    { key: 'pos', label: 'Purchase orders', icon: 'po', count: s ? supPos(id).length : 0 },
    { key: 'invs', label: 'Supplier invoices', icon: 'inv', count: s ? supInvs(id).length : 0 },
    { key: 'cat', label: 'Catalogue', icon: 'stock', count: s ? supItems(id).length : 0 },
    { key: 'docs', label: 'Documents', icon: 'doc', count: s ? supX(id).docs.length : 0 },
  ];
  const [tab, setTab] = useRecTab(tabs);
  if (!s && !store.loaded) return <PoLoading err={store.err} what="supplier" />;
  if (!s) {
    return (
      <>
        <div className="aph2 rcbk">
          <Link className="lnk apback" to="/suppliers">
            ‹ All suppliers
          </Link>
        </div>
        <section className="card rcl">
          <div className="empty">
            <b>No supplier called {id}</b>
          </div>
        </section>
      </>
    );
  }
  const X = supX(id);
  const rename = (nv: string) => {
    if (SUPPLIERS[nv]) {
      ui.toast('There is already a supplier called ' + nv, true);
      return;
    }
    mutate(() => {
      SUPPLIERS[nv] = SUPPLIERS[id];
      delete SUPPLIERS[id];
      SUPX[nv] = X;
      delete SUPX[id];
      ITEMS.forEach((i) => {
        if (i.sup === id) i.sup = nv;
      });
      supPos(id).forEach((p) => (p.sup = nv));
      supInvs(id).forEach((i) => (i.sup = nv));
    });
    navigate('/suppliers/' + encodeURIComponent(nv) + (tab === 'details' ? '' : '?tab=' + tab), { replace: true });
    ui.toast('Name saved');
  };
  const more = moreMenu(
    ui,
    'supplier',
    id,
    { ...s, ...X },
    supPos(id).length > 0,
    () => archiveSup(id),
    () => {
      deleteSup(id);
      navigate('/suppliers');
    },
  );
  return (
    <RecShell
      back="/suppliers"
      backLabel="All suppliers"
      kind="supplier"
      title={id}
      sub={'Account ' + (s.acc || 'not set')}
      cells={[
        [
          'Account',
          <span key="a" className="num">
            {s.acc || 'Not set'}
          </span>,
        ],
        ['Open POs', supOpenPos(id)],
        ['To check', supToCheck(id)],
        ['Terms', s.terms || ''],
      ]}
      tabs={tabs}
      tab={tab}
      onTab={setTab}
      more={more}
    >
      {tab === 'details' && (
        <>
          <Two
            a={
              <RecordCard title="Company">
                <Grid>
                  <FName key={id} l="Supplier name" value={id} onSave={rename} />
                  <F o={X} k="vat" l="VAT reg no." kind="vatNo" />
                  <F o={X} k="co" l="Company no." kind="companyNo" />
                  <F o={X} k="web" l="Website" kind="url" />
                  <F o={s} k="phone" l="Phone" num kind="phone" />
                  <F o={s} k="email" l="Email" kind="email" full hint="Orders go here unless a contact is ticked for Orders" />
                  <F o={s} k="branch" l="Address" area full rows={2} />
                </Grid>
              </RecordCard>
            }
            b={
              <RecordCard title="Account">
                <Grid>
                  <F o={s} k="acc" l="Our account no." num />
                  <FChoice
                    o={s}
                    k="terms"
                    l="Payment terms"
                    opts={['Pro forma', '7 days', '14 days', '30 days', '30 days end of month', '60 days']}
                  />
                  <F o={X} k="limit" l="Credit limit" pre="£" num kind="money" />
                  <F o={X} k="minOrder" l="Minimum order" pre="£" num kind="money" ph="None" />
                </Grid>
                <SubHead b="Bank details" s="For paying their invoices." />
                <Grid>
                  <F o={X} k="bank" l="Account name" full />
                  <F o={X} k="sort" l="Sort code" num kind="sortCode" ph="00-00-00" />
                  <F o={X} k="accno" l="Account no." num kind="accountNo" ph="8 digits" />
                  <F o={X} k="notes" l="Notes" area full ph="Opening hours, delivery cut-off, who to ask for" />
                </Grid>
              </RecordCard>
            }
            after={<Saved text="Changes save as you go." />}
          />
        </>
      )}
      {tab === 'contacts' && <ContactCards list={s.contacts} fns={FNS} />}
      {tab === 'pos' && <PosTab id={id} />}
      {tab === 'invs' && <InvsTab id={id} />}
      {tab === 'cat' && <CatTab id={id} />}
      {tab === 'docs' && (
        <DocList
          list={X.docs}
          hint="Trade account forms, price lists, credit applications."
          toggle="Show to engineers"
          sheet={{ one: 'Supplier', name: id }}
          fileOf={(d) => supDocFile(id, d)}
        />
      )}
    </RecShell>
  );
}

/** "In query" and "Invoice in query" flags beside a PO's status (poJobFlags). */
function PoFlags({ p }: { p: Po }) {
  const i = poInv(p);
  return (
    <>
      {p.query && (
        <span className="poq" style={{ margin: 0 }} title={p.query.why + (p.query.note ? ': ' + p.query.note : '')}>
          <Icon name="alert" />
          In query: {p.query.why.toLowerCase()}
        </span>
      )}
      {i && ['Query', 'Credit requested'].includes(i.st) && (
        <span className="poq" style={{ margin: 0 }}>
          <Icon name="alert" />
          {i.st === 'Query' ? 'Invoice in query' : 'Credit note requested'}
        </span>
      )}
    </>
  );
}

const poIs = (tab: string, p: Po) =>
  tab === 'query' ? poInQ(p) : tab === 'Cancelled' ? p.status === 'Cancelled' : p.status === tab && !poNeedsAppr(p);

function PosTab({ id }: { id: string }) {
  const ui = usePoUi();
  const navigate = useNavigate();
  const [P, setP] = useState('');
  const all = supPos(id);
  const T: [string, string, (p: Po) => boolean, string][] = [
    ['', 'All', () => true, ''],
    ['ok', 'Approved', (p) => ['Raised', 'Sent'].includes(p.status) && !poNeedsAppr(p), POST.Raised[0]],
    ['Partially received', 'Partially received', (p) => poIs('Partially received', p), POST['Partially received'][0]],
    ['Received', 'Received', (p) => poIs('Received', p), POST.Received[0]],
    ['query', 'In query', (p) => poIs('query', p), '#D64545'],
    ['Cancelled', 'Cancelled', (p) => p.status === 'Cancelled', POST.Cancelled[0]],
  ];
  const cur = T.find((x) => x[0] === P) ?? T[0];
  const L = all.filter(cur[2]);
  return (
    <RecordCard title="Purchase orders" hint={`Every order placed with ${id}.`}>
      <div className="tabs rcpot" role="tablist">
        {T.map(([k, l, fn, col]) => (
          <button key={k} type="button" className={cur[0] === k ? 'tab on' : 'tab '} onClick={() => setP(k)}>
            {col && <span className="sd" style={{ background: col }} />}
            {l}
            <span className="c num">{all.filter(fn).length}</span>
          </button>
        ))}
      </div>
      {L.length ? (
        <div className="tw">
          <table className="rct">
            <thead>
              <tr>
                <th>PO</th>
                <th>Charged to</th>
                <th>Items</th>
                <th>Raised</th>
                <th>Status</th>
                <th className="r">Total</th>
                <th style={{ width: 76 }} />
              </tr>
            </thead>
            <tbody>
              {L.map((p) => (
                <tr
                  key={p.no}
                  tabIndex={0}
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest('button')) navigate(poPath(p.no));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.target === e.currentTarget) navigate(poPath(p.no));
                  }}
                >
                  <td>
                    <b className="num">{p.no}</b>
                  </td>
                  <td>
                    {p.j.gen ? (
                      p.gen || 'Not for a job'
                    ) : (
                      <>
                        <span className="num">{p.j.no}</span> {p.j.name || p.j.cat || ''}
                      </>
                    )}
                  </td>
                  <td>
                    {p.items
                      .map((i) => i.qty + ' × ' + i.d)
                      .join(', ')
                      .slice(0, 60)}
                  </td>
                  <td className="num">{p.d ? dmy(p.d) : ''}</td>
                  <td>
                    <PoChipX p={p} />
                    <PoFlags p={p} />
                  </td>
                  <td className="num r">{gbp(poNet(p) * 1.2)}</td>
                  <td className="r">
                    <button
                      type="button"
                      className="circ sm"
                      aria-label={`Preview ${p.no}`}
                      title="Preview"
                      onClick={() => ui.open({ k: 'doc', no: p.no })}
                    >
                      <Icon name="eye" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="docsempty">No purchase orders{P ? ' in this group' : ''}.</div>
      )}
    </RecordCard>
  );
}

const INV_TONE: Record<string, string> = { 'To check': 'amber', Query: 'red', Matched: 'blue', Paid: 'green' };

function InvsTab({ id }: { id: string }) {
  const ui = usePoUi();
  const [logging, setLogging] = useState(false);
  const L = supInvs(id);
  const set = (n: number, st: string) => {
    const v = L[n];
    mutate(() => {
      v.st = st;
      if (st !== 'Query') v.why = st === 'Matched' && v.amt !== v.poAmt ? 'Accepted over the PO value' : '';
      else v.why = `Invoice is ${gbp(v.amt - v.poAmt)} ${v.amt > v.poAmt ? 'over' : 'under'} the PO`;
    });
    ui.toast(
      st === 'Paid'
        ? `${v.no} marked as paid`
        : st === 'Query'
          ? `${v.no} queried. Email the supplier's accounts contact`
          : `${v.no} approved for payment`,
    );
  };
  return (
    <RecordCard
      title="Supplier invoices"
      hint="Log the supplier's invoice against its PO. It matches when the totals agree, then goes to be paid."
      action={
        <button
          type="button"
          className="btn sm go"
          onClick={() => {
            if (!supPos(id).some((p) => p.status !== 'Cancelled')) {
              ui.toast('No purchase orders with this supplier to log an invoice against', true);
              return;
            }
            setLogging(true);
          }}
        >
          <Icon name="plus" />
          Log invoice
        </button>
      }
    >
      {L.length ? (
        <div className="tw">
          <table className="rct">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>PO</th>
                <th>Job</th>
                <th>Dated</th>
                <th className="r">PO total</th>
                <th className="r">Invoice total</th>
                <th>Status</th>
                <th style={{ width: 150 }} />
              </tr>
            </thead>
            <tbody>
              {L.map((i, n) => {
                const diff = +(i.amt - i.poAmt).toFixed(2);
                return (
                  <tr key={i.no + n}>
                    <td>
                      <b className="num">{i.no}</b>
                    </td>
                    <td className="num">{i.po}</td>
                    <td>
                      <Link className="lnk num" to={`/jobs/${i.job}`}>
                        {i.job}
                      </Link>
                    </td>
                    <td className="num">{dmy(i.d)}</td>
                    <td className="num r">{gbp(i.poAmt)}</td>
                    <td className={diff ? 'num r red b' : 'num r '}>
                      {gbp(i.amt)}
                      {diff ? (
                        <small className="red">
                          {diff > 0 ? '+' : ''}
                          {gbp(diff)}
                        </small>
                      ) : null}
                    </td>
                    <td>
                      <ToneChip l={i.st} tone={INV_TONE[i.st]} />
                      {i.why && <small className="muted">{i.why}</small>}
                    </td>
                    <td className="r">
                      {i.st === 'To check' ? (
                        <button type="button" className="btn sm" onClick={() => set(n, diff ? 'Query' : 'Matched')}>
                          {diff ? 'Query it' : 'Approve'}
                        </button>
                      ) : i.st === 'Query' ? (
                        <button type="button" className="btn sm" onClick={() => set(n, 'Matched')}>
                          Accept anyway
                        </button>
                      ) : i.st === 'Matched' ? (
                        <button type="button" className="btn sm" onClick={() => set(n, 'Paid')}>
                          Mark paid
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="docsempty">No invoices logged from this supplier.</div>
      )}
      {logging && <LogInv id={id} onClose={() => setLogging(false)} />}
    </RecordCard>
  );
}

/** Log a supplier invoice against one of their orders (the prototype's rcinvadd form). */
function LogInv({ id, onClose }: { id: string; onClose: () => void }) {
  const ui = usePoUi();
  const pos = supPos(id).filter((p) => p.status !== 'Cancelled');
  const [po, setPo] = useState(pos[0]?.no ?? '');
  const [no, setNo] = useState('');
  const [amt, setAmt] = useState('');
  // The prototype's form opens with nothing focused.
  useEffect(() => {
    const t = setTimeout(() => (document.activeElement as HTMLElement | null)?.blur(), 0);
    return () => clearTimeout(t);
  }, []);
  const go = () => {
    const p = pos.find((q) => q.no === po);
    const bad = fieldError('Total including VAT', 'money', amt);
    if (bad) {
      ui.toast(bad, true);
      return;
    }
    const a = +amt.trim();
    if (!p || !no.trim() || !a) {
      ui.toast('Add the invoice number and total', true);
      return;
    }
    const pa = +(poNet(p) * 1.2).toFixed(2);
    mutate(() =>
      addInv({
        no: no.trim(),
        sup: id,
        po: p.no,
        job: p.j.no,
        amt: a,
        poAmt: pa,
        d: NOW.toISOString(),
        st: 'To check',
        log: [],
      }),
    );
    onClose();
    const ok = Math.abs(a - pa) < 0.01;
    ui.toast(ok ? 'Logged. It matches the PO' : 'Logged. It does not match the PO total', !ok);
  };
  return (
    <Modal
      open
      title="Log supplier invoice"
      onClose={onClose}
      bodyClass="ahb"
      style={{ maxWidth: 480 }}
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={go}>
            <Icon name="check" />
            Log invoice
          </button>
        </>
      }
    >
      <div className="rcfg">
        <label className="rcf full">
          <span>Purchase order</span>
          <select className="in" value={po} onChange={(e) => setPo(e.target.value)}>
            {pos.map((p) => (
              <option key={p.no} value={p.no}>
                {p.no}, job {p.j.no}, {gbp(poNet(p) * 1.2)}
              </option>
            ))}
          </select>
        </label>
        <label className="rcf">
          <span>Their invoice no.</span>
          <input className="in num" value={no} onChange={(e) => setNo(e.target.value)} />
        </label>
        <label className="rcf">
          <span>Total including VAT</span>
          <span className="rcpre">
            <i>£</i>
            <input
              className="in num"
              {...inputProps('money')}
              value={amt}
              onChange={(e) => setAmt(clean('money', e.target.value))}
            />
          </span>
        </label>
      </div>
    </Modal>
  );
}

/** Cost each: keeps what is typed, saves the number. */
function CostIn({ o }: { o: { cost: number } }) {
  const ui = usePoUi();
  const saved = useSavedToast(ui.toast);
  const [t, setT] = useState((+o.cost).toFixed(2));
  return (
    <span className="rcpre">
      <i>£</i>
      <input
        className="in num r"
        value={t}
        {...inputProps('money')}
        aria-label="Cost"
        {...saved}
        onChange={(e) => {
          const v = clean('money', e.target.value);
          setT(v);
          mutate(() => (o.cost = +v || 0));
        }}
      />
    </span>
  );
}

function CatTab({ id }: { id: string }) {
  const ui = usePoUi();
  const saved = useSavedToast(ui.toast);
  const [q, setQ] = useState('');
  const [pg, setPg] = useState(0);
  const PG = 20;
  const ql = q.toLowerCase();
  const L = supItems(id).filter((o) => !ql || (o.it.d + ' ' + o.it.code).toLowerCase().includes(ql));
  const pages = Math.ceil(L.length / PG) || 1;
  const cp = pg < pages ? pg : 0;
  const imp = (f: File) => {
    const rd = new FileReader();
    rd.onload = () => {
      let n = 0;
      mutate(() =>
        String(rd.result)
          .split(/\r?\n/)
          .forEach((ln, i) => {
            const c = ln.split(',').map((x) => x.trim().replace(/^"|"$/g, ''));
            if (c.length < 3 || (!i && isNaN(+c[c.length - 1]))) return;
            const cost = +c[c.length - 1];
            if (!c[1] || isNaN(cost)) return;
            const ex = ITEMS.find((x) => x.sup === id && x.code === c[0]);
            if (ex) {
              ex.d = c[1];
              ex.cost = cost;
            } else ITEMS.push({ code: c[0], d: c[1], sup: id, cost });
            n++;
          }),
      );
      ui.toast(
        n
          ? `${n} item${n > 1 ? 's' : ''} imported. Existing codes were updated`
          : 'Nothing imported. The file needs code, description and cost columns',
        !n,
      );
    };
    rd.readAsText(f);
  };
  return (
    <section className="card njc rcc">
      <div className="njch rccath">
        <div>
          <h2>Catalogue</h2>
          <p>Items you buy from this supplier. They appear when raising a PO or adding materials to a job.</p>
        </div>
        <span className="grow" />
        <label className="fsearch rcs rccs">
          <Icon name="search" />
          <input
            value={q}
            placeholder="Search items or codes"
            aria-label="Search the catalogue"
            onChange={(e) => {
              setQ(e.target.value);
              setPg(0);
            }}
          />
        </label>
        <label className="btn sm">
          <Icon name="doc" />
          Import price list
          <input
            type="file"
            hidden
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) imp(f);
            }}
          />
        </label>
        <button
          type="button"
          className="btn sm go"
          onClick={() => {
            mutate(() => ITEMS.push({ code: '', d: '', sup: id, cost: 0 }));
            setQ('');
            setPg(Math.floor((supItems(id).length - 1) / PG));
            setTimeout(() => {
              const a = document.querySelectorAll<HTMLInputElement>('.rcct input[aria-label="Code"]');
              a[a.length - 1]?.focus();
            }, 30);
          }}
        >
          <Icon name="plus" />
          Add item
        </button>
      </div>
      {L.length ? (
        <>
          <div className="tw">
            <table className="rct rcct">
              <thead>
                <tr>
                  <th style={{ width: '18%' }}>Code</th>
                  <th>Description</th>
                  <th style={{ width: '14%' }} className="r">
                    Cost each
                  </th>
                  <th style={{ width: '12%' }} className="r">
                    Sell at 20%
                  </th>
                  <th style={{ width: 58 }} />
                </tr>
              </thead>
              <tbody>
                {L.slice(cp * PG, cp * PG + PG).map(({ it, i }) => (
                  <tr key={i}>
                    <td>
                      <input
                        className="in num"
                        value={it.code}
                        aria-label="Code"
                        {...saved}
                        onChange={(e) => mutate(() => (it.code = e.target.value))}
                      />
                    </td>
                    <td>
                      <input
                        className="in"
                        value={it.d}
                        aria-label="Description"
                        {...saved}
                        onChange={(e) => mutate(() => (it.d = e.target.value))}
                      />
                    </td>
                    <td>
                      <CostIn o={it} />
                    </td>
                    <td className="num r">{gbp(it.cost * 1.2)}</td>
                    <td className="r">
                      <button
                        type="button"
                        className="circ sm"
                        aria-label={`Remove ${it.d}`}
                        onClick={() => {
                          mutate(() => ITEMS.splice(ITEMS.indexOf(it), 1));
                          ui.toast(`${it.d || 'Item'} removed from the catalogue`);
                        }}
                      >
                        <Icon name="x" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <RcPager pg={cp} per={PG} n={L.length} go={setPg} />
        </>
      ) : (
        <div className="docsempty">No items{q ? ' match' : " yet. Add one or import the supplier's price list"}.</div>
      )}
    </section>
  );
}
