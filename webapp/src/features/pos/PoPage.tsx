import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { clean, firstError, inputProps, type FieldKind } from '../../lib/fieldRules';
import { usePoActions } from './poActions';
import { HoldChip, PoChipX, PoLoading, PoMeth, PovStChip, ToneChip } from './PoBits';
import {
  ME,
  NOW,
  POMETH,
  POST,
  PINV,
  STAFF,
  SUPPLIERS,
  TYPE_L,
  VANS,
  dFull,
  dmy,
  engByKey,
  first,
  gbp,
  hm,
  mutate,
  poActs,
  poHeld,
  poInv,
  poInvDue,
  poInvNote,
  poInvWaitTxt,
  poLimitOf,
  poLog,
  poNeedsAppr,
  poNet,
  poRow,
  poTotal,
  supLinesOk,
  usePoStore,
  ymd,
  type Po,
} from './poData';
import { poDownload } from './poDownload';
import { Dpk } from './PoForm';
import { InvTab } from './PoInvoice';
import { PoUiProvider } from './PoUi';
import { usePoUi } from './poUiContext';

/** The purchase order page (povRender, with povDecor): order and supplier invoice tabs. */
export function PoPage() {
  return (
    <PoUiProvider>
      <PoView />
    </PoUiProvider>
  );
}

const PORHOW = ['Delivered to site', 'Delivered to the office', 'Collected from the branch'];
type Rc = { q: string[]; how: string; by: string; d: string; dn: string; note: string };
type EdItem = { d: string; qty: string; cost: string; got: number; code: string; o: Po['items'][number] | null };
type Ed = { items: EdItem[]; addr: string; notes: string };
/** What the page is doing: set by ?do= so a link can open it straight into a mode. */
export type PoMode = '' | 'receive' | 'edit' | 'log' | 'editinv' | 'another' | 'credit' | 'cn';
/** A mode's save, run by the Save buttons in the workspace tab bar. */
export type SaveRef = { current: (() => boolean) | null };

