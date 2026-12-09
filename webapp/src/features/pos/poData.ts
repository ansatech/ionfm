import { useSyncExternalStore } from 'react';
import type { RecordContact } from '../clients/clientsApi';
import sample from './poSample.json';

/* The prototype's purchase orders, supplier invoices and the suppliers they come from. Stage 1 shows
   its sample data. Changes made on the pages last until the browser tab is reloaded. */

export type PoItem = { d: string; code: string; qty: number; cost: number; got: number };
export type PoJob = {
  gen?: boolean;
  no: number;
  type?: string;
  name?: string;
  cat?: string;
  cl?: string;
  site?: string;
  ref?: string;
  siteAddr?: string;
  siteName?: string;
};
export type PoAct = { d: string; who: string; t: string };
export type Po = {
  no: string;
  sup: string;
  type: string;
  other?: string;
  addr: string;
  items: PoItem[];
  notes?: string;
  status: string;
  by: string;
  app?: boolean;
  d: string;
  appr?: { by: string; d: string } | null;
  hold?: { by: string; d: string; was?: string } | null;
  query?: { why: string; note: string; d: string; by: string } | null;
  aq?: { q: string; d: string; by: string } | null;
  declined?: boolean;
  rec?: { how: string; by: string; d: string; dn: string; note: string } | null;
  gen?: string;
  genNote?: string;
  van?: string;
  staff?: string;
  low?: boolean;
  sentHow?: string;
  vanAdded?: string;
  items0?: { d: string; qty: number }[];
  net0?: number;
  inotes?: { t: string; d: string; who: string }[];
  /** Made from a supplier invoice that had no PO. */
  retro?: boolean;
  retroWhy?: string;
  boughtBy?: string;
  j: PoJob;
  acts: PoAct[];
};
export type InvLine = { d: string; qty: number; cost: number; po: number | null };
export type InvFile = { name: string; kind: 'pdf' | 'image' | 'other'; url: string };
export type SupInv = {
  no: string;
  sup: string;
  po: string;
  job: number;
  amt: number;
  poAmt: number;
  d: string;
  st: string;
  why?: string;
  credit?: number;
  cn?: string;
  log: { d: string; t: string }[];
  lines?: InvLine[];
  net?: number;
  vat?: number;
  vatRate?: number;
  recd?: string | null;
  due?: string | null;
  terms?: string;
  file?: string;
  fileObj?: InvFile | null;
  docs?: InvFile[];
  chased?: string | null;
  cnAsk?: { tot: number; lines: { d: string; amt: number; full: boolean; extra?: boolean }[]; why: string; d: string };
  cns?: {
    no: string;
    amt: number;
    d: string;
    lines?: { d: string; amt: number; full: boolean; extra?: boolean }[];
    why?: string;
  }[];
  /** A later invoice on the same order: its PO total is what is left after the earlier ones. */
  adj?: boolean;
  paid?: string;
  pays?: { amt: number; d: string; how: string; ref: string }[];
};
export type SupContact = { name: string; role: string; email: string; phone: string; fn: string[]; main: string[] };
export type Sup = {
  acc: string;
  email: string;
  phone: string;
  branch: string;
  terms: string;
  orders: { name: string; email: string; phone: string } | null;
  accounts: { name: string; email: string; phone: string } | null;
  contacts: SupContact[];
};
export type Eng = { k: string; name: string; c: string; sub: boolean; lim: number };
export type PickJob = {
  no: number;
  type: string;
  name: string;
  sub: string;
  cl: string;
  site: string;
  st: { l: string; c: string; bg: string; ink: string };
  eng: string;
  vd: string;
  npos: number;
  q: string;
};
export type CatItem = { d: string; code: string; sup: string; cost: number };

type Sample = {
  now: string;
  seq: number;
  sups: Record<string, Sup>;
  eng: Eng[];
  vans: string[];
  items: CatItem[];
  pos: Po[];
  invs: SupInv[];
  jobs: PickJob[];
};
const S0 = sample as unknown as Sample;

