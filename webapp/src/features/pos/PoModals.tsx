import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useCurrentUser } from '../../api/auth';
import { Dropdown } from '../../components/ui/Dropdown';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { clean, firstError, inputProps, type FieldKind } from '../../lib/fieldRules';
import { printElement } from '../../lib/print';
import { emailListError, tidyEmails } from '../mail/mailTypes';
import { RoleChips } from '../mail/RoleChips';
import { Signature } from '../mail/Signature';
import { usePoActions, poPath } from './poActions';
import { Och, PoChipX, TypeTag } from './PoBits';
import {
  ITEMS,
  ME,
  NOW,
  PICK_JOBS,
  STAFF,
  SUPPLIERS,
  SUP_NAMES,
  TYPE_L,
  VANS,
  YARD,
  createPo,
  dmy,
  engByKey,
  gbp,
  mutate,
  nowIso,
  poAll,
  poInv,
  poInvNote,
  poLog,
  poNet,
  poRow,
  poShortList,
  poShortVal,
  supContacts,
  supStale,
  ymd,
  type PickJob,
  type Po,
} from './poData';
import { PoDocument as PoDocInline } from './PoDocument';
import { Ddx, Dpk } from './PoForm';
import { usePoUi } from './poUiContext';

const av = (k: string) => {
  const e = engByKey(k);
  return (
    <span className="av sm" style={{ background: e?.c, width: 20, height: 20, fontSize: 9 }}>
      {k}
    </span>
  );
};

/** Search box with the clear button. */
function Find({
  value,
  onChange,
  ph,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  ph: string;
  label: string;
}) {
  return (
    <label className={value ? 'fsearch hasq' : 'fsearch'} style={{ width: '100%' }}>
      <Icon name="search" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={ph} aria-label={label} autoFocus />
      <button type="button" className="fsx" aria-label="Clear search" onClick={() => onChange('')}>
        <Icon name="x" />
      </button>
    </label>
  );
}

/** poPreview: the purchase order on its own. */
export function DocModal({ no, onClose }: { no: string; onClose: () => void }) {
  const p = poRow(no)!;
  const box = useRef<HTMLDivElement>(null);
  return (
    <Modal
      open
      title={`${no}.pdf`}
      onClose={onClose}
      className="wom poonly"
      bodyClass="worev one"
      actions={
        <button
          type="button"
          className="circ sm dlh"
          title="Download"
          aria-label="Download"
          onClick={() => {
            const el = box.current?.querySelector<HTMLElement>('.wodoc');
            if (el) printElement(el, no);
          }}
        >
          <Icon name="down" />
        </button>
      }
    >
      <div ref={box} style={{ display: 'contents' }}>
        <PoDocInline p={p} />
      </div>
    </Modal>
  );
}
/** poEmail: email a job's PO to the supplier, with the PDF. */
export function EmailModal({ no, onClose }: { no: string; onClose: () => void }) {
  const ui = usePoUi();
  const p = poRow(no)!;
  const sp = SUPPLIERS[p.sup];
  const sender = useCurrentUser().data?.email ?? null;
  const where =
    p.type === 'Delivery'
      ? `Please deliver to: ${p.addr}`
      : p.type === 'Collection'
        ? `We will collect from: ${p.addr}`
        : `${p.other || ''}${p.addr ? `: ${p.addr}` : ''}`;
  const [to, setTo] = useState(sp?.email || '');
  const [cc, setCc] = useState('');
  const [sub, setSub] = useState(p.no);
  const [body, setBody] = useState(
    `Hi,\n\nPlease find attached purchase order ${p.no} for job ${p.j.no} at ${p.j.siteName}.\n\n${where}\n\nPlease confirm receipt and when the order will be ready, and quote ${p.no} on your invoice.\n\nThanks,\n\nION Group`,
  );
  const [pv, setPv] = useState(false);
  const send = () => {
    if (!to.trim()) return ui.toast('Check the To address');
    const bad = emailListError('To', to) || emailListError('Cc', cc);
    if (bad) return ui.toast(bad, true);
    const toL = tidyEmails(to).join(', ');
    const ccL = tidyEmails(cc).join(', ');
    mutate(() => {
      if (p.status === 'Raised' || p.status === 'Draft') p.status = 'Sent';
      poLog(p, `${p.no} emailed to ${toL}${ccL ? `, cc ${ccL}` : ''}`);
    });
    onClose();
    ui.toast('Email logged on the order. Email sending is not connected yet, so send it from your mailbox');
  };
  return (
    <Modal
      open
      title={`Email ${p.no} to ${p.sup}`}
      onClose={onClose}
      className="eta"
      bodyClass="etab"
      footer={
        <>
          <span className="hint grow">
            Sends from {sender || 'your connected mailbox'} with the PDF attached, and saves a copy to the job.
          </span>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={send}>
            <Icon name="mail" />
            Send
          </button>
        </>
      }
    >
      <label className="ef">
        <span>To</span>
        <input
          className="in"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="Separate emails with a comma"
        />
      </label>
      <RoleChips contacts={supContacts(p.sup)} fn="Orders" value={to} onChange={setTo} clientWord={false} />
      <label className="ef">
        <span>Cc</span>
        <input
          className="in"
          value={cc}
          onChange={(e) => setCc(e.target.value)}
          placeholder="Optional, separate with a comma"
        />
      </label>
      <label className="ef">
        <span>Subject</span>
        <input className="in" value={sub} onChange={(e) => setSub(e.target.value)} />
      </label>
      <div className="patt">
        <span className="dicon xs">
          <Icon name="doc" />
        </span>
        <b>{p.no}.pdf</b>
        <small>{gbp(poNet(p) * 1.2)} inc. VAT</small>
        <button type="button" className="btn sm" onClick={() => setPv((v) => !v)}>
          <Icon name="eye" />
          {pv ? 'Hide preview' : 'Preview PDF'}
        </button>
      </div>
      <div className="pmdoc" hidden={!pv}>
        <PoDocInline p={p} />
      </div>
      <textarea className="in etabody" rows={10} value={body} onChange={(e) => setBody(e.target.value)} />
      <Signature from={sender} />
    </Modal>
  );
}

