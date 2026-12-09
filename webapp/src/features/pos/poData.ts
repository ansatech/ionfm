import { useEffect, useSyncExternalStore } from 'react';
import { api } from '../../api/client';
import type { RecordContact } from '../clients/clientsApi';
import { STATUS_BY_KEY } from '../jobs/jobMeta';

/* The purchase orders, supplier invoices, suppliers and engineers the purchasing pages share. They load from
   the API (GET /purchase-orders/register, /suppliers/register, /engineers) into this store; the pages change
   them in place through mutate(), and every change is saved back to the API a moment later (see flush). */

/** `id` is the PurchaseOrderLine's, once saved. */
export type PoItem = { id?: number; d: string; code: string; qty: number; cost: number; got: number };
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
  /** The row id, once saved. Orders are saved by number. */
  id?: number;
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
  /** The SupplierInvoice id, once saved. */
  id?: number;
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
export type SupContact = {
  /** The RecordContact id, once saved. */
  id?: number;
  name: string;
  role: string;
  email: string;
  phone: string;
  fn: string[];
  main: string[];
};
export type Sup = {
  /** The Supplier id, once saved. */
  id?: number;
  /** Archived suppliers are kept but no longer offered in pickers. */
  archived?: boolean;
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

export const NOW = new Date();
export const DAY = 864e5;
/** The signed-in user's name, for activity entries. Set by api/auth.ts when the session loads. */
export let ME = '';
export const setMe = (name: string | null | undefined) => {
  // Someone else signed in: drop what the last person loaded.
  if (ME && name && ME !== name) resetPoStore();
  ME = name ?? '';
};
export const YARD = 'ION yard, North Mersey Business Centre, Knowsley, L33 7UY';
/** Suppliers by name, filled from the API (people/supSync). */
export const SUPPLIERS: Record<string, Sup> = {};
/** Suppliers to pick from: not archived, A to Z. */
export const SUP_NAMES: string[] = [];
/** Engineers and subcontractors (k is the engineer's code), from /api/engineers. */
export const ENG: Eng[] = [];
export const STAFF: Eng[] = [];
/** Engineers with a van: every staff engineer. */
export const VANS: string[] = [];
/** Every supplier's catalogue, one row per item. */
export const ITEMS: CatItem[] = [];
/** Open jobs to raise an order or log an invoice against. */
export const PICK_JOBS: PickJob[] = [];
export const engByKey = (k: string | undefined) => ENG.find((e) => e.k === k);
export const TYPE_L: Record<string, string> = {
  call: 'Call-out',
  service: 'PPM',
  project: 'Project',
  install: 'Installation',
  quote: 'Quote',
};

/* ---------- the store ---------- */
type State = {
  pos: Po[];
  invs: SupInv[];
  v: number;
  /** The first load has finished. */
  loaded: boolean;
  /** The first load failed: the message. */
  err: string | null;
};
const st: State = { pos: [], invs: [], v: 0, loaded: false, err: null };
const subs = new Set<() => void>();
const bump = () => {
  st.v++;
  subs.forEach((f) => f());
};
/** Apply a change, redraw every page showing purchase orders and save it a moment later. */
export function mutate(fn: () => void) {
  fn();
  derive();
  bump();
  schedule();
}
/** The store, loading it from the API the first time and again when it is out of date. */
export function usePoStore() {
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => st.v,
  );
  useEffect(() => {
    ensureLoaded();
  }, []);
  return st;
}
export const poAll = () => st.pos;
export const poRow = (no: string) => st.pos.find((p) => p.no === no) ?? null;
export const addInv = (i: SupInv) => st.invs.unshift(i);
export const supInvs = (sup: string) => st.invs.filter((i) => i.sup === sup);

/* ---------- loading and saving ---------- */

/** Another part of the store that loads and saves with this one (the suppliers, in people/supSync). */
export type Syncer = {
  load: () => Promise<void>;
  /** Save what changed since the last load or save. */
  flush: () => Promise<void>;
  /** Run once everything has loaded. */
  after?: () => void;
};
const syncers: Syncer[] = [];
export const addSyncer = (s: Syncer) => syncers.push(s);
const errSubs = new Set<(msg: string) => void>();
/** Hear about saves that failed (the pages show a toast). */
export function onSaveError(f: (msg: string) => void) {
  errSubs.add(f);
  return () => {
    errSubs.delete(f);
  };
}
const saveErr = (e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  errSubs.forEach((f) => f(msg));
};

/** JSON for spotting changes: ids are left out, as the API adds them after a save. */
export const sig = (o: unknown) => JSON.stringify(o, (k, v) => (k === 'id' ? undefined : v));
/** Put the API's copy into the object the pages hold, so references they keep stay live. */
export function replaceIn<T extends object>(target: T, src: T) {
  for (const k of Object.keys(target)) if (!(k in src)) delete (target as Record<string, unknown>)[k];
  Object.assign(target, src);
  return target;
}

const savedPo = new Map<string, string>();
const savedInv = new Map<number, string>();
let loading: Promise<void> | null = null;
let loadedAt = 0;
let dirty = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let queue: Promise<void> = Promise.resolve();

type ApiPickJob = PoJob & { no: number; status: string; eng: string; vd: string; npos: number };
type ApiEngineer = {
  code: string;
  name: string;
  avatarColor: string;
  isSubcontractor: boolean;
  isActive: boolean;
  poLimit: number;
  permissionsJson?: { po?: boolean; poNoLimit?: boolean } | null;
};

/** Recompute the lists made from other lists. */
function derive() {
  SUP_NAMES.splice(
    0,
    SUP_NAMES.length,
    ...Object.keys(SUPPLIERS)
      .filter((k) => !SUPPLIERS[k].archived)
      .sort((a, b) => a.localeCompare(b)),
  );
  STAFF.splice(0, STAFF.length, ...ENG.filter((e) => !e.sub));
  VANS.splice(0, VANS.length, ...STAFF.map((e) => e.k));
}