export const NOW = new Date();
export const DAY = 864e5;
/** The signed-in user's name, for activity entries. Set by api/auth.ts when the session loads. */
export let ME = '';
export const setMe = (name: string | null | undefined) => {
  ME = name ?? '';
};
export const YARD = 'ION yard, North Mersey Business Centre, Knowsley, L33 7UY';
export const SUPPLIERS = S0.sups;
export const SUP_NAMES = Object.keys(S0.sups);
export const ENG = S0.eng;
export const STAFF = ENG.filter((e) => !e.sub);
export const VANS = S0.vans.filter((k) => STAFF.some((e) => e.k === k));
export const ITEMS = S0.items;
export const PICK_JOBS = S0.jobs;
export const engByKey = (k: string | undefined) => ENG.find((e) => e.k === k);
export const TYPE_L: Record<string, string> = {
  call: 'Call-out',
  service: 'PPM',
  project: 'Project',
  install: 'Installation',
  quote: 'Quote',
};

/* ---------- the store ---------- */
type State = { pos: Po[]; invs: SupInv[]; seq: number; v: number };
const st: State = { pos: structuredClone(S0.pos), invs: structuredClone(S0.invs), seq: S0.seq, v: 0 };
const subs = new Set<() => void>();
/** Apply a change and redraw every page showing purchase orders. */
export function mutate(fn: () => void) {
  fn();
  st.v++;
  subs.forEach((f) => f());
}
export function usePoStore() {
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => st.v,
  );
  return st;
}
export const poAll = () => st.pos;
export const poRow = (no: string) => st.pos.find((p) => p.no === no) ?? null;
export const nextPoNo = () => 'PO-' + st.seq++;
export const addPo = (p: Po) => st.pos.unshift(p);
export const addInv = (i: SupInv) => st.invs.unshift(i);
export const supInvs = (sup: string) => st.invs.filter((i) => i.sup === sup);

/* ---------- formatting ---------- */
export const gbp = (v: number) =>
  (v < 0 ? '-' : '') +
  '£' +
  Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const p2 = (n: number) => String(n).padStart(2, '0');