const POQ = [
  'Late delivery',
  'Short delivery',
  'Wrong items',
  'Damaged items',
  'Faulty after delivery',
  'Price',
  'Availability',
  'Other',
];

/** poQuery: raise a problem with the order, then email the supplier. */
export function QueryModal({ no, onClose }: { no: string; onClose: () => void }) {
  const ui = usePoUi();
  const p = poRow(no)!;
  const [why, setWhy] = useState(POQ[0]);
  const [note, setNote] = useState('');
  const i = poInv(p);
  const go = () => {
    const n = note.trim();
    const sp = SUPPLIERS[p.sup];
    const ask: Record<string, string> = {
      'Late delivery': `This order was due and has not arrived. Can you confirm when it will be ${p.type === 'Collection' ? 'ready to collect' : 'delivered'}?`,
      'Short delivery': 'Not everything on the order has arrived. Can you confirm when the rest will follow?',
      'Wrong items':
        'Some of what arrived is not what we ordered. Can you arrange a collection and send the right items?',
      'Damaged items': 'Some items arrived damaged. Can you arrange replacements and a collection?',
      'Faulty after delivery':
        'An item from this order has failed since it was delivered. Can you arrange a replacement or a credit under warranty, and a collection of the faulty item?',
      Price: 'The price we have been given does not match what we expected. Can you confirm the price for each line?',
      Availability: 'Can you confirm everything on this order is in stock, and the lead time if not?',
      Other: 'Can you come back to us on the below?',
    };
    onClose();
    ui.mail({
      title: 'Query purchase order',
      to: sp?.orders?.email || sp?.email || '',
      subject: `Query on our purchase order ${p.no}: ${why.toLowerCase()}`,
      body: `Hi,\n\nWe have a query on our purchase order ${p.no}, raised ${dmy(p.d)}.\n\n${ask[why]}${n ? '\n\n' + n : ''}\n\nThe order:\n${p.items.map((it) => `• ${it.qty} × ${it.d}${(it.got || 0) && (it.got || 0) < it.qty ? ` (${it.got} received)` : ''}`).join('\n')}\n\nThanks,`,
      atts: [p.no + '.pdf'],
      sup: p.sup,
      fn: 'Orders',
      log: (to) => `${p.no} queried with ${p.sup}, ${to}: ${why.toLowerCase()}`,
      on: () => {
        p.query = { why, note: n, d: nowIso(), by: ME };
        poLog(p, `${p.no} queried with ${p.sup}: ${why.toLowerCase()}${n ? '. ' + n : ''}`);
        const iv = poInv(p);
        if (iv && ['To check', 'Matched'].includes(iv.st)) {
          poInvNote(iv, `Put on hold, ${p.no} is in query (${why.toLowerCase()})`);
          setTimeout(() => ui.toast(`Invoice ${iv.no} is on hold until the query is resolved`, true), 700);
        } else if (iv && iv.st === 'Paid')
          setTimeout(
            () => ui.toast(`Invoice ${iv.no} is already paid, so ask for a replacement or a credit note`, true),
            700,
          );
      },
    });
  };
  return (
    <Modal
      open
      title={`Query ${no} with ${p.sup}`}
      sub="For a problem with the order itself. Invoice problems are handled on the supplier invoice."
      onClose={onClose}
      style={{ maxWidth: 520 }}
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" onClick={go}>
            <Icon name="mail" />
            Write the email
          </button>
        </>
      }
    >
      <div className="rcfg">
        <label className="rcf full">
          <span>What's wrong</span>
          <Ddx value={why} opts={POQ} onChange={setWhy} />
        </label>
        <label className="rcf full">
          <span>Details</span>
          <textarea
            className="in"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What you ordered against what turned up, or what you were told"
          />
        </label>
      </div>
      <p className="muted sm" style={{ margin: '12px 0 0' }}>
        Next you get an email to the supplier's Orders contact. The PO shows as In query until you mark it resolved
        {i
          ? i.st === 'Paid'
            ? '. The invoice is already paid, so this tracks the replacement or credit'
            : ', and its invoice is held from payment'
          : ', and any invoice logged meanwhile is held from payment'}
        .
      </p>
    </Modal>
  );
}