const pickJob = (j: ApiPickJob): PickJob => {
  const s = STATUS_BY_KEY[j.status as keyof typeof STATUS_BY_KEY] ?? STATUS_BY_KEY.NEW;
  const name = j.name || (j.type === 'service' ? j.cat + ' service' : j.cat) || '';
  return {
    no: j.no,
    type: j.type || 'call',
    name,
    sub: j.ref ? 'Order no. ' + j.ref : j.cat || '',
    cl: j.cl || '',
    site: j.site || '',
    st: { l: s.label, c: s.c, bg: s.bg, ink: s.ink },
    eng: j.eng,
    vd: j.vd ? dmy(new Date(j.vd + 'T12:00')) : '',
    npos: j.npos,
    q: `${j.no} ${name} ${j.cat || ''} ${j.cl || ''} ${j.site || ''} ${j.ref || ''}`,
  };
};

async function loadPos() {
  const [reg, engs] = await Promise.all([
    api.get<{ pos: Po[]; invs: SupInv[]; jobs: ApiPickJob[] }>('/purchase-orders/register'),
    api.get<ApiEngineer[]>('/engineers'),
  ]);
  ENG.splice(
    0,
    ENG.length,
    ...engs
      .filter((e) => e.isActive !== false)
      .map((e) => ({
        k: e.code,
        name: e.name,
        c: e.avatarColor,
        sub: e.isSubcontractor,
        // 0: may not raise orders; -1: no limit.
        lim: e.permissionsJson?.po === false ? 0 : e.permissionsJson?.poNoLimit ? -1 : e.poLimit,
      })),
  );
  PICK_JOBS.splice(0, PICK_JOBS.length, ...reg.jobs.map(pickJob));
  // Keep the objects the pages hold and put the API's copy in them.
  const oldPo = new Map(st.pos.map((p) => [p.no, p]));
  st.pos = reg.pos.map((p) => (oldPo.has(p.no) ? replaceIn(oldPo.get(p.no)!, p) : p));
  savedPo.clear();
  st.pos.forEach((p) => savedPo.set(p.no, sig(p)));
  const oldInv = new Map(st.invs.filter((i) => i.id).map((i) => [i.id!, i]));
  st.invs = reg.invs.map((i) => (oldInv.has(i.id!) ? replaceIn(oldInv.get(i.id!)!, i) : i));
  savedInv.clear();
  st.invs.forEach((i) => savedInv.set(i.id!, sig(i)));
}

/** Load everything from the API (again). Skipped while changes are waiting to be saved. */
export function reload(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      await queue;
      if (dirty) return;
      await Promise.all([loadPos(), ...syncers.map((s) => s.load())]);
      derive();
      syncers.forEach((s) => s.after?.());
      st.loaded = true;
      st.err = null;
      loadedAt = Date.now();
    } catch (e) {
      if (!st.loaded) st.err = e instanceof Error ? e.message : String(e);
      else saveErr(e);
    } finally {
      loading = null;
      bump();
    }
  })();
  return loading;
}
/** Load the first time, and again when the last load is over 30 seconds old (other pages change orders). */
export function ensureLoaded() {
  if (!st.loaded || Date.now() - loadedAt > 30_000) void reload();
}
/** Forget everything (sign out). */
export function resetPoStore() {
  st.pos = [];
  st.invs = [];
  st.loaded = false;
  loadedAt = 0;
  bump();
}

function schedule() {
  dirty = true;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, 400);
}
/** Save every change now. Resolves once saved. */
export function flush(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  dirty = false;
  queue = queue
    .then(async () => {
      if (!st.loaded) return;
      for (const s of syncers) await s.flush();
      await flushPos();
    })
    .catch(saveErr)
    .finally(bump);
  return queue;
}
// Save before the tab closes, if anything is waiting.
if (typeof window !== 'undefined')
  window.addEventListener('beforeunload', (e) => {
    if (dirty || timer) {
      void flush();
      e.preventDefault();
    }
  });

/** Take the ids the API gave a saved order and its items. The page's copy stays the one it holds. */
function took(p: Po, v: Po, sent: string) {
  p.id = v.id;
  p.items.forEach((it, n) => (it.id = v.items[n]?.id ?? it.id));
  savedPo.set(p.no, sent);
}

async function flushPos() {
  for (const p of st.pos) {
    const s = sig(p);
    if (savedPo.get(p.no) === s) continue;
    const v = await api.put<Po>(`/purchase-orders/register/${encodeURIComponent(p.no)}`, p);
    took(p, v, s);
  }
  for (const i of st.invs) {
    const s = sig(i);
    if (i.id && savedInv.get(i.id) === s) continue;
    const v = i.id
      ? await api.put<SupInv>(`/purchase-orders/register-invoices/${i.id}`, i)
      : await api.post<SupInv>('/purchase-orders/register-invoices', i);
    i.id = v.id;
    savedInv.set(v.id!, s);
  }
  const ids = new Set(st.invs.map((i) => i.id));
  for (const id of [...savedInv.keys()])
    if (!ids.has(id)) {
      await api.delete(`/purchase-orders/register-invoices/${id}`);
      savedInv.delete(id);
    }
}

/** Raise an order: the API gives it its number. Resolves with the order as it now is in the store. */
export async function createPo(p: Omit<Po, 'no'>): Promise<Po> {
  await flush();
  const v = await api.post<Po>('/purchase-orders/register', p);
  st.pos.unshift(v);
  savedPo.set(v.no, sig(v));
  bump();
  return v;
}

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