export const dmy = (s: string | Date | null | undefined) => {
  if (!s) return '';
  const d = new Date(s);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
};
export const hm = (s: string | Date) => {
  const d = new Date(s);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
export const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** "02/11/2026" from "2026-11-02" (the prototype's dFull). */
export const dFull = (v: string) => {
  if (!v) return '';
  const [y, m, d] = v.split('-');
  return `${d}/${m}/${y}`;
};
export const daysTo = (s: string | Date) => Math.round((+new Date(s) - +NOW) / DAY);
export const first = (name: string | undefined) => (name || '').split(' ')[0];
export const nowIso = () => NOW.toISOString();

/* ---------- colours ---------- */
export type Tone = [string, string, string];
export const POST: Record<string, Tone> = {
  Draft: ['#9AA19A', '#EFF0EE', '#4C514B'],
  Raised: ['#3D7CC0', '#E3EEF8', '#24527F'],
  Sent: ['#E39B2D', '#FFF2DD', '#8A5208'],
  'Partially received': ['#7A62C2', '#EFEBFA', '#4B3A8C'],
  Received: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  Cancelled: ['#D64545', '#FCEBEA', '#A92F2F'],
};
export const POMETH: Record<string, [string, string, string, string, string]> = {
  Delivery: ['Delivery', '#3D7CC0', '#E3EEF8', '#24527F', 'van'],
  Collection: ['Collection', '#B5672A', '#FBEEDD', '#7A4310', 'pin'],
  Other: ['Other', '#9AA19A', '#EFF0EE', '#4C514B', 'more'],
};
export const TONES: Record<string, Tone> = {
  green: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  amber: ['#E39B2D', '#FFF2DD', '#8A5208'],
  red: ['#D64545', '#FCEBEA', '#A92F2F'],
  blue: ['#3D7CC0', '#E3EEF8', '#24527F'],
  grey: ['#9AA19A', '#EFF0EE', '#4C514B'],
  violet: ['#7A62C2', '#EFEBFA', '#4B3A8C'],
};
export const PINV: Record<string, string> = {
  'To check': 'amber',
  Query: 'red',
  'Credit requested': 'violet',
  Matched: 'blue',
  Paid: 'green',
};
export const HOLD: Tone = ['#D64545', '#FCEBEA', '#A92F2F'];
export const AWAIT: Tone = ['#E39B2D', '#FFF2DD', '#8A5208'];

/* ---------- the prototype's PO rules ---------- */
export const poNet = (p: { items: { qty: number | string; cost: number | string }[] }) =>
  p.items.reduce((a, i) => a + (+i.qty || 0) * (+i.cost || 0), 0);
export const poTotal = (p: Po) => +(poNet(p) * 1.2).toFixed(2);
export const poInv = (p: Po) => st.invs.find((i) => i.sup === p.sup && i.po === p.no) ?? null;
export const supInvsOf = (p: Po) => st.invs.filter((i) => i.sup === p.sup && i.po === p.no);
export const poInvSt = (p: Po) => poInv(p)?.st ?? '';
export const poInvDue = (i: SupInv) => +(i.amt - (i.credit || 0)).toFixed(2);
export const poHeld = (p: Po) => {
  const i = poInv(p);
  return !!(p.query && i && ['To check', 'Matched'].includes(i.st));
};
export const poEngOf = (p: Po) => STAFF.find((e) => e.name === p.by) ?? null;
/** The raiser's PO limit: 0 for none, Infinity for no limit. */
export const poLimitOf = (p: Po) => {
  const e = poEngOf(p);
  if (!e) return 0;
  return e.lim < 0 ? Infinity : e.lim;
};
export const poNeedsAppr = (p: Po) =>
  p.status !== 'Cancelled' && (!!p.hold || (!!p.app && !p.appr && poNet(p) > poLimitOf(p)));
export const poInQ = (p: Po) => {
  const i = poInv(p);
  return !!p.query || !!(i && ['Query', 'Credit requested'].includes(i.st));
};
export const isOpen = (p: Po) => ['Raised', 'Sent', 'Partially received'].includes(p.status);
export const noInv = (p: Po) => ['Received', 'Partially received'].includes(p.status) && !poInv(p);
export const poOks = (p: Po, k: string) =>
  !k ||
  (k === 'Collect'
    ? p.status === 'Raised' && p.type === 'Collection'
    : k === 'Raised'
      ? p.status === 'Raised' && p.type !== 'Collection'
      : p.status === k);
export const poInvLabel = (p: Po) => {
  const i = poInv(p);
  if (!i) return 'Log invoice';
  return poHeld(p)
    ? 'Invoice on hold'
    : i.st === 'To check'
      ? 'Check invoice'
      : i.st === 'Query'
        ? 'Invoice query'
        : i.st === 'Credit requested'
          ? 'Awaiting credit'
          : i.st === 'Matched'
            ? 'Pay invoice'
            : 'View invoice';
};
export const invStLabel = (s: string) => (s === 'Matched' ? 'Approved to pay' : s === 'Query' ? 'In query' : s);

export function poInvWait(i: SupInv | null) {
  if (!i || !['Query', 'Credit requested'].includes(i.st)) return null;
  const l = (i.log || [])
    .slice()
    .reverse()
    .find((x) => /quer|credit note.*request/i.test(x.t));
  const d = l ? new Date(l.d) : new Date(i.d);
  return { d, n: Math.max(0, Math.floor((+NOW - +d) / DAY)), chased: i.chased || null };
}
export const poInvWaitTxt = (i: SupInv) => {
  const w = poInvWait(i);
  return w ? `, ${w.n} day${w.n === 1 ? '' : 's'}` : '';
};

/** Lines are all on the PO, at its quantities and prices. */
export function supLinesOk(p: Po, i: SupInv) {
  const L = i.lines || [];
  if (!L.length) return true;
  const used = new Set<number>();
  for (const l of L) {
    const it = l.po != null ? p.items[l.po] : null;
    if (!it) return false;
    if (Math.abs((+l.qty || 0) - (+it.qty || 0)) > 0.0001 || Math.abs((+l.cost || 0) - (+it.cost || 0)) > 0.005)
      return false;
    used.add(+l.po!);
  }
  return used.size === p.items.length;
}

/** What the invoice charges for that has not arrived. */
export function poShortList(p: Po, i: SupInv | null) {
  if (!i) return [];
  const L = i.lines || [];
  if (L.some((l) => l.po != null && p.items[l.po])) {
    const by: Record<number, number> = {};
    L.forEach((l) => {
      if (l.po != null && p.items[l.po]) by[l.po] = (by[l.po] || 0) + (+l.qty || 0);
    });
    return Object.keys(by)
      .map((k) => {
        const it = p.items[+k];
        const n = by[+k] - (it.got || 0);
        const l = L.find((x) => x.po === +k)!;
        return n > 0 ? { d: it.d, n, v: n * (+l.cost || 0) } : null;
      })
      .filter((x): x is { d: string; n: number; v: number } => !!x);
  }
  const recV = p.items.reduce((a, it) => a + (it.got || 0) * (+it.cost || 0), 0) * 1.2;
  if (i.amt - recV <= 0.01) return [];
  return p.items
    .filter((it) => (it.got || 0) < it.qty)
    .map((it) => ({ d: it.d, n: it.qty - (it.got || 0), v: (it.qty - (it.got || 0)) * (+it.cost || 0) }));
}
export function poShortVal(p: Po, i: SupInv | null) {
  if (!i || p.status === 'Received') return 0;
  const L = poShortList(p, i);
  if (!L.length) return 0;
  const rate = 1 + (i.vatRate != null ? i.vatRate : 20) / 100;
  let v = L.reduce((a, x) => a + x.v, 0) * rate;
  if (!(i.lines || []).some((l) => l.po != null && p.items[l.po])) {
    const recV = p.items.reduce((a, it) => a + (it.got || 0) * (+it.cost || 0), 0) * 1.2;
    v = Math.min(v, i.amt - recV);
  }
  return Math.max(0, +(v - (i.credit || 0)).toFixed(2));
}

/** The payment due date from the invoice date and the terms (pilDue). */
export function pilDue(date: string, terms: string) {
  if (!date) return '';
  const d = new Date(date + 'T12:00');
  const t = String(terms || '');
  const n = +(t.match(/(\d+)\s*day/i) || [0, 0])[1];
  if (/pro\s*forma/i.test(t)) return ymd(d);
  if (/end of month/i.test(t)) {
    const e = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12);
    return ymd(new Date(+e + n * DAY));
  }
  return ymd(new Date(+d + (n || 30) * DAY));
}

/** Write to the order's activity. */
export const poLog = (p: Po, t: string) => p.acts.push({ d: new Date().toISOString(), who: ME, t });
export const poInvNote = (i: SupInv, t: string) => (i.log = i.log || []).push({ d: nowIso(), t });

/** Everything done on the order, newest first (poActs). */
export function poActs(p: Po): PoAct[] {
  const a = p.acts.slice();
  const has = (re: RegExp) => a.some((x) => re.test(x.t));
  const i = poInv(p);
  if (!a.some((x) => /^Raised /.test(x.t) || String(x.t).startsWith(p.no + ' raised'))) {
    const van = p.van ? engByKey(p.van) : null;
    const staff = p.staff ? engByKey(p.staff) : null;
    a.push({
      d: p.d,
      who: p.by,
      t: `${p.no} raised ${p.app ? 'in the engineer app' : 'in the office'} by ${p.by || 'the office'}: ${(p.items0 || p.items).map((it) => it.qty + ' × ' + it.d).join(', ')}. ${gbp(p.net0 != null ? p.net0 : poNet(p))} net${
        p.j.gen
          ? `. For ${String(p.gen || '').toLowerCase()}${
              p.gen === 'Van stock'
                ? van
                  ? ', going onto ' + van.name + "'s van"
                  : ', van not chosen yet'
                : p.gen === 'Tools and equipment' && staff
                  ? ', to be added to ' + staff.name + "'s equipment"
                  : ''
            }`
          : ''
      }`,
    });
  }
  if (p.app && p.appr && !has(/approved/i))
    a.push({ d: p.appr.d, who: p.appr.by, t: `${p.no} approved by ${p.appr.by}` });
  if (p.rec && !has(/received/i))
    a.push({
      d: p.rec.d,
      who: ME,
      t: `${p.no} ${p.status === 'Received' ? 'received in full' : 'partially received'}. ${p.rec.how}${p.rec.by ? ', ' + (/^Collected/.test(p.rec.how) ? 'collected' : 'received') + ' by ' + p.rec.by : ''}${p.rec.dn ? ', delivery note ' + p.rec.dn : ''}${p.rec.note ? '. Note: ' + p.rec.note : ''}`,
    });
  if (p.query && !has(/queried/i))
    a.push({
      d: p.query.d,
      who: p.query.by,
      t: `${p.no} queried with ${p.sup}: ${p.query.why.toLowerCase()}${p.query.note ? '. ' + p.query.note : ''}`,
    });
  if (i) (i.log || []).forEach((l) => a.push({ d: l.d, who: ME, t: `Supplier invoice ${i.no}: ${l.t}` }));
  const seen = new Set<string>();
  return a
    .filter((x) => {
      const k = +new Date(x.d) + '|' + x.t;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((x, y) => +new Date(y.d) - +new Date(x.d));
}

/** Queries and credit requests with no reply for 3 days or more (supStale). */
export function supStale() {
  const out: { p: Po; i?: SupInv; n: number; what: string; inv: boolean }[] = [];
  st.pos.forEach((p) => {
    supInvsOf(p).forEach((i) => {
      const w = poInvWait(i);
      if (!w) return;
      const since = w.chased ? Math.floor((+NOW - +new Date(w.chased)) / DAY) : w.n;
      if (since >= 3)
        out.push({ p, i, n: w.n, what: i.st === 'Query' ? 'Invoice query' : 'Credit note requested', inv: true });
    });
    if (p.query && p.status !== 'Cancelled') {
      const n = p.query.d ? Math.floor((+NOW - +new Date(p.query.d)) / DAY) : 0;
      if (n >= 3) out.push({ p, n, what: 'Order query: ' + (p.query.why || ''), inv: false });
    }
  });
  return out.sort((a, b) => b.n - a.n);
}

/** Address for a delivery or collection when the method changes. */
export const methAddr = (p: Po, k: string) =>
  k === 'Collection' ? SUPPLIERS[p.sup]?.branch || '' : p.j.gen ? YARD : p.j.siteAddr || '';

/** The job's name as the list shows it. */
export const jobName = (j: PoJob) => j.name || (j.type === 'service' ? j.cat + ' service' : j.cat) || '';

/** The supplier's contacts in the shape the email window's contact chips take. */
export const supContacts = (sup: string): RecordContact[] =>
  (SUPPLIERS[sup]?.contacts || []).map((c, n) => ({
    id: n + 1,
    name: c.name,
    role: c.role,
    email: c.email,
    phone: c.phone,
    functionsJson: c.fn,
    mainForJson: Object.fromEntries(c.main.map((m) => [m, true])),
  }));
