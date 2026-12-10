import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { clean, fieldError, firstError, inputProps, type FieldKind } from '../../lib/fieldRules';
import { printElement } from '../../lib/print';
import { usePoActions } from './poActions';
import { HoldChip, ToneChip } from './PoBits';
import {
  ME,
  NOW,
  PINV,
  SUPPLIERS,
  addInv,
  dmy,
  gbp,
  mutate,
  nowIso,
  pilDue,
  poHeld,
  poInv,
  poInvDue,
  poInvNote,
  poInvWait,
  poLog,
  poNeedsAppr,
  poShortList,
  poShortVal,
  poTotal,
  supInvs,
  supInvsOf,
  supLinesOk,
  ymd,
  type InvFile,
  type Po,
  type SupInv,
} from './poData';
import { fileDownload, fileRead, poDownload } from './poDownload';
import { Dpk, Lf } from './PoForm';
import { ShortModal } from './PoModals';
import type { PoMode, SaveRef } from './PoPage';
import { usePoUi, type PoUi } from './poUiContext';

type Go = (q: string) => void;

/** The Supplier invoice tab: nothing yet, log one, check it, or credit it. */
export function InvTab({
  p,
  mode,
  head,
  saveRef,
  go,
}: {
  p: Po;
  mode: PoMode;
  head: ReactNode;
  saveRef: SaveRef;
  go: Go;
}) {
  const [view, setView] = useState('');
  const all = supInvsOf(p);
  const i = all.find((x) => x.no === view) ?? poInv(p);
  const need = poNeedsAppr(p);
  const canc = p.status === 'Cancelled';
  const recd = ['Partially received', 'Received'].includes(p.status);
  useEffect(() => () => void (saveRef.current = null), [saveRef]);

  if ((mode === 'log' && !i && !need && !canc) || ((mode === 'editinv' || mode === 'another') && i))
    return (
      <Pil p={p} i={mode === 'editinv' ? i : null} another={mode === 'another'} head={head} saveRef={saveRef} go={go} />
    );
  if (i && (mode === 'credit' || mode === 'cn'))
    return (
      <Scn
        p={p}
        i={i}
        start={mode === 'cn' || i.st === 'Credit requested' ? 'record' : 'request'}
        head={head}
        go={go}
      />
    );
  if (i) return <Pic p={p} i={i} all={all} head={head} go={go} setView={setView} />;
  return (
    <>
      {head}
      <section className="card njc rcc">
        <div className="pvnone" style={{ justifyItems: 'center', textAlign: 'center', padding: '34px 10px' }}>
          <Icon name="doc" />
          <b style={{ fontSize: 15, color: 'var(--head)' }}>No supplier invoice logged yet</b>
          <span>
            {canc
              ? 'This order is cancelled, so no invoice is expected.'
              : need
                ? 'The order needs approving before an invoice can be logged against it.'
                : recd
                  ? 'The goods are in. Log the invoice when it arrives.'
                  : 'It normally follows the delivery, but it can be logged now.'}
          </span>
          {!canc && !need && (
            <button type="button" className="btn go" onClick={() => go('tab=inv&do=log')}>
              <Icon name="doc" />
              Log invoice
            </button>
          )}
        </div>
      </section>
    </>
  );
}

/* =================== log or edit a supplier invoice (pilRender) =================== */
type PilLine = { d: string; qty: string; cost: string; po: number | null };
type Pil = {
  invNo: string;
  date: string;
  recd: string;
  terms: string;
  due: string;
  dueSet: boolean;
  vat: string;
  lines: PilLine[];
  file: InvFile | null;
  docs: InvFile[];
  fromPO: boolean;
  scan: { ok: boolean; title: string; msg: string } | null;
};
const TERMS = ['Pro forma', '7 days', '14 days', '30 days', '30 days end of month', '45 days', '60 days'];

function pilStart(p: Po, i: SupInv | null, another: boolean): Pil {
  const today = ymd(NOW);
  const terms = (i && i.terms) || SUPPLIERS[p.sup]?.terms || '30 days';
  let lines: PilLine[] =
    i && (i.lines || []).length
      ? i.lines!.map((l) => ({ d: l.d, qty: String(l.qty), cost: (+l.cost).toFixed(2), po: l.po }))
      : p.items.map((it, n) => ({ d: it.d, qty: String(it.qty), cost: (+it.cost).toFixed(2), po: n }));
  if (another) {
    const got = supInvsOf(p);
    lines = p.items
      .map((it, n): PilLine | null => {
        const billed = got.reduce(
          (s, x) => s + (x.lines || []).filter((l) => l.po === n).reduce((q, l) => q + (+l.qty || 0), 0),
          0,
        );
        const left = Math.max(0, (+it.qty || 0) - billed);
        return left > 0 ? { d: it.d, qty: String(left), cost: (+it.cost).toFixed(2), po: n } : null;
      })
      .filter((x): x is PilLine => !!x);
    if (!lines.length) lines = [{ d: '', qty: '1', cost: '', po: null }];
  }
  const date = i ? ymd(new Date(i.d)) : today;
  return {
    invNo: i ? i.no : '',
    date,
    recd: i && i.recd ? ymd(new Date(i.recd)) : today,
    terms,
    due: i && i.due ? ymd(new Date(i.due)) : pilDue(date, terms),
    dueSet: !!(i && i.due),
    vat: String(i && i.vatRate != null ? i.vatRate : 20),
    lines,
    file: (i && i.fileObj) || null,
    docs: i && i.docs ? i.docs.slice() : [],
    fromPO: !(i && (i.lines || []).length),
    scan: null,
  };
}
const pilSums = (P: Pil) => {
  const net = P.lines.reduce((s, l) => s + (+l.qty || 0) * (+l.cost || 0), 0);
  const vat = +((net * (+P.vat || 0)) / 100).toFixed(2);
  return { net: +net.toFixed(2), vat, tot: +(net + vat).toFixed(2) };
};

function PilNote({ l, p }: { l: PilLine; p: Po }) {
  const it = l.po != null ? p.items[l.po] : null;
  if (!it) return <span className="pilx new">Not on the PO</span>;
  const dq = (+l.qty || 0) - (+it.qty || 0);
  const dc = +((+l.cost || 0) - (+it.cost || 0)).toFixed(2);
  const rec = it.got || 0;
  if (!dq && !dc)
    return (
      <span className="pilx ok">
        <Icon name="check" />
        Matches the PO
        {rec < it.qty && p.status !== 'Raised' && p.status !== 'Sent' ? `, ${rec} of ${it.qty} received` : ''}
      </span>
    );
  return (
    <span className="pilx bad">
      {dq ? `PO has ${it.qty}` : ''}
      {dq && dc ? ', ' : ''}
      {dc ? `PO price ${gbp(it.cost)}` : ''}
    </span>
  );
}