function PoView() {
  const store = usePoStore();
  const { no = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const p = poRow(no);
  if (!p && !store.loaded) return <PoLoading err={store.err} what="purchase order" />;
  if (!p) {
    return (
      <section className="card">
        <div className="empty">
          <b>Purchase order {no} was not found</b>
          <p>
            <button type="button" className="btn" onClick={() => navigate('/purchase-orders')}>
              Back to purchase orders
            </button>
          </p>
        </div>
      </section>
    );
  }
  const mode = (params.get('do') || '') as PoMode;
  const tab = params.get('tab') === 'inv' ? 'inv' : 'order';
  return <PoBody key={`${no}:${tab}:${mode}`} p={p} tab={tab} mode={mode} />;
}

function PoBody({ p, tab, mode }: { p: Po; tab: 'order' | 'inv'; mode: PoMode }) {
  const a = usePoActions();
  const ui = usePoUi();
  const navigate = useNavigate();
  const location = useLocation();
  const [, setParams] = useSearchParams();
  const back = (location.state as { back?: number } | null)?.back ?? null;
  const no = p.no;
  const j = p.j;
  const i = poInv(p);
  const need = poNeedsAppr(p);
  const col = p.type === 'Collection';
  const canc = p.status === 'Cancelled';
  const recd = ['Partially received', 'Received'].includes(p.status);
  const sent = recd || p.status === 'Sent';
  const sp = SUPPLIERS[p.sup];
  const ow = sp?.orders;
  const canEd = !canc && p.status !== 'Received';
  const onInv = tab === 'inv';
  const RCm =
    tab === 'order' && mode === 'receive' && ['Raised', 'Sent', 'Partially received'].includes(p.status) && !need;
  const Em = tab === 'order' && mode === 'edit' && canEd;
  const logging = onInv && mode === 'log';
  const held0 = poHeld(p);
  const saveRef = useRef<(() => boolean) | null>(null);
  const nosendRef = useRef<HTMLButtonElement>(null);

  const [rc, setRc] = useState<Rc>(() => ({
    q: p.items.map((x) => String(Math.max(0, (+x.qty || 0) - (x.got || 0)))),
    how: col ? PORHOW[2] : PORHOW[0],
    by: col && p.by ? p.by : ME,
    d: ymd(NOW),
    dn: '',
    note: '',
  }));
  const [ed, setEd] = useState<Ed>(() => ({
    items: p.items.map((x) => ({
      d: x.d,
      qty: String(x.qty),
      cost: (+x.cost).toFixed(2),
      got: x.got || 0,
      code: x.code,
      o: x,
    })),
    addr: p.addr || '',
    notes: p.notes || '',
  }));
  const [note, setNote] = useState('');
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const addFocus = useRef(false);
  useEffect(() => {
    if (!addFocus.current) return;
    addFocus.current = false;
    const L = document.querySelectorAll<HTMLInputElement>('[data-poved$=":d"]');
    L[L.length - 1]?.focus();
  }, [ed.items.length]);
  useEffect(() => {
    if (RCm) document.getElementById('pvItems')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    else window.scrollTo(0, 0);
  }, [RCm]);

  const go = (q: string) => setParams(q, { replace: true, state: location.state });
  const close = () => (back ? navigate(`/jobs/${back}`, { state: { tab: 'po' } }) : navigate('/purchase-orders'));

  /* ---------- receive (porsave) ---------- */
  const saveReceipt = () => {
    const badQ = firstError(
      p.items.map((it, n): [string, FieldKind, string] => [`Receiving now for ${it.d}`, 'decimal', rc.q[n]]),
    );
    if (badQ) {
      ui.toast(badQ, true);
      return false;
    }
    const over = p.items.find((it, n) => (it.got || 0) + Math.max(0, +rc.q[n] || 0) > (+it.qty || 0));
    if (over) {
      ui.toast(`More than ordered for ${over.d}. Check the quantity`, true);
      return false;
    }
    if (p.gen === 'Van stock' && !p.van) {
      ui.toast('Choose which van this stock goes onto first', true);
      document.querySelector('.pvvan .dd')?.scrollIntoView({ block: 'center' });
      return false;
    }
    if (!p.items.some((_, n) => Math.max(0, +rc.q[n] || 0) > 0)) {
      ui.toast('Enter the quantity received', true);
      return false;
    }
    let msg = '';
    mutate(() => {
      p.items.forEach((it, n) => {
        it.got = (it.got || 0) + Math.max(0, +rc.q[n] || 0);
      });
      const all = p.items.every((x) => (x.got || 0) >= (+x.qty || 0));
      p.status = all ? 'Received' : 'Partially received';
      p.rec = {
        how: rc.how,
        by: rc.by,
        d: new Date(rc.d + 'T12:00').toISOString(),
        dn: rc.dn.trim(),
        note: rc.note.trim(),
      };
      const gotNow = p.items.map((it, n) => [Math.max(0, +rc.q[n] || 0), it.d] as const).filter((x) => x[0]);
      const outL = p.items
        .filter((it) => it.qty - (it.got || 0) > 0)
        .map((it) => `${it.qty - (it.got || 0)} × ${it.d}`);
      const coll = /^Collected/.test(rc.how);
      poLog(
        p,
        `${no} ${all ? 'received in full' : 'partially received'}. Received ${gotNow.map((x) => x[0] + ' × ' + x[1]).join(', ')}. ${outL.length ? 'Still outstanding: ' + outL.join(', ') + '. ' : ''}${rc.how}, ${coll ? 'collected' : 'received'} by ${rc.by} on ${dFull(rc.d)}${p.rec.dn ? ', delivery note ' + p.rec.dn : ''}${p.rec.note ? '. Note: ' + p.rec.note : ''}`,
      );
      const iv = poInv(p);
      let autoI = false;
      if (
        all &&
        iv &&
        supLinesOk(p, iv) &&
        iv.st === 'To check' &&
        !p.query &&
        Math.abs(poInvDue(iv) - poTotal(p)) < 0.01
      ) {
        iv.st = 'Matched';
        autoI = true;
        poInvNote(iv, 'Order now fully received and the invoice matches, so it was approved to pay automatically');
        poLog(p, `Supplier invoice ${iv.no} matched ${no} once fully received and was approved to pay automatically`);
      }
      const vanMsg = vanAdd(p, gotNow);
      msg = vanMsg
        ? vanMsg
        : all && autoI
          ? `${no} received in full. Invoice ${iv!.no} matches and is approved to pay`
          : all
            ? `${no} received in full`
            : `${no} partially received. The rest is still on order`;
    });
    ui.toast(msg);
    if (back) navigate(`/jobs/${back}`, { state: { tab: 'po' } });
    else go('');
    return true;
  };

  /* ---------- edit (povSave) ---------- */
  const saveEdit = () => {
    const L = ed.items.filter((it) => String(it.d).trim());
    if (!L.length) {
      ui.toast('Add at least one item', true);
      return false;
    }
    const bad = L.find((it) => !(+it.qty > 0));
    if (bad) {
      ui.toast(`Add a quantity for ${bad.d}`, true);
      return false;
    }
    const badF = firstError(
      L.flatMap((it): [string, FieldKind, string][] => [
        [`The quantity for ${String(it.d).trim()}`, 'decimal', it.qty],
        [`The unit cost for ${String(it.d).trim()}`, 'money', it.cost],
      ]),
    );
    if (badF) {
      ui.toast(badF, true);
      return false;
    }
    const low = L.find((it) => (it.got || 0) > +it.qty);
    if (low) {
      ui.toast(`${low.got} of ${low.d} already received, so the quantity can't be lower`, true);
      return false;
    }
    mutate(() => {
      const was = poNet(p);
      const ch: string[] = [];
      const old = p.items;
      if (!p.items0) {
        p.items0 = old.map((o) => ({ d: o.d, qty: o.qty }));
        p.net0 = was;
      }
      L.forEach((it) => {
        const o = old.find((q) => q === it.o);
        const d = String(it.d).trim();
        if (!o) return ch.push(`added ${+it.qty} × ${d} at ${gbp(+it.cost || 0)}`);
        if (o.d !== d) ch.push(`"${o.d}" renamed to "${d}"`);
        if (+o.qty !== +it.qty) ch.push(`${o.d} quantity ${o.qty} to ${+it.qty}`);
        if (Math.abs(+o.cost - (+it.cost || 0)) >= 0.005)
          ch.push(`${o.d} unit cost ${gbp(o.cost)} to ${gbp(+it.cost || 0)}`);
      });
      old.forEach((o) => {
        if (!L.some((it) => it.o === o)) ch.push(`removed ${o.qty} × ${o.d}`);
      });
      if ((p.addr || '') !== ed.addr.trim()) ch.push(`address changed to ${ed.addr.trim() || 'none'}`);
      if ((p.notes || '') !== ed.notes.trim())
        ch.push(ed.notes.trim() ? `order notes set to "${ed.notes.trim()}"` : 'order notes cleared');
      p.items = L.map((it) => ({
        d: String(it.d).trim(),
        code: it.code,
        qty: +it.qty,
        cost: +it.cost || 0,
        got: it.got || 0,
      }));
      p.addr = ed.addr.trim();
      p.notes = ed.notes.trim();
      if (recd) p.status = p.items.every((x) => (x.got || 0) >= x.qty) ? 'Received' : 'Partially received';
      const now = poNet(p);
      if (ch.length)
        poLog(
          p,
          `${no} edited by ${ME}: ${ch.join('; ')}${Math.abs(now - was) >= 0.01 ? `. Net ${gbp(was)} to ${gbp(now)}` : ''}`,
        );
    });
    const sentNow = ['Sent', 'Partially received'].includes(p.status);
    ui.toast(
      sentNow ? `${no} updated. It has already gone to ${p.sup}, so send them the new version` : `${no} updated`,
      sentNow,
    );
    go('');
    return true;
  };

  /* ---------- the workspace tab bar ---------- */
  const tsave = (fin: boolean) => {
    const f = RCm ? saveReceipt : Em ? saveEdit : saveRef.current;
    if (f) {
      if (f() && fin) close();
      return;
    }
    if (fin) close();
    else ui.toast('All saved. Changes on this page save as you make them');
  };

  const nosend = (b: HTMLElement) => {
    const set = (how: string) => () => {
      mutate(() => {
        p.status = 'Sent';
        p.sentHow = how;
        poLog(p, `${no} marked as ordered with ${p.sup} by ${ME}: ${how.toLowerCase()}, no email sent`);
      });
      ui.toast(`${no} marked as ordered. No email needed`);
    };
    ui.menu(
      b,
      [
        { h: 'Ordered by phone', f: set('By phone') },
        { h: 'Ordered at the trade counter', f: set('At the trade counter') },
        { h: "Ordered on the supplier's website", f: set('On their website') },
        { h: 'Email not required', f: set('Not required') },
      ],
      true,
    );
  };

  /* ---------- steps ---------- */
  type Step = { k: string; l: string; s: string; sub: string; wait?: string; qy?: boolean };
  const nOrd = p.items.reduce((s, x) => s + (+x.qty || 0), 0);
  const nGot = p.items.reduce((s, x) => s + (x.got || 0), 0);
  const ok1 = !need && !p.declined;
  const sentOk = col ? ok1 && (!canc || recd) : sent;
  const invOk = !!i && ['Matched', 'Paid'].includes(i.st);
  const checking = onInv && !logging && !!i && !['log', 'editinv', 'another'].includes(mode);
  const steps: Step[] = [
    { k: 'raised', l: 'Raised', s: 'done', sub: `${dmy(p.d)}${p.by ? ', ' + first(p.by) : ''}` },
    {
      k: 'appr',
      l: 'Approved',
      s: ok1 ? 'done' : '',
      sub: need
        ? 'Waiting for the office'
        : p.appr && p.app
          ? dmy(p.appr.d) + ', ' + first(p.appr.by)
          : p.app
            ? 'Within their limit'
            : 'Raised by the office',
      wait: need ? 'Needs approval' : '',
    },
    {
      k: 'sent',
      l: col ? 'Ready to collect' : p.sentHow ? 'Ordered with supplier' : 'Sent to supplier',
      s: sentOk ? 'done' : '',
      sub: !col && p.sentHow ? p.sentHow + ', no email' : '',
      wait: 'Not sent yet',
    },
    {
      k: 'recv',
      l: 'Received',
      s: RCm ? 'act' : p.status === 'Received' ? 'done' : p.status === 'Partially received' ? 'part' : '',
      sub: RCm
        ? 'Receiving now'
        : p.status === 'Partially received'
          ? `${nGot} of ${nOrd}, ${nOrd - nGot} outstanding`
          : p.rec
            ? dmy(p.rec.d)
            : '',
      wait: col ? 'Awaiting collection' : 'Awaiting delivery',
    },
    {
      k: 'inv',
      l: 'Invoice logged',
      s: logging ? 'act' : i ? 'done' : '',
      sub: logging ? 'Logging now' : i ? i.no : '',
      wait: 'Awaiting invoice',
    },
    {
      k: 'invok',
      l: 'Invoice approved',
      s: invOk
        ? held0
          ? 'bad'
          : 'done'
        : i && (held0 || ['Query', 'Credit requested'].includes(i.st))
          ? 'bad'
          : checking
            ? 'act'
            : '',
      sub: !i
        ? ''
        : held0
          ? 'On hold, PO in query'
          : i.st === 'Query'
            ? 'In query' + poInvWaitTxt(i)
            : i.st === 'Credit requested'
              ? 'Awaiting credit note' + poInvWaitTxt(i)
              : invOk
                ? ''
                : checking
                  ? 'Checking now'
                  : '',
      wait: 'To check',
    },
    {
      k: 'paid',
      l: 'Paid',
      s: i && i.st === 'Paid' ? 'done' : '',
      sub: '',
      wait: i && i.due ? 'Due ' + dmy(i.due) : 'To pay',
    },
  ];
  if (!canc) {
    if (p.query) {
      const q = steps.find((x) => x.k === 'recv')!;
      if (q.s === 'done') {
        q.qy = true;
        q.sub = 'In query: ' + p.query.why.toLowerCase();
      } else if (q.s !== 'act') {
        q.s = 'bad';
        q.sub = 'In query: ' + p.query.why.toLowerCase();
      }
    }
    const iv2 = steps.find((x) => x.k === 'invok')!;
    if (i && !iv2.s && !iv2.sub) iv2.sub = 'To check';
    const nx = steps.find((x) => x.s !== 'done');
    if (nx && !nx.s) {
      nx.s = 'next';
      nx.sub = nx.wait || nx.sub;
    }
  } else {
    const s0 = steps.find((x) => !x.s || x.s === 'next');
    if (s0) {
      s0.s = 'bad';
      s0.l = p.declined ? 'Declined' : 'Cancelled';
      s0.sub = '';
    }
  }
  if (p.retro) {
    steps[0].l = 'Logged from invoice';
    steps[0].sub = dmy(p.d);
    steps[1].l = 'No PO approval';
    steps[1].sub = 'Bought without one';
    steps[2].l = 'Bought, no PO';
    steps[2].sub = p.boughtBy ? 'By ' + p.boughtBy : ' ';
  }
  const stepGo = (k: string) => {
    if (k === 'sent' && p.status === 'Raised' && !col && !need) {
      if (tab !== 'order') go('');
      else if (nosendRef.current) {
        nosendRef.current.scrollIntoView({ block: 'center' });
        nosend(nosendRef.current);
      }
      return;
    }
    if (['inv', 'invok', 'paid'].includes(k)) {
      if (!i && !need && !canc) a.invOpen(no);
      else go('tab=inv');
    } else if (k === 'recv' && !RCm && !need && ['Raised', 'Sent', 'Partially received'].includes(p.status))
      go('do=receive');
    else go('');
  };

  /* ---------- header ---------- */
  const apB = col ? (
    <button type="button" className="btn go" onClick={() => a.approve(no, true, false)}>
      <Icon name="check" />
      Approve for collection
    </button>
  ) : (
    <span className="posplit pvsp">
      <button type="button" className="btn go" onClick={() => a.approve(no, true, false)}>
        <Icon name="check" />
        Approve and send
      </button>
      <button
        type="button"
        className="btn go"
        aria-label="More approval options, including approve without sending"
        title="Approve without sending"
        onClick={(e) => a.apprMenu(e.currentTarget, no, false)}
      >
        <Icon name="chev" />
      </button>
    </span>
  );
  const stCell =
    need || canc ? (
      <PoChipX p={p} />
    ) : (
      <button
        type="button"
        className="postb"
        style={{ color: (POST[p.status] || POST.Raised)[2] }}
        aria-label={`Change status of ${no}`}
        onClick={(e) => a.statusMenu(e.currentTarget, no)}
      >
        <PovStChip p={p} />
        <Icon name="chev" />
      </button>
    );
  const meCell =
    recd || canc ? (
      <PoMeth p={p} />
    ) : (
      <button
        type="button"
        className="postb"
        style={{ color: (POMETH[p.type] || POMETH.Other)[3] }}
        aria-label={`Change delivery method of ${no}, now ${p.type}`}
        onClick={(e) => a.methMenu(e.currentTarget, no)}
      >
        <PoMeth p={p} />
        <Icon name="chev" />
      </button>
    );
  const bj = back;
  const head = (
    <>
      <div className="wst" role="tablist">
        <button className="wt" onClick={() => navigate('/purchase-orders')}>
          <Icon name="po" />
          Purchase orders
        </button>
        {bj && !j.gen && (
          <div
            className="wt"
            role="tab"
            tabIndex={0}
            onClick={() => navigate(`/jobs/${bj}`, { state: { tab: 'po' } })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') navigate(`/jobs/${bj}`, { state: { tab: 'po' } });
            }}
          >
            <span className={`ttag ${j.type}`}>{j.type ? TYPE_L[j.type] : ''}</span>
            <span className="num">{bj}</span>
            {j.name && <span className="wtn">{j.name.length > 20 ? j.name.slice(0, 19).trim() + '…' : j.name}</span>}
          </div>
        )}
        <div className="wt on" role="tab">
          <span className="ttag pvtag">PO</span>
          <span className="num">{no}</span>
          <span className="wtn">{p.sup}</span>
          <button className="wx" aria-label={`Close ${no}`} onClick={close}>
            <Icon name="x" />
          </button>
        </div>
        <span className="grow" />
        <div className="wsact">
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button className={`btn jsave ${Em ? 'dirty' : ''}`} onClick={() => tsave(false)}>
            <Icon name="check" />
            Save
          </button>
          <button className="btn go" onClick={() => tsave(true)}>
            Save and finish
          </button>
        </div>
      </div>
      <section className="jph card pvh2">
        <div className="jph1">
          <div className="jptop">
            <div className="jpk">
              <span className="ttag pvtag">Purchase order</span>
              <span className="jpno num">{no}</span>
              {j.gen ? (
                <span className="jpcat">
                  {p.gen}
                  {p.genNote ? ', ' + p.genNote : ''}
                </span>
              ) : (
                <span className="jpcat">
                  Job{' '}
                  <button
                    type="button"
                    className="lnk num"
                    title={`Open job ${j.no}`}
                    onClick={() => navigate(`/jobs/${j.no}`)}
                  >
                    {j.no}
                  </button>
                </span>
              )}
              {p.app && (
                <span className="apptag">
                  <Icon name="phone" />
                  Engineer app
                </span>
              )}
            </div>
            <h1 className="jpt">{p.sup}</h1>
          </div>
          <div className="jpright">
            <div className="jpanel">
              <div className="jpcell">
                <small>Status</small>
                <div>{stCell}</div>
              </div>
              <div className="jpcell">
                <small>Delivery method</small>
                <div>{meCell}</div>
              </div>
            </div>
            <div className="jpa">
              {RCm ? null : Em ? (
                <span className="pved">
                  <Icon name="edit" />
                  Editing
                </span>
              ) : (
                <>
                  {need ? (
                    apB
                  ) : canc ? (
                    <button type="button" className="btn" onClick={() => a.reinstate(no)}>
                      Reinstate
                    </button>
                  ) : null}
                  {canEd && (
                    <button type="button" className="btn" onClick={() => go('do=edit')}>
                      <Icon name="edit" />
                      Edit
                    </button>
                  )}
                  {!canc && (
                    <button
                      type="button"
                      className="circ sm pox"
                      aria-label={`Cancel ${no}`}
                      title="Cancel this purchase order"
                      onClick={() => a.cancel(no)}
                    >
                      <Icon name="x" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="jpinfo jpi2">
            <div className="jpm">
              {sp?.acc && (
                <span>
                  Account <b className="num">{sp.acc}</b>
                </span>
              )}
              <button
                type="button"
                className="jsitel"
                title="Open the supplier"
                onClick={() => navigate(`/suppliers/${encodeURIComponent(p.sup)}`)}
              >
                <Icon name="pin" />
                {sp?.branch || 'Open supplier'}
              </button>
            </div>
            <div className="jpm jpo" />
            <div className="jpm">
              {ow && (
                <span>
                  Orders contact <b>{ow.name || ''}</b>
                </span>
              )}
              {(ow?.email || sp?.email) && (
                <span>
                  <Icon name="mail" /> {ow?.email || sp?.email}
                </span>
              )}
              {(ow?.phone || sp?.phone) && (
                <span className="num">
                  <Icon name="phone" /> {ow?.phone || sp?.phone}
                </span>
              )}
              <span>
                Raised {dmy(p.d)} by <b>{p.by || 'the office'}</b>
              </span>
            </div>
            <div className="jpm jpo jpv" />
          </div>
        </div>
        <ol className="pvst pvst7">
          {steps.map((x) => (
            <li
              key={x.k}
              className={`${x.s || (canc ? 'off' : '')} ${x.qy ? 'qy' : ''}`}
              aria-current={x.s === 'act' || x.s === 'next' ? 'step' : undefined}
              onClick={() => stepGo(x.k)}
            >
              <i>{x.s === 'done' ? <Icon name="check" /> : x.s === 'bad' ? '!' : x.s === 'part' ? <u /> : null}</i>
              <b>{x.l}</b>
              <small>{x.sub || ' '}</small>
            </li>
          ))}
        </ol>
        <nav className="jtabs jnav" role="tablist">
          <button className={tab === 'order' ? 'on' : ''} role="tab" onClick={() => go('')}>
            <Icon name="po" />
            Order
          </button>
          <button className={tab === 'inv' ? 'on' : ''} role="tab" onClick={() => go('tab=inv')}>
            <Icon name="inv" />
            Supplier invoice
            {i && <span className="c">{poHeld(p) ? 'On hold' : i.st === 'Matched' ? 'Approved to pay' : i.st}</span>}
          </button>
        </nav>
      </section>
    </>
  );

  if (onInv) return <InvTab p={p} mode={mode} head={head} saveRef={saveRef} go={go} />;

  /* ---------- order tab ---------- */
  const out = p.items.reduce((s, x) => s + Math.max(0, x.qty - (x.got || 0)), 0);
  const edNet = ed.items.reduce((s, x) => s + (+x.qty || 0) * (+x.cost || 0), 0);
  const setEdItem = (n: number, k: 'd' | 'qty' | 'cost', v: string) =>
    setEd((e) => ({ ...e, items: e.items.map((x, m) => (m === n ? { ...x, [k]: v } : x)) }));
  const pib = (net: number, tot: number) => (
    <div className="pilsum">
      <div className="pib">
        <div className="pil">
          <span>Net</span>
          <b className="num">{gbp(net)}</b>
        </div>
        <div className="pil">
          <span>VAT at 20%</span>
          <b className="num">{gbp(tot - net)}</b>
        </div>
        <div className="pil tot">
          <span>Total</span>
          <b className="num">{gbp(tot)}</b>
        </div>
      </div>
    </div>
  );
  const rcvBtn = !canc && !need && p.status !== 'Received' && !Em && !RCm && (
    <button type="button" className="btn sm go" onClick={() => go('do=receive')}>
      <Icon name="check" />
      {p.status === 'Partially received' ? 'Receive the rest' : 'Receive'}
    </button>
  );
  const qryBtn = !RCm && !canc && !p.query && !need && (
    <button type="button" className="btn sm" title="Raise a query with the supplier" onClick={() => a.query(no)}>
      <Icon name="alert" />
      Query
    </button>
  );

  const itemsCard = Em ? (
    <section className="card njc rcc">
      <div className="njch">
        <div>
          <h2>Items</h2>
          <p>Change the lines, then save. The job's costs update to match.</p>
        </div>
        <span className="grow" />
        <button
          type="button"
          className="btn sm"
          onClick={() => {
            addFocus.current = true;
            setEd((e) => ({ ...e, items: [...e.items, { d: '', qty: '1', cost: '', got: 0, code: '', o: null }] }));
          }}
        >
          <Icon name="plus" />
          Add line
        </button>
      </div>
      <div className="tw">
        <table className="rct rcct pilt">
          <thead>
            <tr>
              <th>Item</th>
              <th style={{ width: '12%' }}>Qty</th>
              {recd && (
                <th className="c" style={{ width: '12%' }}>
                  Received
                </th>
              )}
              <th style={{ width: '18%' }}>Unit cost</th>
              <th className="r" style={{ width: '14%' }}>
                Net
              </th>
              <th style={{ width: 52 }} />
            </tr>
          </thead>
          <tbody>
            {ed.items.map((it, n) => (
              <tr key={n}>
                <td>
                  <input
                    className="in"
                    data-poved={`${n}:d`}
                    value={it.d}
                    placeholder="Description"
                    aria-label="Description"
                    onChange={(e) => setEdItem(n, 'd', e.target.value)}
                  />
                </td>
                <td>
                  <input
                    className="in num"
                    value={it.qty}
                    {...inputProps('decimal')}
                    aria-label="Quantity"
                    onChange={(e) => setEdItem(n, 'qty', clean('decimal', e.target.value))}
                  />
                </td>
                {recd && <td className="c num">{it.got || 0}</td>}
                <td>
                  <span className="rcpre">
                    <i>£</i>
                    <input
                      className="in num"
                      value={it.cost}
                      {...inputProps('money')}
                      aria-label="Unit cost"
                      onChange={(e) => setEdItem(n, 'cost', clean('money', e.target.value))}
                    />
                  </span>
                </td>
                <td className="num r">{gbp((+it.qty || 0) * (+it.cost || 0))}</td>
                <td className="r">
                  {!it.got && (
                    <button
                      type="button"
                      className="circ sm"
                      aria-label="Remove line"
                      onClick={() => setEd((e) => ({ ...e, items: e.items.filter((_, m) => m !== n) }))}
                    >
                      <Icon name="x" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pib(edNet, edNet * 1.2)}
    </section>
  ) : (
    <section className={`card njc rcc ${RCm ? 'pvrc' : ''}`} id="pvItems">
      <div className="njch">
        <div>
          <h2>Items</h2>
          <p>
            {RCm ? (
              'Enter the quantity received for each item in the highlighted column.'
            ) : (
              <>
                {p.items.length} line{p.items.length > 1 ? 's' : ''}
                {recd ? `, ${nGot} of ${nOrd} received` : ''}
                {p.status === 'Partially received' && (
                  <>
                    , <b style={{ color: '#A92F2F' }}>{out} outstanding</b>
                  </>
                )}
              </>
            )}
          </p>
        </div>
        {RCm ? (
          <>
            <span className="grow" />
            <button
              type="button"
              className="btn sm"
              onClick={() => setRc((r) => ({ ...r, q: p.items.map((x) => String(Math.max(0, x.qty - (x.got || 0)))) }))}
            >
              All outstanding
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={() => setRc((r) => ({ ...r, q: p.items.map(() => '0') }))}
            >
              Clear
            </button>
            <button type="button" className="btn sm" onClick={() => go('')}>
              Cancel
            </button>
            <button type="button" className="btn go sm" onClick={saveReceipt}>
              <Icon name="check" />
              Save receipt
            </button>
          </>
        ) : (
          <>
            {(qryBtn || rcvBtn) && <span className="grow" />}
            {qryBtn}
            {rcvBtn}
          </>
        )}
      </div>
      <div className="tw">
        <table className="rct rcct pilt">
          <thead>
            <tr>
              <th>Item</th>
              <th className="c" style={{ width: '12%' }}>
                Ordered
              </th>
              <th className="c" style={{ width: '12%' }}>
                Received
              </th>
              {(p.status === 'Partially received' || RCm) && (
                <th className="c" style={{ width: '13%' }}>
                  Outstanding
                </th>
              )}
              {RCm && (
                <th className="pvrcc" style={{ width: '15%' }}>
                  Receiving now
                </th>
              )}
              <th className="r" style={{ width: '13%' }}>
                Unit cost
              </th>
              <th className="r" style={{ width: '14%', paddingRight: 22 }}>
                Net
              </th>
            </tr>
          </thead>
          <tbody>
            {p.items.map((it, n) => (
              <tr key={n}>
                <td>
                  {it.d}
                  {it.code && (
                    <small className="muted num" style={{ display: 'block' }}>
                      {it.code}
                    </small>
                  )}
                </td>
                <td className="c num">{it.qty}</td>
                <td className="c num">{recd ? it.got || 0 : <span className="muted">0</span>}</td>
                {(p.status === 'Partially received' || RCm) && (
                  <td className="c num">
                    {it.qty - (it.got || 0) > 0 ? (
                      <span className="pvout">{it.qty - (it.got || 0)}</span>
                    ) : (
                      <span className="muted">0</span>
                    )}
                  </td>
                )}
                {RCm && (
                  <td className="pvrcc">
                    <input
                      className="in num"
                      value={rc.q[n]}
                      {...inputProps('decimal')}
                      aria-label={`Receiving now, ${it.d}`}
                      onChange={(e) =>
                        setRc((r) => ({ ...r, q: r.q.map((x, m) => (m === n ? clean('decimal', e.target.value) : x)) }))
                      }
                    />
                  </td>
                )}
                <td className="r num">{gbp(it.cost)}</td>
                <td className="r num" style={{ paddingRight: 22 }}>
                  {gbp(it.cost * it.qty)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pib(poNet(p), poTotal(p))}
    </section>
  );

  const ns = p.status === 'Raised' && !col && !need && !canc;
  const docCard = (
    <section className="card njc rcc">
      <div className="njch">
        <div>
          <h2>Document</h2>
        </div>
        {ns && (
          <>
            <span className="grow" />
            <button type="button" className="btn sm" onClick={() => a.mailSup(no)}>
              <Icon name="mail" />
              Email supplier
            </button>
            <button type="button" className="btn sm" ref={nosendRef} onClick={(e) => nosend(e.currentTarget)}>
              <Icon name="check" />
              No email needed
              <Icon name="chev" />
            </button>
          </>
        )}
      </div>
      <div className="pvdoc">
        <span className="dicon xs">
          <Icon name="doc" />
        </span>
        <div>
          <b>{no}.pdf</b>
          <small>
            {p.status === 'Raised' && !col
              ? 'Not sent to the supplier yet'
              : sent && !col
                ? 'Sent to ' + p.sup
                : 'Purchase order'}
          </small>
        </div>
        <span className="grow" />
        <button type="button" className="btn sm" onClick={() => a.doc(no)}>
          <Icon name="eye" />
          Preview
        </button>
        <button
          type="button"
          className="circ sm"
          aria-label={`Download ${no}`}
          title="Download"
          onClick={() => poDownload(p)}
        >
          <Icon name="down" />
        </button>
      </div>
    </section>
  );

  const seg =
    recd || canc || p.type === 'Other' ? null : (
      <div className="pvseg" role="group" aria-label="Delivery method">
        {['Delivery', 'Collection'].map((k) => (
          <button
            key={k}
            type="button"
            className={p.type === k ? 'on' : ''}
            aria-pressed={p.type === k}
            onClick={() => {
              a.setMeth(no, k, true);
              if (Em) setEd((e) => ({ ...e, addr: p.addr }));
            }}
          >
            <Icon name={k === 'Delivery' ? 'van' : 'pin'} />
            {k}
            <small>{k === 'Delivery' ? (j.gen ? 'To the yard' : 'To site') : 'From the branch'}</small>
          </button>
        ))}
      </div>
    );
  const staffE = engByKey(p.staff);
  const vanE = engByKey(p.van);
  const people = [ME, ...STAFF.map((e) => e.name), 'Site contact'];
  const dl = (
    <div className="pvdl">
      {Em ? (
        <>
          <label className="rcf">
            <span>{col ? 'Collect from' : 'Deliver to'}</span>
            <textarea
              className="in"
              rows={2}
              value={ed.addr}
              onChange={(e) => setEd((x) => ({ ...x, addr: e.target.value }))}
            />
          </label>
          <label className="rcf">
            <span>Order notes</span>
            <input
              className="in"
              value={ed.notes}
              placeholder="Shown on the purchase order"
              onChange={(e) => setEd((x) => ({ ...x, notes: e.target.value }))}
            />
          </label>
        </>
      ) : (
        <div>
          <small>{col ? 'Collect from' : 'Deliver to'}</small>
          <b>{p.addr || 'Not set'}</b>
        </div>
      )}
      {p.rec && (
        <div>
          <small>{p.status === 'Received' ? 'Received' : 'Received in part'}</small>
          <b>
            {dmy(p.rec.d)}, {p.rec.how.toLowerCase()}
            {p.rec.by ? ' by ' + p.rec.by : ''}
            {p.rec.dn && (
              <>
                , delivery note <span className="num">{p.rec.dn}</span>
              </>
            )}
          </b>
          {p.rec.note && <span>{p.rec.note}</span>}
        </div>
      )}
      {p.status === 'Partially received' && (
        <div className="pvoutb">
          <small>Still outstanding</small>
          {p.items
            .filter((x) => x.qty - (x.got || 0) > 0)
            .map((x, n) => (
              <b key={n}>
                <span className="num">{x.qty - (x.got || 0)}</span> × {x.d}
              </b>
            ))}
        </div>
      )}
      {p.notes && !Em && (
        <div>
          <small>Order notes</small>
          <b>{p.notes}</b>
        </div>
      )}
    </div>
  );
  const delCard = (
    <section className={`card njc rcc ${RCm ? 'pvrc' : ''}`} id="pvDel">
      <div className="njch">
        <div>
          <h2>{col ? 'Collection' : 'Delivery'}</h2>
        </div>
        {!canc && !need && p.status !== 'Received' && !Em && !RCm && <span className="grow" />}
      </div>
      {seg && !Em ? (
        <div className="pvline">
          {dl}
          {seg}
        </div>
      ) : (
        seg
      )}
      {p.gen === 'Tools and equipment' && (
        <div className="pvvan">
          <small>{p.status === 'Received' ? 'Added to equipment' : 'Add to whose equipment'}</small>
          {p.status === 'Received' ? (
            <b>{staffE ? staffE.name : 'Nobody, kept at the yard'}</b>
          ) : (
            <Dropdown
              value={p.staff || ''}
              onChange={(v) =>
                mutate(() => {
                  p.staff = v;
                })
              }
              options={[
                { value: '', label: 'Nobody, kept at the yard' },
                ...STAFF.map((e) => ({ value: e.k, label: e.name })),
              ]}
            />
          )}
          {staffE && (
            <span>
              {p.status === 'Received' ? '' : 'Each item is added to their equipment list as it is received. '}
              <button
                type="button"
                className="lnk"
                onClick={() => navigate(`/engineers/${encodeURIComponent(staffE.k)}?tab=kit`)}
              >
                Open {first(staffE.name)}'s equipment
              </button>
            </span>
          )}
        </div>
      )}
      {p.gen === 'Van stock' && (
        <div className="pvvan">
          <small>{p.status === 'Received' ? 'Added to van stock' : 'Stock goes onto'}</small>
          {p.status === 'Received' ? (
            <b>{vanE ? vanE.name + "'s van" : 'Not recorded'}</b>
          ) : (
            <Dropdown
              value={p.van || ''}
              onChange={(v) =>
                mutate(() => {
                  p.van = v;
                  if (v) poLog(p, `${no} set to go onto ${engByKey(v)?.name}'s van`);
                })
              }
              options={[
                { value: '', label: 'Choose a van' },
                ...VANS.map((k) => ({ value: k, label: (engByKey(k)?.name || k) + "'s van" })),
              ]}
            />
          )}
          {p.status !== 'Received' ? (
            <span>
              {p.vanAdded ? p.vanAdded + ' so far. ' : ''}Quantities are added to that van's stock as they are received.
            </span>
          ) : (
            <span>
              <button type="button" className="lnk" onClick={() => navigate(vanE ? `/engineers/${encodeURIComponent(vanE.k)}?tab=stock` : '/engineers')}>
                Open {vanE ? first(vanE.name) + "'s" : ''} van stock
              </button>
            </span>
          )}
        </div>
      )}
      {(!seg || Em) && dl}
      {RCm && (
        <div className="pvrcd">
          <h3>Receipt details</h3>
          <div className="rcfg porf">
            <label className="rcf full">
              <span>Arrival method</span>
              <Dropdown
                value={rc.how}
                onChange={(v) => setRc((r) => ({ ...r, how: v }))}
                options={PORHOW.map((v) => ({ value: v, label: v }))}
              />
            </label>
            <label className="rcf">
              <span>{/^Collected/.test(rc.how) ? 'Collected by' : 'Received by'}</span>
              <Dropdown
                search
                value={rc.by}
                onChange={(v) => setRc((r) => ({ ...r, by: v }))}
                options={people.map((v) => ({ value: v, label: v }))}
              />
            </label>
            <label className="rcf">
              <span>Date received</span>
              <Dpk value={rc.d} onChange={(v) => setRc((r) => ({ ...r, d: v }))} />
            </label>
            <label className="rcf full">
              <span>Delivery note no.</span>
              <input
                className="in num"
                value={rc.dn}
                placeholder="Optional"
                onChange={(e) => setRc((r) => ({ ...r, dn: e.target.value }))}
              />
            </label>
            <label className="rcf full">
              <span>Notes</span>
              <input
                className="in"
                value={rc.note}
                placeholder="Damaged, short, wrong item, left with reception"
                onChange={(e) => setRc((r) => ({ ...r, note: e.target.value }))}
              />
            </label>
          </div>
        </div>
      )}
    </section>
  );

  const kv = (l: string, v: ReactNode) => (
    <div>
      <small>{l}</small>
      <b>{v}</b>
    </div>
  );
  const invCard = i ? (
    (() => {
      const d = +(poInvDue(i) - i.poAmt).toFixed(2);
      const chk = i.st === 'To check' && !held0;
      const goB = (
        <button type="button" className={`btn ${chk ? 'go' : ''} sm`} onClick={() => a.invOpen(no)}>
          {chk ? (
            <>
              <Icon name="check" />
              Check invoice
            </>
          ) : i.st === 'Matched' && !held0 ? (
            'Pay invoice'
          ) : (
            'Open the invoice'
          )}
        </button>
      );
      const f = i.fileObj;
      return (
        <div className="pvinv one">
          <div>
            <b className="num">{i.no}</b>
            {held0 ? (
              <HoldChip />
            ) : (
              <ToneChip l={i.st === 'Matched' ? 'Approved to pay' : i.st} tone={PINV[i.st] || 'grey'} />
            )}
          </div>
          <div className="pvkv">
            {kv('Invoice total', <span className="num">{gbp(poInvDue(i))}</span>)}
            {kv(
              'Against the PO',
              Math.abs(d) < 0.01 ? (
                'Matches'
              ) : (
                <span className={`${d > 0 ? 'red' : ''} num`}>
                  {d > 0 ? '+' : '−'}
                  {gbp(Math.abs(d))}
                </span>
              ),
            )}
            {kv('Dated', dmy(i.d))}
            {kv('Payment due', i.due ? dmy(i.due) : 'Not set')}
          </div>
          {f ? (
            <div className="pvdoc">
              <span className="dicon xs">
                <Icon name="doc" />
              </span>
              <div>
                <b>{f.name}</b>
                <small>The supplier's invoice</small>
              </div>
              <span className="grow" />
              <button
                type="button"
                className="btn sm"
                onClick={() =>
                  ui.open({
                    k: 'file',
                    name: f.name,
                    sub: `Supplier invoice ${i.no}, ${p.sup}, against ${no}`,
                    url: f.url,
                    kind: f.kind,
                  })
                }
              >
                <Icon name="eye" />
                Preview
              </button>
              {goB}
              <a className="circ sm" href={f.url} download={f.name} aria-label="Download the invoice" title="Download">
                <Icon name="down" />
              </a>
            </div>
          ) : (
            <div className="pvdoc">
              <span className="dicon xs">
                <Icon name="doc" />
              </span>
              <div>
                <b>No document attached</b>
                <small>{i.st === 'Paid' ? 'Logged without the file' : "Add the supplier's PDF or a photo"}</small>
              </div>
              <span className="grow" />
              {i.st !== 'Paid' && (
                <button type="button" className="btn sm" onClick={() => go('tab=inv&do=editinv')}>
                  <Icon name="up" />
                  Attach
                </button>
              )}
              {goB}
            </div>
          )}
        </div>
      );
    })()
  ) : (
    <div className={`pvnone ${canc || need ? '' : 'row'}`}>
      {!canc && !need && (
        <button type="button" className="btn" onClick={() => a.invOpen(no)}>
          <Icon name="doc" />
          Log invoice
        </button>
      )}
      {canc
        ? 'Cancelled, so no invoice is expected.'
        : need
          ? 'An invoice can be logged once the order is approved.'
          : recd
            ? 'Received, and no invoice has been logged yet.'
            : 'No invoice yet. It normally follows the delivery.'}
    </div>
  );

  const qBan = p.query && (
    <div className="pvban red">
      <Icon name="alert" />
      <div>
        <b>
          In query with {p.sup}: {p.query.why.toLowerCase()}
        </b>
        <span>
          {p.query.note ? p.query.note + '. ' : ''}Raised {dmy(p.query.d)}
          {p.query.by ? ' by ' + p.query.by : ''}.{i ? ' The supplier invoice is on hold until this is resolved.' : ''}
        </span>
      </div>
      <span className="grow" />
      <button type="button" className="btn" onClick={() => a.mailSup(no)}>
        <Icon name="mail" />
        Email supplier
      </button>
      <button type="button" className="btn go" onClick={() => a.resolve(no)}>
        <Icon name="check" />
        Mark resolved
      </button>
    </div>
  );

  return (
    <>
      {head}
      {canc && (
        <div className="pvban red">
          <Icon name="x" />
          <div>
            <b>{p.declined ? 'Declined by the office' : 'Cancelled'}</b>
            <span>The items are off the job's costs. Reinstate it to carry on with the order.</span>
          </div>
        </div>
      )}
      {need && (
        <div className="pvban amber">
          <Icon name="alert" />
          <div>
            <b>Needs approval</b>
            <span>
              {p.hold
                ? 'Approval was withdrawn by ' + p.hold.by + '.'
                : `Raised by ${p.by} in the app. ${poLimitOf(p) ? 'It is over their £' + poLimitOf(p) + ' limit.' : 'They have no PO limit set.'}`}
            </span>
          </div>
          <span className="grow" />
          <button type="button" className="btn" style={{ color: '#A92F2F' }} onClick={() => a.decline(no, false)}>
            Decline
          </button>
          {apB}
        </div>
      )}
      <div className="pvg pvg15">
        <div className="pilr">
          {qBan}
          {itemsCard}
        </div>
        <div className="pilr">
          {docCard}
          {delCard}
          <section className="card njc rcc">
            <div className="njch">
              <div>
                <h2>Supplier invoice</h2>
              </div>
            </div>
            {invCard}
          </section>
        </div>
      </div>
      <div className="pvhalf">
        <section className="card njc rcc">
          <div className="njch">
            <div>
              <h2>Internal notes</h2>
              <p>Office only. Never sent to the supplier.</p>
            </div>
          </div>
          <div className="pvnb">
            <textarea
              ref={noteRef}
              className="in"
              rows={2}
              placeholder="Who you spoke to, what was agreed, expected dates"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button
              type="button"
              className="btn go sm"
              onClick={() => {
                const v = note.trim();
                if (!v) {
                  ui.toast('Type the note first', true);
                  noteRef.current?.focus();
                  return;
                }
                mutate(() => {
                  (p.inotes = p.inotes || []).push({ t: v, d: new Date().toISOString(), who: ME });
                });
                setNote('');
                ui.toast('Note added');
              }}
            >
              Add note
            </button>
          </div>
          {(p.inotes || []).length ? (
            <ul className="pvact">
              {p
                .inotes!.slice()
                .reverse()
                .map((n, k) => (
                  <li key={k} className="nt">
                    <i />
                    <div>
                      <b>{n.t}</b>
                      <small>
                        {dmy(n.d)}, {hm(new Date(n.d))}
                        {n.who ? ', ' + n.who : ''}
                      </small>
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <div className="pvnone">No notes yet.</div>
          )}
        </section>
        <section className="card njc rcc">
          <div className="njch">
            <div>
              <h2>Activity</h2>
              <p>Everything done on this order, newest first.</p>
            </div>
          </div>
          <ul className="pvact">
            {poActs(p).map((x, k) => (
              <li key={k}>
                <i />
                <div>
                  <b>{x.t}</b>
                  <small>
                    {dmy(x.d)}, {hm(new Date(x.d))}
                    {x.who ? ', ' + x.who : ''}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

/** poVanAdd: received stock goes onto the van, or tools onto the engineer's equipment. */
function vanAdd(p: Po, gotNow: readonly (readonly [number, string])[]) {
  if (!gotNow.length) return '';
  const txt = gotNow.map((x) => x[0] + ' × ' + x[1]).join(', ');
  const staff = engByKey(p.staff);
  if (p.gen === 'Tools and equipment' && staff) {
    poLog(p, `Added to ${staff.name}'s equipment from ${p.no}: ${txt}`);
    return `${p.no} received. ${txt} added to ${staff.name}'s equipment`;
  }
  const van = engByKey(p.van);
  if (p.gen !== 'Van stock' || !van) return '';
  p.vanAdded = (p.vanAdded ? p.vanAdded + ', ' : '') + txt;
  poLog(p, `Added to ${van.name}'s van stock from ${p.no}: ${txt}`);
  return `${p.no} received. ${gotNow.reduce((s, x) => s + x[0], 0)} items added to ${van.name}'s van stock`;
}