const GENS = [
  'Van stock',
  'Tools and equipment',
  'PPE and workwear',
  'Staff training',
  'Office and overheads',
  'Vehicle costs',
  'Other',
];

/** poGenNew: a PO that is not for a job. */
export function GenModal({ onClose }: { onClose: () => void }) {
  const ui = usePoUi();
  const [sup, setSup] = useState(SUP_NAMES[0] ?? '');
  const [gen, setGen] = useState('Van stock');
  const [type, setType] = useState('Delivery');
  const [van, setVan] = useState('');
  const [staff, setStaff] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState([{ d: '', qty: '1', cost: '' }]);
  const [cat, setCat] = useState(false);
  const [cq, setCq] = useState('');
  const catAll = ITEMS.filter((x) => x.sup === sup);
  const net = items.reduce((a, it) => a + (+it.qty || 0) * (+it.cost || 0), 0);
  const setIt = (n: number, k: 'd' | 'qty' | 'cost', v: string) =>
    setItems((L) =>
      L.map((it, m) => {
        if (m !== n) return it;
        const o = { ...it, [k]: v };
        if (k === 'd') {
          const c = catAll.find((x) => x.d === v);
          if (c && !it.cost) o.cost = (+c.cost).toFixed(2);
        }
        return o;
      }),
    );
  const addCat = (d: string) => {
    const x = catAll.find((q) => q.d === d);
    if (!x) return;
    setItems((L) => {
      const ex = L.find((it) => it.d === x.d);
      if (ex) return L.map((it) => (it === ex ? { ...it, qty: String((+it.qty || 0) + 1) } : it));
      const blank = L.find((it) => !String(it.d).trim());
      if (blank) return L.map((it) => (it === blank ? { d: x.d, cost: (+x.cost).toFixed(2), qty: it.qty || '1' } : it));
      return [...L, { d: x.d, qty: '1', cost: (+x.cost).toFixed(2) }];
    });
  };
  const [busy, setBusy] = useState(false);
  const raise = async () => {
    if (!sup) return ui.toast('Choose the supplier', true);
    const its = items.filter((it) => String(it.d).trim());
    if (!its.length) return ui.toast('Add at least one item', true);
    if (its.some((it) => !(+it.qty > 0))) return ui.toast('Every line needs a quantity', true);
    const bad = firstError(
      its.flatMap((it): [string, FieldKind, string][] => [
        [`The quantity for ${String(it.d).trim()}`, 'integer', it.qty],
        [`The cost for ${String(it.d).trim()}`, 'money', it.cost],
      ]),
    );
    if (bad) return ui.toast(bad, true);
    const sp = SUPPLIERS[sup];
    const draft: Omit<Po, 'no'> = {
      sup,
      type,
      addr: type === 'Collection' ? sp?.branch || '' : YARD,
      items: its.map((it) => ({
        d: String(it.d).trim(),
        code: ITEMS.find((x) => x.sup === sup && x.d === String(it.d).trim())?.code || '',
        qty: +it.qty,
        cost: +it.cost || 0,
        got: 0,
      })),
      status: 'Raised',
      d: nowIso(),
      by: ME,
      gen,
      van: gen === 'Van stock' ? van : '',
      staff: gen === 'Tools and equipment' ? staff : '',
      genNote: note.trim(),
      appr: { by: ME, d: nowIso() },
      j: { gen: true, no: 0 },
      acts: [],
    };
    setBusy(true);
    let p: Po;
    try {
      p = await createPo(draft);
    } catch (e) {
      setBusy(false);
      return ui.toast('Could not raise the order: ' + (e instanceof Error ? e.message : String(e)), true);
    }
    onClose();
    const vn = p.van ? engByKey(p.van) : null;
    const sn = p.staff ? engByKey(p.staff) : null;
    ui.done(
      p.no,
      `${p.no} raised`,
      `${gen}${vn ? ', for ' + vn.name + "'s van" : sn ? ', for ' + sn.name : ''}. ${p.type === 'Collection' ? 'Ready to collect from ' + sup : 'Not sent to ' + sup + ' yet'}.`,
    );
  };
  const q = cq.trim().toLowerCase();
  const catL = catAll.filter((x) => !q || (x.d + ' ' + (x.code || '')).toLowerCase().includes(q));
  return (
    <Modal
      open
      title="Raise PO, not for a job"
      sub="Van stock, tools, PPE or office costs. It stays off every job's costs."
      onClose={onClose}
      className="pogm"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" disabled={busy} onClick={() => void raise()}>
            <Icon name="check" />
            Raise PO
          </button>
        </>
      }
    >
      <div className="rcfg pogf">
        <label className="rcf">
          <span>Supplier</span>
          <Dropdown
            value={sup}
            onChange={(v) => {
              setSup(v);
              setCq('');
            }}
            options={SUP_NAMES.map((x) => ({ value: x, label: x, sub: SUPPLIERS[x].branch || '' }))}
          />
        </label>
        <label className="rcf">
          <span>What it's for</span>
          <Dropdown
            value={gen}
            onChange={(v) => {
              setGen(v);
              if (v !== 'Van stock') setVan('');
              if (v !== 'Tools and equipment') setStaff('');
            }}
            options={GENS.map((x) => ({ value: x, label: x }))}
          />
        </label>
        <label className="rcf">
          <span>Delivery method</span>
          <Dropdown
            value={type}
            onChange={setType}
            options={[
              { value: 'Delivery', label: 'Delivery', sub: 'To the yard' },
              { value: 'Collection', label: 'Collection', sub: 'From the branch' },
            ]}
          />
        </label>
        {gen === 'Tools and equipment' && (
          <label className="rcf">
            <span>Add to whose equipment</span>
            <Dropdown
              value={staff}
              onChange={setStaff}
              options={[
                { value: '', label: 'Nobody, kept at the yard' },
                ...STAFF.map((e) => ({ value: e.k, label: e.name, pre: av(e.k) })),
              ]}
            />
          </label>
        )}
        {gen === 'Van stock' && (
          <label className="rcf">
            <span>Goes onto which van</span>
            <Dropdown
              value={van}
              onChange={setVan}
              options={[
                { value: '', label: 'Choose when it arrives' },
                ...VANS.map((k) => ({ value: k, label: engByKey(k)!.name + "'s van", pre: av(k) })),
              ]}
            />
          </label>
        )}
        <label className={gen === 'Van stock' || gen === 'Tools and equipment' ? 'rcf full' : 'rcf'}>
          <span>Note</span>
          <input className="in" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
        </label>
      </div>
      <table className="rct rcct" style={{ marginTop: 14 }}>
        <thead>
          <tr>
            <th>Item</th>
            <th style={{ width: '14%' }}>Qty</th>
            <th style={{ width: '22%' }}>Cost each</th>
            <th style={{ width: 44 }} />
          </tr>
        </thead>
        <tbody>
          {items.map((it, n) => (
            <tr key={n}>
              <td style={{ paddingLeft: 0 }}>
                <input
                  className="in"
                  value={it.d}
                  onChange={(e) => setIt(n, 'd', e.target.value)}
                  placeholder="Description or part number"
                  list="pogCat"
                />
              </td>
              <td>
                <input
                  className="in num"
                  value={it.qty}
                  onChange={(e) => setIt(n, 'qty', clean('integer', e.target.value))}
                  {...inputProps('integer')}
                />
              </td>
              <td>
                <span className="rcpre">
                  <i>£</i>
                  <input
                    className="in num"
                    value={it.cost}
                    onChange={(e) => setIt(n, 'cost', clean('money', e.target.value))}
                    {...inputProps('money')}
                    placeholder="0.00"
                  />
                </span>
              </td>
              <td className="r">
                {items.length > 1 && (
                  <button
                    type="button"
                    className="circ sm"
                    aria-label="Remove line"
                    onClick={() => setItems((L) => L.filter((_, m) => m !== n))}
                  >
                    <Icon name="x" />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <datalist id="pogCat">
        {catAll.slice(0, 80).map((x) => (
          <option key={x.d} value={x.d} />
        ))}
      </datalist>
      <div className="rcnb" style={{ justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn sm"
            onClick={() => setItems((L) => [...L, { d: '', qty: '1', cost: '' }])}
          >
            <Icon name="plus" />
            Add line
          </button>
          <button type="button" className={cat ? 'btn sm on' : 'btn sm'} onClick={() => setCat((c) => !c)}>
            <Icon name="stock" />
            {cat ? 'Hide catalogue' : `Browse ${sup}'s catalogue`}
            <span className="segc num">{catAll.length}</span>
          </button>
        </span>
        <span className="muted sm">
          Net <b className="num">{gbp(net)}</b>
        </span>
      </div>
      {cat && (
        <div className="pgcw">
          <Find
            value={cq}
            onChange={setCq}
            ph={`Search ${sup}'s catalogue by item or code`}
            label="Search the catalogue"
          />
          <div className="pgcl">
            {catL.length ? (
              catL.map((x) => {
                const n = items.filter((it) => it.d === x.d).reduce((a, it) => a + (+it.qty || 0), 0);
                return (
                  <div className="pgc" key={x.d}>
                    <span className="grow">
                      <b>{x.d}</b>
                      <small className="num">{x.code || ''}</small>
                    </span>
                    <span className="num">{gbp(x.cost)}</span>
                    {n > 0 && <span className="pgcn num">{n} on order</span>}
                    <button type="button" className="btn sm" onClick={() => addCat(x.d)}>
                      <Icon name="plus" />
                      Add
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="muted sm" style={{ padding: 12 }}>
                {q ? 'Nothing in the catalogue matches.' : 'No catalogue items for this supplier yet.'}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

/** jobPick: every open job, with enough detail to choose. */
export function JobPickModal({
  title,
  sub,
  onPick,
  onClose,
}: {
  title: string;
  sub: string;
  onPick: (j: PickJob) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const ql = q.trim().toLowerCase();
  const L = PICK_JOBS.filter((j) => !ql || j.q.toLowerCase().includes(ql));
  return (
    <Modal
      open
      title={title}
      sub={sub}
      onClose={onClose}
      className="jpkm jpk2"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <Find
        value={q}
        onChange={setQ}
        ph="Search by job number, name, client, site or order number"
        label="Search jobs"
      />
      <div className="jpkl">
        <div className="jpk2h">
          <span>Job</span>
          <span>Job name</span>
          <span>Client and site</span>
          <span>Status</span>
          <span>Engineer, visit</span>
          <span />
        </div>
        {L.length ? (
          L.map((j) => (
            <button key={j.no} type="button" className="jpkr jpk2r" onClick={() => onPick(j)}>
              <span className="jk1">
                <TypeTag type={j.type} l={TYPE_L[j.type] || j.type} />
                <b className="num">{j.no}</b>
              </span>
              <span className="jk2">
                <b>{j.name}</b>
                <small>{j.sub}</small>
              </span>
              <span className="jk2">
                <b>{j.cl}</b>
                <small>{j.site}</small>
              </span>
              <span>
                <Och t={[j.st.c, j.st.bg, j.st.ink]} l={j.st.l} />
              </span>
              <span className="jk2">
                {j.eng ? (
                  <>
                    <b>{j.eng}</b>
                    <small className="num">{j.vd}</small>
                  </>
                ) : (
                  <small>Not scheduled</small>
                )}
              </span>
              <span className="jk5 num">{j.npos ? j.npos + ' PO' + (j.npos > 1 ? 's' : '') : ''}</span>
            </button>
          ))
        ) : (
          <small className="muted" style={{ padding: 12 }}>
            No jobs match.
          </small>
        )}
        <div className="jpk2n num">
          {L.length} of {PICK_JOBS.length} open jobs
        </div>
      </div>
    </Modal>
  );
}

/** supInvPick: choose the order a supplier invoice is for. */
export function SipModal({ onClose }: { onClose: () => void }) {
  const ui = usePoUi();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const rows = (ql: string) =>
    poAll()
      .filter(
        (p) =>
          !poInv(p) &&
          p.status !== 'Cancelled' &&
          !p.retro &&
          (!ql ||
            `${p.no} ${p.sup} ${p.j.gen ? p.gen : p.j.no + ' ' + p.j.name + ' ' + p.j.cl + ' ' + p.j.site} ${p.items.map((i) => i.d).join(' ')}`
              .toLowerCase()
              .includes(ql)),
      )
      .sort((a, b) => +new Date(b.d) - +new Date(a.d));
  const L = rows(q.trim().toLowerCase());
  const all = rows('').length;
  const go = (no: string) => {
    onClose();
    navigate(poPath(no, 'tab=inv&do=log'));
  };
  return (
    <Modal
      open
      title="Log supplier invoice"
      onClose={onClose}
      className="jpkm jpk2 sip2"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <div className="siptop">
        <p className="ahsub">
          Choose the order the invoice is for. Next you upload the invoice and check it against the order.
        </p>
        <button type="button" className="btn sm" onClick={() => ui.open({ k: 'snp' })}>
          <Icon name="alert" />
          The invoice has no PO
        </button>
      </div>
      <Find value={q} onChange={setQ} ph="Search by PO number, supplier, job, site or item" label="Search orders" />
      <div className="jpkl">
        <div className="sip2h">
          <span>PO</span>
          <span>Supplier</span>
          <span>Charged to</span>
          <span>Items</span>
          <span>Raised</span>
          <span>Net</span>
          <span>Status</span>
          <span />
        </div>
        {L.length ? (
          L.map((p) => {
            const n = p.items.length;
            return (
              <div
                key={p.no}
                className="sip2r"
                tabIndex={0}
                role="button"
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest('button')) go(p.no);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') go(p.no);
                }}
              >
                <b className="num">{p.no}</b>
                <span className="jk2">
                  <b>{p.sup}</b>
                </span>
                <span className="jk2">
                  {p.j.gen ? (
                    <>
                      <b>{p.gen || 'Not for a job'}</b>
                      <small>{p.genNote || 'ION Group'}</small>
                    </>
                  ) : (
                    <>
                      <b>
                        <button
                          type="button"
                          className="lnk num"
                          title={`Open job ${p.j.no}`}
                          onClick={() => {
                            onClose();
                            navigate(`/jobs/${p.j.no}`);
                          }}
                        >
                          {p.j.no}
                        </button>{' '}
                        {p.j.name || p.j.cat || ''}
                      </b>
                      <small>
                        {p.j.cl}, {p.j.site}
                      </small>
                    </>
                  )}
                </span>
                <span className="jk2">
                  <b>
                    {n} item{n === 1 ? '' : 's'}
                  </b>
                  <small>
                    {p.items[0] ? p.items[0].qty + ' × ' + p.items[0].d : ''}
                    {n > 1 ? `, +${n - 1} more` : ''}
                  </small>
                </span>
                <span className="num">{dmy(p.d)}</span>
                <span className="num">
                  <b>{gbp(poNet(p))}</b>
                </span>
                <span>
                  <PoChipX p={p} />
                </span>
                <span>
                  <button
                    type="button"
                    className="circ sm"
                    aria-label={`Preview ${p.no}`}
                    title="Preview the PO"
                    onClick={() => ui.open({ k: 'doc', no: p.no })}
                  >
                    <Icon name="eye" />
                  </button>
                </span>
              </div>
            );
          })
        ) : (
          <small className="muted" style={{ padding: 14, display: 'block' }}>
            {all ? 'No orders match.' : 'Every order already has an invoice logged.'}
          </small>
        )}
        <div className="jpk2n num">
          {L.length} of {all} orders without an invoice
        </div>
      </div>
    </Modal>
  );
}

const SNPWHY = [
  'Emergency purchase',
  'Bought at the trade counter',
  'Ordered by phone',
  'Subscription or regular charge',
  'Other',
];

/** snpRender: a supplier invoice with no PO makes a PO from the invoice. */
export function SnpModal({ onClose }: { onClose: () => void }) {
  const ui = usePoUi();
  const navigate = useNavigate();
  const [sup, setSup] = useState('');
  const [gen, setGen] = useState('job');
  const [job, setJob] = useState<PickJob | null>(null);
  const [van, setVan] = useState('');
  const [staff, setStaff] = useState('');
  const [by, setBy] = useState('');
  const [why, setWhy] = useState(SNPWHY[0]);
  const [invNo, setInvNo] = useState('');
  const [d, setD] = useState(ymd(NOW));
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!sup) return ui.toast('Choose the supplier', true);
    if (gen === 'job' && !job) return ui.toast('Choose the job the invoice is for', true);
    const who = by && engByKey(by) ? engByKey(by)!.name : by === 'office' ? 'the office' : '';
    const dt = new Date(d + 'T12:00').toISOString();
    const src = job ? poAll().find((x) => x.j.no === job.no)?.j : null;
    const draft: Omit<Po, 'no'> = {
      sup,
      type: 'Delivery',
      addr: '',
      items: [],
      notes: [`No purchase order was raised. ${why}${who ? ', bought by ' + who : ''}.`, note]
        .filter(Boolean)
        .join(' '),
      status: 'Received',
      d: dt,
      by: ME,
      retro: true,
      retroWhy: why,
      boughtBy: who,
      appr: { by: ME, d: nowIso() },
      rec: { how: 'No PO was raised', by: who || ME, d: dt, dn: '', note: why },
      j: job
        ? src || { no: job.no, type: job.type, name: job.name, cl: job.cl, site: job.site, siteName: job.site }
        : { gen: true, no: 0 },
      acts: [],
    };
    if (!job) {
      draft.gen = gen || 'Other';
      draft.genNote = why + ', no PO raised';
      if (gen === 'Van stock' && van) draft.van = van;
      if (gen === 'Tools and equipment' && staff) draft.staff = staff;
    }
    setBusy(true);
    let p: Po;
    try {
      p = await createPo(draft);
    } catch (e) {
      setBusy(false);
      return ui.toast('Could not create the order: ' + (e instanceof Error ? e.message : String(e)), true);
    }
    mutate(() => {
      poLog(
        p,
        `${p.no} created by ${ME} from a supplier invoice. No purchase order was raised: ${why.toLowerCase()}${who ? ', bought by ' + who : ''}`,
      );
    });
    onClose();
    navigate(poPath(p.no, `tab=inv&do=log${invNo ? '&inv=' + encodeURIComponent(invNo) : ''}&d=${d}`));
  };
  if (picking)
    return (
      <JobPickModal
        title="Which job is the invoice for?"
        sub={`Invoice${sup ? ' from ' + sup : ''}, with no purchase order.`}
        onClose={() => setPicking(false)}
        onPick={(j) => {
          setJob(j);
          setPicking(false);
        }}
      />
    );
  return (
    <Modal
      open
      title="Invoice with no purchase order"
      sub="Fill this in and a purchase order is created from the invoice, so the cost is tracked like any other. It always needs approving by hand."
      onClose={onClose}
      className="pogm snpm"
      bodyClass="ahb"
      footer={
        <>
          <button type="button" className="btn" onClick={() => ui.open({ k: 'sip' })}>
            Back to the orders
          </button>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn go" disabled={busy} onClick={() => void go()}>
            Continue to the invoice
          </button>
        </>
      }
    >
      <div className="rcfg pogf">
        <label className="rcf">
          <span>Supplier</span>
          <Dropdown
            search
            value={sup}
            onChange={setSup}
            options={[
              { value: '', label: 'Choose a supplier' },
              ...SUP_NAMES.map((x) => ({ value: x, label: x, sub: SUPPLIERS[x].branch || '' })),
            ]}
          />
        </label>
        <label className="rcf">
          <span>What it was for</span>
          <Dropdown
            value={gen}
            onChange={setGen}
            options={[
              { value: 'job', label: 'A job', sub: 'The cost goes onto the job' },
              ...GENS.map((x) => ({ value: x, label: x })),
            ]}
          />
        </label>
        {gen === 'job' && (
          <div className="rcf full">
            <span>Job</span>
            <div className="snpjob">
              {job ? (
                <>
                  <TypeTag type={job.type} l={TYPE_L[job.type] || job.type} />
                  <b className="num">{job.no}</b>
                  <span className="jk2">
                    <b>{job.name}</b>
                    <small>
                      {job.cl}, {job.site}
                    </small>
                  </span>
                </>
              ) : (
                <span className="muted">No job chosen yet</span>
              )}
              <span className="grow" />
              <button type="button" className={job ? 'btn sm' : 'btn sm go'} onClick={() => setPicking(true)}>
                {job ? (
                  'Change job'
                ) : (
                  <>
                    <Icon name="search" />
                    Choose job
                  </>
                )}
              </button>
            </div>
          </div>
        )}
        {gen === 'Van stock' && (
          <label className="rcf full">
            <span>Goes onto which van</span>
            <Dropdown
              value={van}
              onChange={setVan}
              options={[
                { value: '', label: 'Not added to a van' },
                ...VANS.map((k) => ({ value: k, label: engByKey(k)!.name + "'s van", pre: av(k) })),
              ]}
            />
          </label>
        )}
        {gen === 'Tools and equipment' && (
          <label className="rcf full">
            <span>Add to whose equipment</span>
            <Dropdown
              value={staff}
              onChange={setStaff}
              options={[
                { value: '', label: 'Nobody, kept at the yard' },
                ...STAFF.map((e) => ({ value: e.k, label: e.name, pre: av(e.k) })),
              ]}
            />
          </label>
        )}
        <label className="rcf">
          <span>Who bought it</span>
          <Dropdown
            value={by}
            onChange={setBy}
            options={[
              { value: '', label: 'Not known' },
              { value: 'office', label: 'The office' },
              ...STAFF.map((e) => ({ value: e.k, label: e.name, pre: av(e.k) })),
            ]}
          />
        </label>
        <label className="rcf">
          <span>Why there was no PO</span>
          <Dropdown value={why} onChange={setWhy} options={SNPWHY.map((x) => ({ value: x, label: x }))} />
        </label>
        <label className="rcf">
          <span>Their invoice no.</span>
          <input className="in num" value={invNo} onChange={(e) => setInvNo(e.target.value)} placeholder="As printed" />
        </label>
        <label className="rcf">
          <span>Date bought</span>
          <Dpk value={d} onChange={setD} />
        </label>
        <label className="rcf full">
          <span>Note</span>
          <input
            className="in"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional, such as what happened"
          />
        </label>
      </div>
      <p className="muted sm" style={{ margin: '12px 0 0' }}>
        Next you upload the invoice and add its lines. Those lines become the order.
      </p>
    </Modal>
  );
}

/** poShortAsk: approving an invoice that charges for goods not received. */
export function ShortModal({ no, onClose, onApprove }: { no: string; onClose: () => void; onApprove: () => void }) {
  const a = usePoActions();
  const p = poRow(no)!;
  const i = poInv(p)!;
  const L = poShortList(p, i);
  const sv = poShortVal(p, i);
  return (
    <Modal
      open
      title="Approve with items outstanding?"
      onClose={onClose}
      className="delm"
      style={{ width: 'min(500px,94vw)' }}
      bodyClass="ahb"
      footerClass="mfst"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onClose();
              a.receive(p.no);
            }}
          >
            <Icon name="check" />
            Receive the items
          </button>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              onClose();
              onApprove();
            }}
          >
            Approve anyway
          </button>
        </>
      }
    >
      <div className="rwarn">
        <Icon name="alert" />
        <div>
          <b>
            {i.no} charges {gbp(sv)} for items not received
          </b>
          <span>
            {L.map((x) => `${x.n} × ${x.d}`).join(', ')} on {p.no}. Approving means paying for goods you do not have
            yet.
          </span>
        </div>
      </div>
      <p className="muted sm" style={{ margin: '12px 0 0' }}>
        Normally you would receive the rest, record a credit note, or edit this to match a revised invoice. Approving
        anyway is recorded against your name.
      </p>
    </Modal>
  );
}

/** supStaleOpen: queries with no reply for 3 days or more. */
export function StaleModal({ onClose }: { onClose: () => void }) {
  const a = usePoActions();
  const L = supStale();
  return (
    <Modal
      open
      title="No reply from the supplier"
      sub="Queries and credit requests with nothing back for 3 days or more. Open one to chase it."
      onClose={onClose}
      className="jpkm jpk2 sip2 stalem"
      bodyClass="ahb"
      footer={
        <>
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="jpkl">
        <div className="stl stlh">
          <span>PO</span>
          <span>Supplier</span>
          <span>Waiting on</span>
          <span>Waiting</span>
          <span />
        </div>
        {L.map((x) => (
          <div
            key={x.p.no + x.what}
            className="stl"
            tabIndex={0}
            role="button"
            onClick={() => {
              onClose();
              if (x.inv) a.invOpen(x.p.no);
              else a.view(x.p.no);
            }}
          >
            <b className="num">{x.p.no}</b>
            <span>
              <b>{x.p.sup}</b>
            </span>
            <span>
              {x.what}
              {x.i && <span className="muted num"> {x.i.no}</span>}
            </span>
            <span className="num red b">
              {x.n} day{x.n === 1 ? '' : 's'}
            </span>
            <span className="lnk">Open and chase</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/** sidOpen: a supplier's document. */
export function FileModal({
  name,
  sub,
  url,
  kind,
  onClose,
}: {
  name: string;
  sub: string;
  url: string;
  kind: string;
  onClose: () => void;
}) {
  return (
    <Modal
      open
      title={name}
      sub={sub}
      onClose={onClose}
      className="wom"
      style={{ width: 'min(820px,94vw)' }}
      bodyClass="ahb"
    >
      <div className="pilprev" style={{ maxHeight: '72vh' }}>
        {kind === 'image' ? (
          <img src={url} alt={name} />
        ) : kind === 'pdf' ? (
          <iframe src={url} title={name} style={{ width: '100%', height: '70vh', border: 0 }} />
        ) : (
          <div className="pdfload">This file type can't be shown here. Download it instead.</div>
        )}
      </div>
    </Modal>
  );
}