/** poInvMail: the query email (a credit goes through the credit screen). */
function invQueryMail(ui: PoUi, p: Po, i: SupInv) {
  const sp = SUPPLIERS[p.sup];
  const w = sp?.accounts;
  const diff = +(poInvDue(i) - i.poAmt).toFixed(2);
  const nm = w && w.name && !/accounts|credit|counter/i.test(w.name) ? ' ' + w.name.split(' ')[0] : '';
  const items = p.items
    .map(
      (it) => `• ${it.qty} × ${it.d} at ${gbp(it.cost)}${(it.got || 0) < it.qty ? ` (${it.got || 0} received)` : ''}`,
    )
    .join('\n');
  ui.mail({
    title: 'Query supplier invoice',
    to: w?.email || sp?.email || '',
    subject: `Invoice query: ${i.no}, our PO ${p.no}`,
    body: `Hi${nm},\n\nWe have a query on your invoice ${i.no} for ${gbp(i.amt)}, raised against our purchase order ${p.no}.\n\n${Math.abs(diff) >= 0.01 ? `The invoice is ${gbp(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than the order, which totals ${gbp(i.poAmt)} including VAT.` : 'Before we can approve it we need to check the following.'}\n\nWhat we ordered:\n${items}\n\nCan you let us know why it differs, or send a corrected invoice or credit note? We have put the invoice on hold until this is sorted.\n\nThanks,`,
    atts: [`${p.no}.pdf`].concat(i.file ? [i.file] : []),
    sup: p.sup,
    fn: 'Accounts',
    log: (to) => `Invoice ${i.no} queried with ${p.sup}, ${to}`,
    on: () => {
      i.st = 'Query';
      i.why = `In query with the supplier${Math.abs(diff) >= 0.01 ? ', ' + gbp(Math.abs(diff)) + (diff > 0 ? ' over' : ' under') + ' the PO' : ''}.`;
      poInvNote(i, 'Queried with the supplier');
      poLog(p, `Supplier invoice ${i.no} on ${p.no} put in query`);
    },
  });
}

function Pil({
  p,
  i,
  another,
  head,
  saveRef,
  go,
}: {
  p: Po;
  i: SupInv | null;
  another: boolean;
  head: ReactNode;
  saveRef: SaveRef;
  go: Go;
}) {
  const ui = usePoUi();
  const a = usePoActions();
  const [P, setP] = useState<Pil>(() => pilStart(p, i, another));
  const set = (x: Partial<Pil>) => setP((o) => ({ ...o, ...x }));
  const edit = !!i;
  const s0 = pilSums(P);
  const pt = poTotal(p);
  const no = p.no;
  const addFocus = useRef(false);
  const invNoRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!addFocus.current) return;
    addFocus.current = false;
    const L = document.querySelectorAll<HTMLInputElement>('.ill .sil input[aria-label="Description"]');
    L[L.length - 1]?.focus();
  }, [P.lines.length]);

  const setLine = (n: number, k: 'd' | 'qty' | 'cost', v: string) =>
    setP((o) => ({ ...o, fromPO: false, lines: o.lines.map((l, m) => (m === n ? { ...l, [k]: v } : l)) }));
  const takeFile = (f: File | undefined) => {
    if (!f) return;
    const d = fileRead(f);
    set({
      file: d,
      scan: {
        ok: false,
        title: 'Attached, but not read',
        msg:
          d.kind === 'image'
            ? "Photos and scans can't be read here, only PDFs with real text. The lines below are from the PO, so check them against the invoice."
            : d.kind === 'pdf'
              ? 'Reading a PDF needs an internet connection. The lines below are from the PO, so check them against the invoice.'
              : 'Only PDFs can be read. The lines below are from the PO.',
      },
    });
  };

  /** data-pilsave: returns the invoice when saved. */
  const save = (noAuto: boolean): SupInv | null => {
    const L = P.lines.filter((l) => String(l.d).trim() && (+l.qty || 0) && String(l.cost).trim() !== '');
    if (!P.invNo.trim()) {
      ui.toast("Add the supplier's invoice number", true);
      invNoRef.current?.focus();
      return null;
    }
    if (!L.length) {
      ui.toast('Add at least one line with a quantity and cost', true);
      return null;
    }
    const bad = firstError([
      ...L.flatMap((l): [string, FieldKind, string][] => [
        [`The quantity for ${String(l.d).trim()}`, 'decimal', l.qty],
        [`The unit cost for ${String(l.d).trim()}`, 'money', l.cost],
      ]),
      ['VAT rate', 'percent', P.vat],
    ]);
    if (bad) {
      ui.toast(bad, true);
      return null;
    }
    if (!edit && supInvs(p.sup).some((q) => q.no.toLowerCase() === P.invNo.trim().toLowerCase())) {
      ui.toast(`Invoice ${P.invNo.trim()} from ${p.sup} is already logged`, true);
      return null;
    }
    const s2 = pilSums(P);
    const others = supInvsOf(p).filter((x) => x !== i);
    const poAmt = another ? Math.max(0, +(pt - others.reduce((s, x) => s + poInvDue(x), 0)).toFixed(2)) : pt;
    const data = {
      no: P.invNo.trim(),
      po: no,
      job: p.j.no,
      amt: s2.tot,
      net: s2.net,
      vat: s2.vat,
      vatRate: +P.vat || 0,
      poAmt: i ? i.poAmt : poAmt,
      d: new Date(P.date + 'T12:00').toISOString(),
      recd: P.recd ? new Date(P.recd + 'T12:00').toISOString() : null,
      due: P.due ? new Date(P.due + 'T12:00').toISOString() : null,
      terms: P.terms,
      lines: L.map((l) => ({ d: String(l.d).trim(), qty: +l.qty, cost: +l.cost || 0, po: l.po })),
      file: P.file ? P.file.name : '',
      fileObj: P.file || null,
      docs: P.docs.slice(),
    };
    let inv = i;
    let auto = false;
    mutate(() => {
      if (inv) {
        const was = inv.amt;
        Object.assign(inv, data);
        if (Math.abs(was - data.amt) >= 0.01 && inv.st === 'Matched') inv.st = 'To check';
        poInvNote(inv, `Edited, now ${gbp(data.amt)}`);
      } else {
        inv = { ...data, sup: p.sup, st: 'To check', log: [], adj: another || undefined };
        poInvNote(inv, `Logged against ${no}, ${gbp(data.amt)}`);
        addInv(inv);
        poLog(p, `Supplier invoice ${inv.no} for ${gbp(data.amt)} logged against ${no}`);
      }
      const lok = supLinesOk(p, inv);
      if (!lok && inv.st === 'To check' && Math.abs(data.amt - inv.poAmt) < 0.01)
        poInvNote(inv, 'The total matches the PO but the lines differ, so it needs checking by hand');
      auto =
        lok &&
        inv.st === 'To check' &&
        Math.abs(data.amt - inv.poAmt) < 0.01 &&
        p.status === 'Received' &&
        !p.query &&
        !noAuto &&
        !another;
      if (auto) {
        inv.st = 'Matched';
        poInvNote(inv, 'Matches the PO and the order is fully received, so it was approved to pay automatically');
        poLog(
          p,
          `Supplier invoice ${inv.no} matched ${no} (${gbp(data.amt)}, fully received) and was approved to pay automatically`,
        );
      }
    });
    const diff = +(data.amt - inv!.poAmt).toFixed(2);
    go('tab=inv');
    if (auto) ui.toast(`Saved. ${inv!.no} matches ${no} and is approved to pay`);
    else
      ui.toast(
        p.query
          ? `Saved and put on hold. ${no} is in query`
          : Math.abs(diff) < 0.01
            ? 'Saved. It matches the PO'
            : `Saved. It is ${gbp(Math.abs(diff))} ${diff > 0 ? 'over' : 'under'} the PO`,
        !!p.query || Math.abs(diff) >= 0.01,
      );
    return inv;
  };
  useEffect(() => {
    saveRef.current = () => !!save(false);
  });
  const save2 = (k: 'query' | 'credit') => {
    const inv = save(true);
    if (!inv) return;
    if (k === 'query') setTimeout(() => invQueryMail(ui, p, inv), 60);
    else go('tab=inv&do=credit');
  };

  const off = Math.abs(s0.tot - pt) >= 0.01;
  const diff = +(s0.tot - pt).toFixed(2);
  const saveB = (sm: boolean) => (
    <button type="button" className={`btn go ${sm ? 'sm' : ''}`} onClick={() => save(false)}>
      <Icon name="check" />
      {edit ? 'Save changes' : 'Save invoice'}
    </button>
  );
  const fileIn = (multi: boolean) => (
    <input
      type="file"
      hidden
      multiple={multi}
      accept={multi ? undefined : 'application/pdf,image/*'}
      onChange={(e) => {
        const fs = [...(e.target.files || [])];
        e.target.value = '';
        if (multi) set({ docs: [...P.docs, ...fs.map(fileRead)] });
        else takeFile(fs[0]);
      }}
    />
  );
  return (
    <>
      {head}
      <div
        className="invgrid sinv"
        onDragOver={(e) => {
          if ((e.target as HTMLElement).closest('.pildoc')) e.preventDefault();
        }}
        onDrop={(e) => {
          if (!(e.target as HTMLElement).closest('.pildoc')) return;
          e.preventDefault();
          takeFile(e.dataTransfer.files[0]);
        }}
      >
        <section className="card njc invc pildoc">
          <div className="njch">
            <div>
              <h2>{edit ? 'Edit supplier invoice' : 'Log supplier invoice'}</h2>
              <p>
                {P.lines.length} line{P.lines.length !== 1 ? 's' : ''}, {gbp(s0.tot)} including VAT
              </p>
            </div>
            <div className="njbtns">
              <button type="button" className="btn sm" onClick={() => go('tab=inv')}>
                Cancel
              </button>
              {saveB(true)}
            </div>
          </div>
          {p.query && (
            <div
              className="njnote amber"
              style={{ margin: '0 0 12px', background: '#FCEBEA', borderColor: '#F0C7C5', color: '#A92F2F' }}
            >
              <Icon name="alert" />
              <span>
                <b>
                  {no} is in query: {p.query.why.toLowerCase()}.
                </b>{' '}
                You can log the invoice, but it goes on hold until the query is resolved.
              </span>
            </div>
          )}
          {p.status !== 'Received' && (
            <div className="njnote amber" style={{ margin: '0 0 12px' }}>
              <Icon name="alert" />
              <span>
                {p.status === 'Partially received'
                  ? 'Only part of this order has been received.'
                  : 'Nothing on this order has been received yet.'}{' '}
                Log the invoice now, approve it to pay once the goods are in.
              </span>
            </div>
          )}
          {!P.file && (
            <label className="pildrop sm" id="pilDrop">
              <Icon name="up" />
              <div>
                <b>Drop the supplier's invoice here, or click to choose it</b>
                <small>A PDF is read automatically: invoice number, dates, terms, lines and totals.</small>
              </div>
              {fileIn(false)}
            </label>
          )}
          {P.scan && (
            <div className={`pilscan ${P.scan.ok ? 'ok' : 'no'}`} style={{ margin: '0 0 12px' }}>
              <Icon name={P.scan.ok ? 'check' : 'alert'} />
              <div>
                <b>{P.scan.title}</b>
                <span>{P.scan.msg}</span>
              </div>
            </div>
          )}
          <div className="five">
            <Lf cls="lf" l="Their invoice no.">
              <input
                ref={invNoRef}
                className="in num"
                value={P.invNo}
                placeholder="As printed"
                onChange={(e) => set({ invNo: e.target.value })}
              />
            </Lf>
            <Lf cls="lf" l="Invoice date">
              <Dpk value={P.date} onChange={(v) => set({ date: v, due: P.dueSet ? P.due : pilDue(v, P.terms) })} />
            </Lf>
            <Lf cls="lf" l="Date received">
              <Dpk value={P.recd} onChange={(v) => set({ recd: v })} />
            </Lf>
            <Lf cls="lf" l="Payment terms">
              <Dropdown
                value={P.terms}
                onChange={(v) => set({ terms: v, due: pilDue(P.date, v), dueSet: false })}
                options={[...new Set([...TERMS, P.terms])].map((t) => ({ value: t, label: t }))}
              />
            </Lf>
            <Lf
              cls="lf"
              l={
                <>
                  Payment due <small>{P.dueSet ? 'Set by hand' : 'From the terms'}</small>
                </>
              }
            >
              <Dpk value={P.due} onChange={(v) => set({ due: v, dueSet: true })} />
            </Lf>
          </div>
          <div className="ilc">
            <div className="ilh">
              <b>Invoice lines</b>
              <span className="muted sm">
                {P.fromPO ? 'Started from the PO, change anything that differs' : 'As on the invoice'}
              </span>
              <span className="grow" />
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  addFocus.current = true;
                  setP((o) => ({ ...o, lines: [...o.lines, { d: '', qty: '1', cost: '', po: null }] }));
                }}
              >
                <Icon name="plus" />
                Add line
              </button>
            </div>
            <div className="ill">
              {P.lines.length ? (
                P.lines.map((l, n) => (
                  <div key={n} className="ilr sil">
                    <input
                      className="in"
                      value={l.d}
                      placeholder="Description, such as Carriage"
                      aria-label="Description"
                      onChange={(e) => setLine(n, 'd', e.target.value)}
                    />
                    <input
                      className="in num q"
                      value={l.qty}
                      {...inputProps('decimal')}
                      aria-label="Quantity"
                      onChange={(e) => setLine(n, 'qty', clean('decimal', e.target.value))}
                    />
                    <span className="muted">×</span>
                    <span className="rcpre c">
                      <i>£</i>
                      <input
                        className="in num"
                        value={l.cost}
                        {...inputProps('money')}
                        placeholder="0.00"
                        aria-label="Unit cost"
                        onChange={(e) => setLine(n, 'cost', clean('money', e.target.value))}
                      />
                    </span>
                    <span className="sim">
                      <PilNote l={l} p={p} />
                    </span>
                    <b className="num">{gbp((+l.qty || 0) * (+l.cost || 0))}</b>
                    <button
                      type="button"
                      className="circ sm"
                      aria-label="Remove line"
                      onClick={() => setP((o) => ({ ...o, lines: o.lines.filter((_, m) => m !== n) }))}
                    >
                      <Icon name="x" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="muted sm" style={{ padding: 12 }}>
                  No lines yet. Add the lines from the invoice.
                </div>
              )}
            </div>
          </div>
          <div className="silsum silq15">
            <span className="silqw">
              <small>Something wrong?</small>
              <span className="silqb">
                <button type="button" className="btn" onClick={() => save2('query')}>
                  <Icon name="mail" />
                  Save and query
                </button>
                {off && (
                  <button type="button" className="btn" onClick={() => save2('credit')}>
                    <Icon name="mail" />
                    Save and request credit
                  </button>
                )}
              </span>
            </span>
            <div className="pib">
              <div className="pil">
                <span>Net</span>
                <b className="num">{gbp(s0.net)}</b>
              </div>
              <div className="pil">
                <span>
                  VAT at{' '}
                  <input
                    className="in num pilvat"
                    value={P.vat}
                    {...inputProps('percent')}
                    aria-label="VAT rate"
                    onChange={(e) => set({ vat: clean('percent', e.target.value) })}
                  />
                  %
                </span>
                <b className="num">{gbp(s0.vat)}</b>
              </div>
              <div className="pil tot">
                <span>Invoice total</span>
                <b className="num">{gbp(s0.tot)}</b>
              </div>
              <div className="pil">
                <span>PO total, including VAT</span>
                <b className="num">{gbp(pt)}</b>
              </div>
              <div className={`pil ${off ? (diff > 0 ? 'bad' : 'warn') : 'ok'}`}>
                <span>{off ? (diff > 0 ? 'Over the PO by' : 'Under the PO by') : 'Difference'}</span>
                <b className="num">{off ? gbp(Math.abs(diff)) : 'None, it matches'}</b>
              </div>
            </div>
          </div>
          <div className="pofoot silfoot">
            <span className="grow" />
            {saveB(false)}
          </div>
        </section>
        <section className="card njc pildoc">
          <div className="njch">
            <div>
              <h2>Documents</h2>
              <p>
                {P.file
                  ? 'Add anything else for reference: delivery note, email, photo.'
                  : 'Upload the invoice to read it in.'}
              </p>
            </div>
            <label className="btn sm">
              <Icon name="plus" />
              Upload
              {fileIn(!!P.file)}
            </label>
          </div>
          <div className="docs">
            {P.file ? (
              <DocRow
                d={P.file}
                main
                sub="Supplier's invoice"
                eye={false}
                rename={(v) => set({ file: { ...P.file!, name: v } })}
                remove={() => set({ file: null, scan: null })}
              />
            ) : (
              <div className="docr2 one">
                <span className="dicon xs">
                  <Icon name="inv" />
                </span>
                <div className="grow">
                  <b>No invoice document yet</b>
                  <small>Supplier's invoice</small>
                </div>
              </div>
            )}
            {P.docs.map((d, n) => (
              <DocRow
                key={n}
                d={d}
                sub="Added for reference"
                eye
                rename={(v) => set({ docs: P.docs.map((x, m) => (m === n ? { ...x, name: v } : x)) })}
                remove={() => set({ docs: P.docs.filter((_, m) => m !== n) })}
              />
            ))}
            <PoDocRow p={p} doc={() => a.doc(no)} />
          </div>
          {P.file && (
            <div className="pilprev" id="pilPrev" style={{ marginTop: 12 }}>
              {P.file.kind === 'image' ? (
                <img src={P.file.url} alt="Uploaded invoice" />
              ) : P.file.kind === 'pdf' ? (
                <iframe src={P.file.url} title={P.file.name} style={{ width: '100%', height: 520, border: 0 }} />
              ) : (
                <div className="pdfload">This file type can't be shown here. Download it instead.</div>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/** sidRow: an uploaded document, renamed in place. */
function DocRow({
  d,
  main,
  sub,
  eye,
  rename,
  remove,
  open,
}: {
  d: InvFile;
  main?: boolean;
  sub: string;
  eye: boolean;
  rename: (v: string) => void;
  remove: () => void;
  open?: () => void;
}) {
  const ui = usePoUi();
  return (
    <div className="docr2 one">
      <span className="dicon xs">
        <Icon name={main ? 'inv' : 'doc'} />
      </span>
      <div className="grow">
        <input
          className="sidn"
          value={d.name}
          aria-label="Document name"
          title="Click to rename"
          onChange={(e) => rename(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        <small>{sub}</small>
      </div>
      <div className="dact">
        {eye && (
          <>
            <button
              type="button"
              className="circ sm"
              aria-label={`Preview ${d.name}`}
              onClick={() => (open ? open() : ui.open({ k: 'file', name: d.name, sub: '', url: d.url, kind: d.kind }))}
            >
              <Icon name="eye" />
            </button>
            <button type="button" className="circ sm" aria-label={`Download ${d.name}`} onClick={() => fileDownload(d)}>
              <Icon name="down" />
            </button>
          </>
        )}
        <button type="button" className="circ sm sidx" aria-label={`Remove ${d.name}`} title="Remove" onClick={remove}>
          <Icon name="x" />
        </button>
      </div>
    </div>
  );
}

function PoDocRow({ p, doc }: { p: Po; doc: () => void }) {
  return (
    <div className="docr2 one">
      <span className="dicon xs">
        <Icon name="doc" />
      </span>
      <div className="grow">
        <b>{p.no}.pdf</b>
        <small>Purchase order</small>
      </div>
      <div className="dact">
        <button type="button" className="circ sm" aria-label={`Preview ${p.no}`} onClick={doc}>
          <Icon name="eye" />
        </button>
        <button type="button" className="circ sm" aria-label={`Download ${p.no}`} onClick={() => poDownload(p)}>
          <Icon name="down" />
        </button>
      </div>
    </div>
  );
}

/* =================== check the invoice (picRender, picMerge, supPayInject) =================== */
const supPaid = (i: SupInv) => (i.pays || []).reduce((s, x) => s + x.amt, 0);
const supBal = (i: SupInv) => (i.st === 'Paid' && !(i.pays || []).length ? 0 : +(poInvDue(i) - supPaid(i)).toFixed(2));

function Pic({
  p,
  i,
  all,
  head,
  go,
  setView,
}: {
  p: Po;
  i: SupInv;
  all: SupInv[];
  head: ReactNode;
  go: Go;
  setView: (no: string) => void;
}) {
  const a = usePoActions();
  const ui = usePoUi();
  const no = p.no;
  const [short, setShort] = useState(false);
  const [sample, setSample] = useState(false);
  const [pay, setPay] = useState(() => ({
    amt: Math.max(0, supBal(i)).toFixed(2),
    d: ymd(NOW),
    how: 'Bank transfer',
    ref: '',
  }));

  const due = poInvDue(i);
  const diff = +(due - i.poAmt).toFixed(2);
  const off = Math.abs(diff) >= 0.01;
  const sv = poShortVal(p, i);
  const isShort = sv > 0.01 && i.st !== 'Paid';
  const partOk = p.status !== 'Received' && !isShort && i.st === 'To check';
  const wd = poInvWait(i);
  const wt = wd
    ? `, ${wd.n === 0 ? 'raised today' : wd.n + ' day' + (wd.n === 1 ? '' : 's') + ' ago'}${wd.chased ? ', chased ' + dmy(wd.chased) : ''}`
    : '';
  const held = poHeld(p);
  const proforma = /pro forma/i.test(SUPPLIERS[p.sup]?.terms || '');
  const sl = poShortList(p, i);
  const slT = sl.map((x) => `${x.n} × ${x.d}`).join(', ');
  const unrec = sv > 0.01 && ['To check', 'Query', 'Credit requested'].includes(i.st) && !proforma;
  let say = held
    ? `Resolve the PO query before this can be ${i.st === 'Matched' ? 'paid' : 'approved'}.`
    : unrec
      ? `It charges ${gbp(sv)} for items not received yet: ${slT}. Receive them, get a credit note or a revised invoice (use Edit), or query it.${wt ? ' ' + (i.st === 'Query' ? 'In query' : 'Credit note requested') + wt + '.' : ''}`
      : i.st === 'Paid'
        ? 'Paid. Nothing more to do.'
        : i.st === 'Matched'
          ? 'Approved to pay. Mark it paid once the payment has gone.'
          : i.st === 'Query'
            ? `In query with the supplier${wt}. Approve it once it is settled.`
            : i.st === 'Credit requested'
              ? `Waiting for a credit note${wt}. Record it when it arrives.`
              : partOk && diff < 0
                ? 'It only charges for what has arrived, so it is under the PO total. Approve it, and the rest can be invoiced when it turns up.'
                : off
                  ? 'It does not match the PO. Query it, ask for a credit, or approve it as it is.'
                  : 'It matches the PO. Check the lines and the document, then approve it.';
  if (i.st === 'Matched' && /Mark it paid/.test(say))
    say = 'Approved to pay. Record the payment below once it has gone.';

  /* ---------- the actions (data-pia) ---------- */
  const approveNow = () => {
    mutate(() => {
      i.st = 'Matched';
      i.why = off ? `Approved ${gbp(Math.abs(diff))} ${diff > 0 ? 'over' : 'under'} the PO by ${ME}.` : '';
      poInvNote(
        i,
        off ? `Approved to pay, ${gbp(Math.abs(diff))} ${diff > 0 ? 'over' : 'under'} the PO` : 'Approved to pay',
      );
      poLog(p, `Supplier invoice ${i.no} approved to pay, ${gbp(poInvDue(i))}`);
    });
    ui.toast(`${i.no} approved to pay`);
  };
  const pia = (k: string) => {
    if (k === 'approve' && !held && sv > 0.01 && !proforma) return setShort(true);
    if (k === 'poq') {
      const w = p.query!.why;
      mutate(() => {
        p.query = null;
        poLog(p, `${no} query resolved (${w.toLowerCase()})`);
        poInvNote(i, 'PO query resolved, hold lifted');
      });
      return ui.toast(`${no} is no longer in query. The invoice can be approved`);
    }
    if ((k === 'approve' || k === 'paid') && held) return ui.toast(`${no} is in query. Resolve it first`, true);
    if (k === 'query') return invQueryMail(ui, p, i);
    if (k === 'credit') return go('tab=inv&do=credit');
    if (k === 'cn') return go('tab=inv&do=cn');
    if (k === 'approve') return approveNow();
    if (k === 'unapprove') {
      mutate(() => {
        i.st = 'To check';
        poInvNote(i, 'Approval undone');
      });
      return ui.toast('Back to check');
    }
  };
  const chase = () => {
    const sp = SUPPLIERS[p.sup];
    const cr = i.st === 'Credit requested';
    ui.mail({
      title: 'Chase supplier',
      to: sp?.accounts?.email || sp?.email || '',
      subject: `Chasing: ${cr ? 'credit note request' : 'invoice query'}, ${i.no}, our PO ${no}`,
      body: `Hi,\n\nWe ${cr ? 'asked for a credit note against' : 'raised a query on'} your invoice ${i.no} for ${gbp(i.amt)}${wd ? ' on ' + dmy(wd.d) : ''} and have not had a reply yet.\n\nThe invoice stays on hold, so we can't pay it until this is sorted. Can you come back to us this week?\n\nThanks,`,
      atts: [`${no}.pdf`].concat(i.file ? [i.file] : []),
      sup: p.sup,
      fn: 'Accounts',
      log: (to) => `Chased ${p.sup} on invoice ${i.no}, ${to}`,
      on: () => {
        i.chased = nowIso();
        poInvNote(i, 'Chased the supplier');
        poLog(p, `Chased ${p.sup} on supplier invoice ${i.no} (${cr ? 'credit note' : 'query'})`);
      },
    });
  };

  type Act = [string, ReactNode, boolean?];
  const B = (k: string, l: ReactNode, go2?: boolean): Act => [k, l, go2];
  const qI = <Icon name="mail" />;
  const dI = <Icon name="doc" />;
  const cI = <Icon name="check" />;
  const chaseB: Act = ['chase', <>{qI}Chase supplier</>];
  const rcvB: Act = ['receive', <>{cI}Receive items</>, true];
  let acts: Act[] = held
    ? [B('poq', <>{cI}Mark PO query resolved</>), B('query', <>{qI}Query with supplier</>)]
    : unrec
      ? [
          ...(i.st === 'To check'
            ? [B('query', <>{qI}Query with supplier</>), B('credit', <>{qI}Request credit note</>)]
            : [chaseB]),
          B('cn', 'Record credit note'),
          B('approve', 'Approve anyway'),
          rcvB,
        ]
      : i.st === 'Paid'
        ? []
        : i.st === 'Matched'
          ? [B('unapprove', 'Undo approval'), B('credit', <>{dI}Credit note</>)]
          : i.st === 'Query' || i.st === 'Credit requested'
            ? [
                chaseB,
                ...(i.st === 'Query' ? [B('credit', <>{qI}Request credit note</>)] : []),
                B('cn', 'Record credit note'),
                B('approve', off ? 'Approve anyway' : <>{cI}Approve to pay</>, !off),
              ]
            : partOk && diff < 0
              ? [B('query', <>{qI}Query with supplier</>), B('approve', <>{cI}Approve to pay</>, true)]
              : off
                ? [
                    B('query', <>{qI}Query with supplier</>),
                    B('credit', <>{qI}Request credit note</>),
                    B('cn', 'Record credit note'),
                    B('approve', 'Approve anyway'),
                  ]
                : [
                    B('query', <>{qI}Query with supplier</>),
                    B('credit', <>{dI}Credit note</>),
                    B('approve', <>{cI}Approve to pay</>, true),
                  ];
  if (i.st === 'Paid') acts = [B('credit', <>{dI}Credit note or refund</>)];
  // picMerge: two or more of query, credit and record credit become one menu.
  const mk = acts.filter((x) => ['query', 'credit', 'cn'].includes(x[0])).map((x) => x[0]);
  const merged = mk.length >= 2;
  const mergeMenu = (b: HTMLElement) =>
    ui.menu(
      b,
      [
        mk.includes('query') && {
          h: (
            <>
              Query the invoice
              <br />
              <small className="muted">Email the supplier a question and put it on hold</small>
            </>
          ),
          f: () => pia('query'),
        },
        mk.includes('credit') && {
          h: (
            <>
              Request a credit note
              <br />
              <small className="muted">Pick the lines to credit and email the request</small>
            </>
          ),
          f: () => pia('credit'),
        },
        mk.includes('cn') && {
          h: (
            <>
              Record credit note received
              <br />
              <small className="muted">Their credit note has arrived</small>
            </>
          ),
          f: () => pia('cn'),
        },
        !p.query &&
          p.status !== 'Cancelled' && {
            h: (
              <>
                Query the order
                <br />
                <small className="muted">A problem with the goods, such as faulty or missing items</small>
              </>
            ),
            f: () => a.query(no),
          },
      ],
      true,
    );
  const showPay = ['Matched', 'Paid'].includes(i.st) || (i.pays || []).length > 0;
  const invd = all.reduce((s, x) => s + x.amt, 0);
  const another = ['Matched', 'Paid'].includes(i.st) && invd < poTotal(p) - 0.01;
  const actBtn = ([k, l, g]: Act) => (
    <button
      key={k}
      type="button"
      className={`btn ${g ? 'go' : ''}`}
      onClick={() => (k === 'chase' ? chase() : k === 'receive' ? a.receive(no) : pia(k))}
    >
      {l}
    </button>
  );

  /* ---------- lines ---------- */
  const L = i.lines || [];
  const used = new Set<number>();
  const tag = (c: string, t: string) => (
    <span className={`pilx ${c}`}>
      {c === 'ok' && <Icon name="check" />}
      {t}
    </span>
  );
  const net = i.net != null ? i.net : +(i.amt / 1.2).toFixed(2);
  const line = (l: ReactNode, v: string, c = '') => (
    <div className={`pil ${c}`}>
      <span>{l}</span>
      <b className="num">{v}</b>
    </div>
  );
  const chip = held ? (
    <HoldChip />
  ) : (
    <ToneChip l={i.st === 'Matched' ? 'Approved to pay' : i.st === 'Query' ? 'In query' : i.st} tone={PINV[i.st]} />
  );
  const f = i.fileObj;
  const bal = supBal(i);
  const legacy = i.st === 'Paid' && !(i.pays || []).length;
  const cns = i.cns && i.cns.length ? i.cns : i.credit ? [{ no: i.cn || '', amt: i.credit, d: '' }] : [];

  const recordPay = () => {
    const badAmt = fieldError('Amount paid', 'money', pay.amt);
    if (badAmt) return ui.toast(badAmt, true);
    const amt = +pay.amt;
    if (!(amt > 0)) return ui.toast('Enter the amount paid', true);
    if (amt > bal + 0.005) return ui.toast(`That is more than the ${gbp(bal)} left to pay`, true);
    let left = 0;
    mutate(() => {
      (i.pays = i.pays || []).push({
        amt: +amt.toFixed(2),
        d: new Date(pay.d + 'T12:00').toISOString(),
        how: pay.how,
        ref: pay.ref.trim(),
      });
      left = supBal(i);
      if (left <= 0.005) {
        i.st = 'Paid';
        i.paid = new Date(pay.d + 'T12:00').toISOString();
      }
      const ref = pay.ref.trim() ? ', ref ' + pay.ref.trim() : '';
      poInvNote(
        i,
        `${gbp(amt)} paid by ${pay.how.toLowerCase()}${ref}${left <= 0.005 ? '. Paid in full' : `. ${gbp(left)} left to pay`}`,
      );
      poLog(
        p,
        `${gbp(amt)} paid against supplier invoice ${i.no} by ${pay.how.toLowerCase()}${left <= 0.005 ? '. Paid in full' : `, ${gbp(left)} left to pay`}`,
      );
    });
    setPay((x) => ({ ...x, amt: Math.max(0, left).toFixed(2), ref: '' }));
    ui.toast(left <= 0.005 ? `${i.no} paid in full` : `${gbp(amt)} recorded. ${gbp(left)} left to pay`);
  };
  const rmPay = (n: number) => {
    const x = i.pays![n];
    mutate(() => {
      i.pays!.splice(n, 1);
      if (i.st === 'Paid' && supBal(i) > 0.005) {
        i.st = 'Matched';
        delete i.paid;
      }
      poInvNote(i, `Payment of ${gbp(x.amt)} removed`);
      poLog(p, `Payment of ${gbp(x.amt)} against supplier invoice ${i.no} removed`);
    });
    setPay((o) => ({ ...o, amt: Math.max(0, supBal(i)).toFixed(2) }));
    ui.toast('Payment removed');
  };

  const docsUp = (fs: File[]) => {
    if (!fs.length) return;
    mutate(() => {
      i.docs = i.docs || [];
      fs.forEach((x) => {
        const d = fileRead(x);
        if (!i.fileObj) {
          i.fileObj = d;
          i.file = d.name;
        } else i.docs!.push(d);
      });
      poInvNote(i, `Document${fs.length > 1 ? 's' : ''} added: ${fs.map((x) => x.name).join(', ')}`);
    });
    ui.toast(fs.length > 1 ? `${fs.length} documents added` : `${fs[0].name} added`);
  };
  const docRm = (d: InvFile, main: boolean, n: number) =>
    ui.confirm({
      title: 'Remove document',
      head: `Remove ${d.name}?`,
      body: main ? 'The invoice stays logged, just without its document.' : 'It is removed from this invoice.',
      btn: 'Remove',
      stack: true,
      fn: () => {
        mutate(() => {
          if (main) {
            i.fileObj = null;
            i.file = '';
          } else i.docs!.splice(n, 1);
          poInvNote(i, `Document removed: ${d.name}`);
        });
        ui.toast('Document removed');
      },
    });

  return (
    <>
      {head}
      <div className="invgrid sinv">
        <section className="card njc invc">
          <div className="njch">
            <div>
              <h2>
                Invoice <span className="num">{i.no}</span>
              </h2>
              <p>
                {L.length ? `${L.length} line${L.length !== 1 ? 's' : ''}, ` : ''}
                {gbp(i.amt)} including VAT
              </p>
            </div>
            <div className="njbtns">
              {chip}
              {i.st !== 'Paid' && (
                <button type="button" className="btn sm" onClick={() => go('tab=inv&do=editinv')}>
                  <Icon name="edit" />
                  Edit
                </button>
              )}
            </div>
          </div>
          {all.length > 1 && (
            <div className="supinvs row">
              <small>Invoices on this order</small>
              {all.map((x) => (
                <button key={x.no} type="button" className={x === i ? 'on' : ''} onClick={() => setView(x.no)}>
                  <b className="num">{x.no}</b>
                  <span className="num">{gbp(x.amt)}</span>
                  <ToneChip l={x.st === 'Matched' ? 'Approved to pay' : x.st} tone={PINV[x.st] || 'grey'} />
                </button>
              ))}
            </div>
          )}
          {held && (
            <div
              className="njnote amber"
              style={{ margin: '0 0 12px', background: '#FCEBEA', borderColor: '#F0C7C5', color: '#A92F2F' }}
            >
              <Icon name="alert" />
              <span>
                <b>On hold.</b> {no} is in query with {p.sup}: {p.query!.why.toLowerCase()}
                {p.query!.note ? '. ' + p.query!.note : ''}. It can't be approved or paid until the query is resolved.
              </span>
            </div>
          )}
          {isShort ? (
            <div
              className="njnote amber"
              style={{ margin: '0 0 12px', background: '#FCEBEA', borderColor: '#F0C7C5', color: '#A92F2F' }}
            >
              <Icon name="alert" />
              <span>
                <b>Charged for items not received:</b> {slT}, {gbp(sv)} including VAT
                {i.credit ? ', after the credit note' : ''}.
              </span>
            </div>
          ) : (
            partOk && (
              <div className="njnote" style={{ margin: '0 0 12px' }}>
                <Icon name="check" />
                <span>{no} is only partly received, but this invoice only charges for what has arrived.</span>
              </div>
            )
          )}
          <div className="four">
            <Lf cls="lf" l="Invoice date">
              <div className="in ro num">{dmy(i.d)}</div>
            </Lf>
            <Lf cls="lf" l="Date received">
              <div className="in ro num">{i.recd ? dmy(i.recd) : 'Not recorded'}</div>
            </Lf>
            <Lf cls="lf" l="Payment terms">
              <div className="in ro">{i.terms || 'Not set'}</div>
            </Lf>
            <Lf cls="lf" l="Payment due">
              <div className={`in ro num ${i.due && new Date(i.due) < NOW && i.st !== 'Paid' ? 'red' : ''}`}>
                {i.due ? dmy(i.due) : 'Not set'}
              </div>
            </Lf>
          </div>
          <div className="ilc">
            <div className="ilh">
              <b>Invoice lines</b>
              <span className="muted sm">Checked against {no}</span>
            </div>
            <div className="ill">
              {L.length ? (
                <>
                  {L.map((l, n) => {
                    const it = l.po != null ? p.items[l.po] : null;
                    if (it) used.add(l.po!);
                    const dq = it ? l.qty - it.qty : 0;
                    const dc = it ? +(l.cost - it.cost).toFixed(2) : 0;
                    const over = it && l.qty > (it.got || 0);
                    return (
                      <div key={n} className="ilr sil ro">
                        <span className="ild" title={l.d}>
                          {l.d}
                          {it && (
                            <small>
                              PO: {it.qty} × {gbp(it.cost)}, {it.got || 0} received
                            </small>
                          )}
                        </span>
                        <span className="num muted r">
                          {l.qty} × {gbp(l.cost)}
                        </span>
                        <span className="sim">
                          {!it
                            ? tag('new', 'Not on the PO')
                            : dq || dc
                              ? tag(
                                  'bad',
                                  [
                                    dq ? `Qty ${dq > 0 ? '+' : ''}${dq}` : '',
                                    dc ? `Price ${dc > 0 ? '+' : '−'}${gbp(Math.abs(dc))}` : '',
                                  ]
                                    .filter(Boolean)
                                    .join(', '),
                                )
                              : over
                                ? tag('new', `Only ${it.got || 0} received`)
                                : tag('ok', 'Matches the PO')}
                        </span>
                        <b className="num">{gbp(l.qty * l.cost)}</b>
                      </div>
                    );
                  })}
                  {p.items.map((it, n) =>
                    used.has(n) ? null : (
                      <div key={'o' + n} className="ilr sil ro off">
                        <span className="ild">
                          {it.d}
                          <small>
                            PO: {it.qty} × {gbp(it.cost)}, {it.got || 0} received
                          </small>
                        </span>
                        <span className="num muted r">–</span>
                        <span className="sim">
                          {tag('new', i.adj ? 'On another invoice' : 'On the PO, not invoiced')}
                        </span>
                        <b className="num muted">–</b>
                      </div>
                    ),
                  )}
                </>
              ) : (
                <div className="muted sm" style={{ padding: 12 }}>
                  Logged as a total only. Use Edit to add the lines from the invoice.
                </div>
              )}
            </div>
            <div className="ilt">
              <span className="grow" />
              <span>
                Net <b className="num">{gbp(net)}</b>
              </span>
              <span>
                VAT <b className="num">{gbp(i.amt - net)}</b>
              </span>
              <span className="t">
                Total <b className="num">{gbp(i.amt)}</b>
              </span>
            </div>
          </div>
          <div className="sigchk">
            <div>
              <b>Against the purchase order</b>
              <p>{say}</p>
              {i.why && <p className="muted sm">{i.why}</p>}
            </div>
            <div className="pib">
              {line(i.adj ? 'Left on the PO after earlier invoices' : 'PO total, including VAT', gbp(i.poAmt))}
              {line('Invoice total', gbp(i.amt))}
              {i.credit ? line(`Credit note ${i.cn || ''}`, '−' + gbp(i.credit)) : null}
              {line(
                off ? (diff > 0 ? 'Over the PO by' : 'Under the PO by') : 'Difference',
                off ? gbp(Math.abs(diff)) : 'None, it matches',
                off ? (diff > 0 ? 'bad' : 'warn') : 'ok',
              )}
              {line('To pay', gbp(due), 'tot')}
            </div>
          </div>
          {showPay && (
            <div className="ivvowed suppay">
              <div className="ivvoh">
                <b>{bal > 0.005 ? 'What we owe' : bal < -0.005 ? 'Refund due from the supplier' : 'Paid'}</b>
                <span>
                  {bal > 0.005
                    ? 'Record each payment as it goes out. Part payments are fine.'
                    : bal < -0.005
                      ? `We have paid ${gbp(-bal)} more than is now due. Chase the supplier for it.`
                      : 'Nothing left to pay on this invoice.'}
                </span>
              </div>
              <div className="pib">
                {line('Invoice total', gbp(i.amt))}
                {cns.map((c, n) => (
                  <div key={'c' + n}>{line(`Credit note${c.no ? ' ' + c.no : ''}`, '−' + gbp(c.amt))}</div>
                ))}
                {legacy
                  ? line('Paid', `−${gbp(poInvDue(i))}`)
                  : (i.pays || []).map((x, n) => (
                      <div key={'p' + n} className="pil">
                        <span>
                          Paid {dmy(x.d)}, {String(x.how).toLowerCase()}
                          {x.ref ? ', ref ' + x.ref : ''}
                        </span>
                        <b className="num">
                          −{gbp(x.amt)}
                          <button
                            type="button"
                            className="ivvrm"
                            aria-label="Remove this payment"
                            title="Remove this payment"
                            onClick={() => rmPay(n)}
                          >
                            <Icon name="x" />
                          </button>
                        </b>
                      </div>
                    ))}
                {line(
                  bal < -0.005 ? 'Refund due' : bal > 0.005 ? 'Left to pay' : 'Balance',
                  gbp(Math.abs(bal)),
                  bal > 0.005 ? 'tot' : bal < -0.005 ? 'tot warn' : 'tot ok',
                )}
              </div>
              {bal > 0.005 && i.st === 'Matched' && (
                <div className="ivvpay" id="supPay">
                  <Lf cls="lf" l="Amount paid">
                    <span className="rcpre">
                      <i>£</i>
                      <input
                        className="in num"
                        value={pay.amt}
                        {...inputProps('money')}
                        onChange={(e) => setPay((x) => ({ ...x, amt: clean('money', e.target.value) }))}
                      />
                    </span>
                  </Lf>
                  <Lf cls="lf" l="Date paid">
                    <Dpk value={pay.d} onChange={(v) => setPay((x) => ({ ...x, d: v }))} />
                  </Lf>
                  <Lf cls="lf" l="How it was paid">
                    <Dropdown
                      value={pay.how}
                      onChange={(v) => setPay((x) => ({ ...x, how: v }))}
                      options={['Bank transfer', 'Card', 'Direct debit', 'Cheque', 'Cash'].map((v) => ({
                        value: v,
                        label: v,
                      }))}
                    />
                  </Lf>
                  <Lf cls="lf" l="Reference">
                    <input
                      className="in"
                      value={pay.ref}
                      placeholder="Optional"
                      onChange={(e) => setPay((x) => ({ ...x, ref: e.target.value }))}
                    />
                  </Lf>
                  <button type="button" className="btn go" onClick={recordPay}>
                    <Icon name="check" />
                    Record payment
                  </button>
                </div>
              )}
            </div>
          )}
          {(acts.length > 0 || another) && (
            <div className="pofoot pcacts">
              {another && (
                <button
                  type="button"
                  className="btn"
                  title={`${gbp(poTotal(p) - invd)} of this order has not been invoiced yet`}
                  onClick={() => go('tab=inv&do=another')}
                >
                  <Icon name="plus" />
                  Log another invoice
                </button>
              )}
              <span className="grow" />
              {acts.map((x) =>
                merged && ['query', 'credit', 'cn'].includes(x[0]) ? (
                  x[0] === mk[0] ? (
                    <button key="piam" type="button" className="btn" onClick={(e) => mergeMenu(e.currentTarget)}>
                      <Icon name="mail" />
                      Query or credit
                      <span className="piamc">
                        <Icon name="chev" />
                      </span>
                    </button>
                  ) : null
                ) : (
                  actBtn(x)
                ),
              )}
            </div>
          )}
        </section>
        <div className="pilr">
          <section className="card njc">
            <div className="njch">
              <div>
                <h2>Documents</h2>
                <p>Click a name to rename it, the eye to open it.</p>
              </div>
              <label className="btn sm">
                <Icon name="plus" />
                Upload
                <input
                  type="file"
                  hidden
                  multiple
                  onChange={(e) => {
                    const fs = [...(e.target.files || [])];
                    e.target.value = '';
                    docsUp(fs);
                  }}
                />
              </label>
            </div>
            <div className="docs">
              {f ? (
                <DocRow
                  d={f}
                  main
                  sub="Supplier's invoice"
                  eye
                  open={() =>
                    ui.open({ k: 'file', name: f.name, sub: `Supplier invoice ${i.no}`, url: f.url, kind: f.kind })
                  }
                  rename={(v) =>
                    mutate(() => {
                      f.name = v;
                      i.file = v;
                    })
                  }
                  remove={() => docRm(f, true, 0)}
                />
              ) : (
                <div className="docr2 one">
                  <span className="dicon xs">
                    <Icon name="inv" />
                  </span>
                  <div className="grow">
                    <b>Invoice {i.no}.pdf</b>
                    <small>Sample sheet. Upload the supplier's file to replace it</small>
                  </div>
                  <div className="dact">
                    <button
                      type="button"
                      className="circ sm"
                      aria-label="Open the invoice"
                      onClick={() => setSample(true)}
                    >
                      <Icon name="eye" />
                    </button>
                    <button
                      type="button"
                      className="circ sm dlb"
                      title="Download"
                      aria-label="Download"
                      onClick={() => {
                        setSample(true);
                        setTimeout(() => {
                          const el = document.querySelector<HTMLElement>('.supsample .wodoc');
                          if (el) printElement(el, `Invoice ${i.no}`);
                        }, 60);
                      }}
                    >
                      <Icon name="down" />
                    </button>
                  </div>
                </div>
              )}
              {(i.docs || []).map((d, n) => (
                <DocRow
                  key={n}
                  d={d}
                  sub="Added for reference"
                  eye
                  open={() =>
                    ui.open({ k: 'file', name: d.name, sub: `Supplier invoice ${i.no}`, url: d.url, kind: d.kind })
                  }
                  rename={(v) =>
                    mutate(() => {
                      d.name = v;
                    })
                  }
                  remove={() => docRm(d, false, n)}
                />
              ))}
              <PoDocRow p={p} doc={() => a.doc(no)} />
            </div>
          </section>
          {(i.log || []).length > 0 && (
            <section className="card njc">
              <div className="njch">
                <div>
                  <h2>Invoice history</h2>
                </div>
              </div>
              <ul className="pvact">
                {i.log
                  .slice()
                  .reverse()
                  .map((l, n) => (
                    <li key={n}>
                      <i />
                      <div>
                        <b>{l.t}</b>
                        <small>{dmy(l.d)}</small>
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      {short && (
        <ShortModal
          no={no}
          onClose={() => setShort(false)}
          onApprove={() => {
            const L2 = poShortList(p, i);
            const txt = L2.map((x) => x.n + ' × ' + x.d).join(', ');
            mutate(() => {
              i.st = 'Matched';
              i.why = `Approved by ${ME} with ${txt} not received.`;
              poInvNote(i, `Approved to pay with items outstanding: ${txt}`);
              poLog(
                p,
                `Supplier invoice ${i.no} approved to pay by ${ME} with items outstanding on ${no}: ${txt} (${gbp(sv)})`,
              );
            });
            ui.toast(`${i.no} approved to pay with items outstanding`, true);
          }}
        />
      )}
      {sample && <SampleInv p={p} i={i} onClose={() => setSample(false)} />}
    </>
  );
}

/** supSampleInv: a sheet standing in for the supplier's document. */
function SampleInv({ p, i, onClose }: { p: Po; i: SupInv; onClose: () => void }) {
  const L = scnL(p, i);
  const vr = (i.vatRate != null ? i.vatRate : 20) / 100;
  const net = i.net != null ? i.net : +(i.amt / (1 + vr)).toFixed(2);
  return (
    <Modal
      open
      title={`Invoice ${i.no}.pdf`}
      onClose={onClose}
      className="wom supsample"
      bodyClass="worev one"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="wodoc">
        <div className="wdh">
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.4 }}>{p.sup}</div>
          <div>
            <b>Invoice {i.no}</b>
            <span>{dmy(i.d)}</span>
          </div>
        </div>
        <div className="wdg">
          <div>
            <small>Invoice to</small>
            <b>ION Facilities Management Group Ltd</b>
            <span>Unit 16 North Mersey Business Centre, Kirkby L33 7UY</span>
          </div>
          <div>
            <small>Your order</small>
            <b>{p.no}</b>
            <span>Account {SUPPLIERS[p.sup]?.acc || ''}</span>
          </div>
        </div>
        <table className="ct">
          <thead>
            <tr>
              <th>Description</th>
              <th className="r">Qty</th>
              <th className="r">Unit</th>
              <th className="r">Amount</th>
            </tr>
          </thead>
          <tbody>
            {L.map((l, n) => (
              <tr key={n}>
                <td>{l.d}</td>
                <td className="r">{l.qty}</td>
                <td className="r">{gbp(l.cost)}</td>
                <td className="r">{gbp(l.qty * l.cost)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>Net</td>
              <td className="r">{gbp(net)}</td>
            </tr>
            <tr>
              <td colSpan={3}>VAT</td>
              <td className="r">{gbp(i.amt - net)}</td>
            </tr>
            <tr className="tot">
              <td colSpan={3}>Total</td>
              <td className="r">{gbp(i.amt)}</td>
            </tr>
          </tfoot>
        </table>
        <div className="wds">
          <small>About this file</small>
          <p>
            This is a sample sheet built from the logged invoice, standing in for the supplier's own document. Upload
            their file and it opens here instead.
          </p>
        </div>
      </div>
    </Modal>
  );
}

/* =================== credit against the invoice (scnRender) =================== */
const scnL = (p: Po, i: SupInv) =>
  i.lines && i.lines.length
    ? i.lines
    : p.items
        .map((it, n) => ({ d: it.d, qty: it.got != null ? it.got : it.qty, cost: it.cost, po: n }))
        .filter((l) => l.qty > 0);
type Scn = {
  mode: 'request' | 'record';
  sel: boolean[];
  amt: string[];
  extra: { d: string; qty: string; amt: string }[];
  reason: string;
  cnNo: string;
  po: boolean;
  docs: number[];
  file: InvFile | null;
};
function scnStart(p: Po, i: SupInv, mode: 'request' | 'record'): Scn {
  const L = scnL(p, i);
  const sel = L.map(() => false);
  const amt = L.map((l) => (l.qty * l.cost).toFixed(2));
  L.forEach((l, n) => {
    const it = l.po != null ? p.items[l.po] : null;
    if (it && l.qty > (it.got || 0)) {
      sel[n] = true;
      amt[n] = ((l.qty - (it.got || 0)) * l.cost).toFixed(2);
    } else if (it && l.cost > it.cost + 0.005) {
      sel[n] = true;
      amt[n] = ((l.cost - it.cost) * l.qty).toFixed(2);
    }
  });
  let extra: Scn['extra'] = [];
  const vr = (i.vatRate != null ? i.vatRate : 20) / 100;
  const diff = +(poInvDue(i) - i.poAmt).toFixed(2);
  if (!sel.some(Boolean) && diff > 0.01)
    extra.push({ d: 'Invoice is over our purchase order', qty: '1', amt: (diff / (1 + vr)).toFixed(2) });
  if (mode === 'record' && i.cnAsk) {
    sel.fill(false);
    extra = [];
    (i.cnAsk.lines || []).forEach((q) => {
      const n = q.extra ? -1 : L.findIndex((l, m) => l.d === q.d && !sel[m]);
      if (n >= 0) {
        sel[n] = true;
        amt[n] = q.amt.toFixed(2);
      } else extra.push({ d: q.d, qty: '1', amt: q.amt.toFixed(2) });
    });
  }
  return { mode, sel, amt, extra, reason: '', cnNo: '', po: true, docs: [], file: null };
}

function Scn({ p, i, start, head, go }: { p: Po; i: SupInv; start: 'request' | 'record'; head: ReactNode; go: Go }) {
  const ui = usePoUi();
  const a = usePoActions();
  const [C, setC] = useState<Scn>(() => scnStart(p, i, start));
  const set = (x: Partial<Scn>) => setC((o) => ({ ...o, ...x }));
  const REC = C.mode === 'record';
  const L = scnL(p, i);
  const no = p.no;
  const f = i.fileObj;
  const cnRef = useRef<HTMLInputElement>(null);
  const reasonRef = useRef<HTMLInputElement>(null);
  const addFocus = useRef(false);
  useEffect(() => {
    if (!addFocus.current) return;
    addFocus.current = false;
    const els = document.querySelectorAll<HTMLInputElement>('.ivxl input[aria-label="Description"]');
    els[els.length - 1]?.focus();
  }, [C.extra.length]);

  const vr = (i.vatRate != null ? i.vatRate : 20) / 100;
  const cNet = +(
    L.reduce((s, _l, n) => s + (C.sel[n] ? Math.max(0, +C.amt[n] || 0) : 0), 0) +
    C.extra.reduce((s, x) => s + Math.max(0, (+x.qty || 0) * (+x.amt || 0)), 0)
  ).toFixed(2);
  const cVat = +(cNet * vr).toFixed(2);
  const cTot = +(cNet + cVat).toFixed(2);
  const due = poInvDue(i);
  const after = +(due - cTot).toFixed(2);
  const dd = +(after - i.poAmt).toFixed(2);
  const lines = L.map((l, n) =>
    C.sel[n] && (+C.amt[n] || 0) > 0
      ? { d: l.d, amt: +(+C.amt[n]).toFixed(2), full: Math.abs(+C.amt[n] - l.qty * l.cost) < 0.005 }
      : null,
  )
    .filter((x): x is { d: string; amt: number; full: boolean } => !!x)
    .concat(
      C.extra
        .filter((x) => (+x.qty || 0) * (+x.amt || 0) > 0)
        .map((x) => ({
          d: String(x.d).trim() || 'One-off item',
          amt: +(+x.qty * +x.amt).toFixed(2),
          full: true,
          extra: true,
        })),
    );
  const ln = (l: string, v: string, cl = '') => (
    <div className={`pil ${cl}`}>
      <span>{l}</span>
      <b className="num">{v}</b>
    </div>
  );

  const act = (k: 'record' | 'send') => {
    const bad = firstError([
      ...L.flatMap((l, n): [string, FieldKind, string][] => (C.sel[n] ? [[`The credit for ${l.d}`, 'money', C.amt[n]]] : [])),
      ...C.extra.flatMap((x): [string, FieldKind, string][] => [
        ['Quantity', 'decimal', x.qty],
        ['Amount each', 'money', x.amt],
      ]),
    ]);
    if (bad) return ui.toast(bad, true);
    if (!(cTot > 0)) return ui.toast('Tick a line or add a one-off item to credit', true);
    const over = L.find((l, n) => C.sel[n] && (+C.amt[n] || 0) > l.qty * l.cost + 0.005);
    if (over) return ui.toast(`The credit for ${over.d} is more than they invoiced`, true);
    if (cTot > due + 0.005) return ui.toast('The credit is more than is left to pay on the invoice', true);
    const list = lines.map((l) => `• ${l.d}: ${gbp(l.amt)}${l.full ? '' : ' (part)'}`).join('\n');
    const sum = lines.map((l) => l.d + ' ' + gbp(l.amt)).join(', ');
    if (k === 'record') {
      const cn = C.cnNo.trim();
      if (!cn) {
        ui.toast('Add their credit note number', true);
        cnRef.current?.focus();
        return;
      }
      let d2 = 0;
      mutate(() => {
        i.credit = +((i.credit || 0) + cTot).toFixed(2);
        i.cn = cn;
        (i.cns = i.cns || []).push({ no: cn, amt: cTot, lines, why: C.reason.trim(), d: nowIso() });
        d2 = +(poInvDue(i) - i.poAmt).toFixed(2);
        const wasAp = i.st === 'Matched';
        i.st = Math.abs(d2) < 0.01 || i.st === 'Credit requested' || wasAp ? 'To check' : i.st;
        delete i.cnAsk;
        if (wasAp) poInvNote(i, 'Approval removed because the amount changed. Approve the new amount');
        i.why =
          Math.abs(d2) < 0.01
            ? 'Credit note received. It now matches the PO.'
            : `Credit note received, still ${gbp(Math.abs(d2))} ${d2 > 0 ? 'over' : 'under'} the PO.`;
        if (C.file) (i.docs = i.docs || []).push(C.file);
        poInvNote(
          i,
          `Credit note ${cn} for ${gbp(cTot)} recorded: ${sum}${C.file ? '. Document ' + C.file.name + ' added' : ''}`,
        );
        poLog(p, `Credit note ${cn} for ${gbp(cTot)} recorded against ${i.no}: ${sum}`);
      });
      go('tab=inv');
      ui.toast(Math.abs(d2) < 0.01 ? 'Credit recorded. The invoice now matches, approve it to pay' : 'Credit recorded');
      return;
    }
    const reason = C.reason.trim();
    if (!reason) {
      ui.toast('Add the reason. It goes in the email', true);
      reasonRef.current?.focus();
      return;
    }
    const sp = SUPPLIERS[p.sup];
    const w = sp?.accounts;
    const nm = w && w.name && !/accounts|credit|counter/i.test(w.name) ? ' ' + w.name.split(' ')[0] : '';
    const atts = [f ? f.name : i.file || `Invoice ${i.no}.pdf`].concat(
      C.po ? [`${no}.pdf`] : [],
      C.docs.map((n) => (i.docs || [])[n]?.name).filter((x): x is string => !!x),
    );
    ui.mail({
      title: 'Request credit note',
      to: w?.email || sp?.email || '',
      subject: `Credit note request: your invoice ${i.no}, our PO ${no}`,
      atts,
      body: `Hi${nm},\n\nPlease raise a credit note for ${gbp(cTot)} including VAT against your invoice ${i.no} for ${gbp(i.amt)}, our purchase order ${no}.\n\nWhat we need credited:\n${list}\n\nReason: ${reason}\n\nThat would leave ${gbp(Math.max(0, after))} to pay on the invoice. We have put it on hold until the credit note arrives.\n\nYour invoice${C.po ? ' and our purchase order are' : ' is'} attached.\n\nThanks,`,
      sup: p.sup,
      fn: 'Accounts',
      log: (to) => `Credit note for ${gbp(cTot)} requested from ${p.sup}, ${to}`,
      on: () => {
        i.st = 'Credit requested';
        i.why = `Credit note for ${gbp(cTot)} requested: ${sum}.`;
        i.cnAsk = { tot: cTot, lines, why: reason, d: nowIso() };
        poInvNote(i, `Credit note for ${gbp(cTot)} requested: ${sum}`);
        poLog(p, `Supplier invoice ${i.no} on ${no}: credit note for ${gbp(cTot)} requested. ${reason}`);
        go('tab=inv');
      },
    });
  };

  const ack = (on: boolean, flip: () => void, label: string, disabled = false) => (
    <label className="ack">
      <input type="checkbox" checked={on} disabled={disabled} aria-label={label} onChange={flip} />
      <span className="bx">
        <Icon name="check" />
      </span>
    </label>
  );
  return (
    <>
      {head}
      <div className={`invgrid sinv ${REC ? 'scnrec' : ''}`}>
        <section className="card njc invc">
          <div className="njch">
            <div>
              <h2>Credit against invoice {i.no}</h2>
              <p>
                From {p.sup}, {gbp(i.amt)} including VAT. Tick what{' '}
                {REC ? 'their credit note covers' : 'should be credited'} and lower an amount for a part credit.
              </p>
            </div>
            <div className="njbtns">
              <div className="seg scnseg" role="group" aria-label="What you are doing">
                <button type="button" className={REC ? '' : 'on'} onClick={() => set({ mode: 'request' })}>
                  Request a credit
                </button>
                <button type="button" className={REC ? 'on' : ''} onClick={() => set({ mode: 'record' })}>
                  Record credit note received
                </button>
              </div>
            </div>
          </div>
          <div className="ilc">
            <div className="ilh">
              <b>Lines on their invoice</b>
              <span className="grow" />
              {L.length > 0 && (
                <>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => set({ sel: L.map(() => true), amt: L.map((l) => (l.qty * l.cost).toFixed(2)) })}
                  >
                    Credit everything
                  </button>
                  <button type="button" className="btn sm" onClick={() => set({ sel: L.map(() => false) })}>
                    Clear
                  </button>
                </>
              )}
            </div>
            <div className="ill">
              {L.length ? (
                L.map((l, n) => {
                  const it = l.po != null ? p.items[l.po] : null;
                  return (
                    <div key={n} className={`ilr sil ivcl ${C.sel[n] ? '' : 'off'}`}>
                      {ack(C.sel[n], () => set({ sel: C.sel.map((x, m) => (m === n ? !x : x)) }), `Credit ${l.d}`)}
                      <span className="ild" title={l.d}>
                        {l.d}
                        <small>
                          Invoiced {l.qty} × {gbp(l.cost)} = {gbp(l.qty * l.cost)}
                          {it ? `. PO: ${it.qty} × ${gbp(it.cost)}, ${it.got || 0} received` : '. Not on the PO'}
                        </small>
                      </span>
                      <span className="muted sm">Credit</span>
                      <span className="rcpre c">
                        <i>£</i>
                        <input
                          className="in num"
                          value={C.amt[n]}
                          {...inputProps('money')}
                          disabled={!C.sel[n]}
                          aria-label={`Amount to credit for ${l.d}`}
                          onChange={(e) =>
                            set({ amt: C.amt.map((x, m) => (m === n ? clean('money', e.target.value) : x)) })
                          }
                        />
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="muted sm" style={{ padding: 12 }}>
                  The invoice was logged as a total only. Use a one-off item below.
                </div>
              )}
            </div>
          </div>
          <div className="ilc" style={{ marginTop: 12 }}>
            <div className="ilh">
              <b>One-off items</b>
              <span className="muted sm">Anything that is not a line on the invoice. Amounts before VAT.</span>
              <span className="grow" />
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  addFocus.current = true;
                  set({ extra: [...C.extra, { d: '', qty: '1', amt: '' }] });
                }}
              >
                <Icon name="plus" />
                Add one-off item
              </button>
            </div>
            {C.extra.length > 0 && (
              <div className="ill">
                {C.extra.map((x, n) => {
                  const ch = (k: 'd' | 'qty' | 'amt', v: string) =>
                    set({ extra: C.extra.map((y, m) => (m === n ? { ...y, [k]: v } : y)) });
                  return (
                    <div key={n} className="ilr sil ivxl">
                      <input
                        className="in"
                        value={x.d}
                        placeholder="Description, such as carriage charged twice"
                        aria-label="Description"
                        onChange={(e) => ch('d', e.target.value)}
                      />
                      <input
                        className="in num q"
                        value={x.qty}
                        {...inputProps('decimal')}
                        aria-label="Quantity"
                        onChange={(e) => ch('qty', clean('decimal', e.target.value))}
                      />
                      <span className="muted">×</span>
                      <span className="rcpre c">
                        <i>£</i>
                        <input
                          className="in num"
                          value={x.amt}
                          {...inputProps('money')}
                          placeholder="0.00"
                          aria-label="Amount each"
                          onChange={(e) => ch('amt', clean('money', e.target.value))}
                        />
                      </span>
                      <button
                        type="button"
                        className="circ sm"
                        aria-label="Remove this item"
                        onClick={() => set({ extra: C.extra.filter((_, m) => m !== n) })}
                      >
                        <Icon name="x" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="silsum">
            <div className="pib">
              {ln('Credit, before VAT', gbp(cNet))}
              {ln('VAT', gbp(cVat))}
              {ln('Credit total', '−' + gbp(cTot), 'tot')}
              {ln('To pay on the invoice now', gbp(due))}
              {ln('To pay after this credit', gbp(Math.max(0, after)))}
              {ln(
                'Against the PO total of ' + gbp(i.poAmt),
                Math.abs(dd) < 0.01 ? 'It will match' : gbp(Math.abs(dd)) + (dd > 0 ? ' still over' : ' under'),
                Math.abs(dd) < 0.01 ? 'ok' : dd > 0 ? 'bad' : 'warn',
              )}
            </div>
          </div>
          <div className={`ivvf2 ${REC ? '' : 'one'}`}>
            {REC && (
              <Lf cls="lf" l="Their credit note no.">
                <input
                  ref={cnRef}
                  className="in num"
                  value={C.cnNo}
                  placeholder="As printed"
                  onChange={(e) => set({ cnNo: e.target.value })}
                />
              </Lf>
            )}
            <Lf cls="lf" l={REC ? 'Note, optional' : 'Reason, goes in the email'}>
              <input
                ref={reasonRef}
                className="in"
                value={C.reason}
                placeholder="Such as: 2 detectors not delivered, or price differs from the order"
                onChange={(e) => set({ reason: e.target.value })}
              />
            </Lf>
          </div>
          <div className="pofoot">
            <span className="grow" />
            <button type="button" className="btn" onClick={() => go('tab=inv')}>
              Cancel
            </button>
            {REC ? (
              <button type="button" className="btn go" onClick={() => act('record')}>
                <Icon name="check" />
                Save credit note
              </button>
            ) : (
              <button type="button" className="btn go" onClick={() => act('send')}>
                <Icon name="mail" />
                Email credit request
              </button>
            )}
          </div>
        </section>
        <div className="pilr">
          <section className="card njc">
            <div className="njch">
              <div>
                <h2>{REC ? 'Documents' : 'Attach documents'}</h2>
                <p>
                  {REC ? 'Upload their credit note. It is saved with the invoice.' : 'Sent with the credit request.'}
                </p>
              </div>
            </div>
            <div className="docs">
              <div className="docr2 one ison">
                {ack(true, () => {}, 'Their invoice', true)}
                <span className="dicon xs">
                  <Icon name="inv" />
                </span>
                <div className="grow">
                  <b>{f ? f.name : i.file || 'Invoice ' + i.no}</b>
                  <small>Their invoice, always attached</small>
                </div>
              </div>
              <div className={`docr2 one ${C.po ? 'ison' : ''}`}>
                {ack(C.po, () => set({ po: !C.po }), `${no}.pdf`)}
                <span className="dicon xs">
                  <Icon name="doc" />
                </span>
                <div className="grow">
                  <b>{no}.pdf</b>
                  <small>Our purchase order</small>
                </div>
                <div className="dact">
                  <button type="button" className="circ sm" aria-label={`Preview ${no}`} onClick={() => a.doc(no)}>
                    <Icon name="eye" />
                  </button>
                  <button
                    type="button"
                    className="circ sm dlb"
                    title="Download"
                    aria-label="Download"
                    onClick={() => poDownload(p)}
                  >
                    <Icon name="down" />
                  </button>
                </div>
              </div>
              {REC && (
                <div className={`docr2 one scnup ${C.file ? 'ison' : ''}`}>
                  <span className="dicon xs">
                    <Icon name="doc" />
                  </span>
                  <div className="grow">
                    <b>{C.file ? C.file.name : 'Their credit note'}</b>
                    <small>
                      {C.file ? 'Saved to the invoice documents when you record it' : 'Upload it here once it arrives'}
                    </small>
                  </div>
                  <div className="dact">
                    {C.file ? (
                      <button
                        type="button"
                        className="circ sm sidx"
                        aria-label="Remove the credit note file"
                        onClick={() => set({ file: null })}
                      >
                        <Icon name="x" />
                      </button>
                    ) : (
                      <label className="btn sm">
                        <Icon name="plus" />
                        Upload
                        <input
                          type="file"
                          hidden
                          accept="application/pdf,image/*"
                          onChange={(e) => {
                            const x = e.target.files?.[0];
                            e.target.value = '';
                            if (!x) return;
                            const d = fileRead(x);
                            if (!/credit/i.test(d.name)) d.name = 'Credit note, ' + d.name;
                            set({ file: d });
                            ui.toast(`${x.name} attached`);
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}
              {(i.docs || []).map((d, n) => {
                const on = C.docs.includes(n);
                return (
                  <div key={n} className={`docr2 one ${on ? 'ison' : ''}`}>
                    {ack(on, () => set({ docs: on ? C.docs.filter((x) => x !== n) : [...C.docs, n] }), d.name)}
                    <span className="dicon xs">
                      <Icon name="doc" />
                    </span>
                    <div className="grow">
                      <b>{d.name}</b>
                      <small>Added to the invoice</small>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          {(i.log || []).length > 0 && (
            <section className="card njc">
              <div className="njch">
                <div>
                  <h2>Invoice history</h2>
                </div>
              </div>
              <ul className="pvact">
                {i.log
                  .slice()
                  .reverse()
                  .map((l, n) => (
                    <li key={n}>
                      <i />
                      <div>
                        <b>{l.t}</b>
                        <small>{dmy(l.d)}</small>
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
