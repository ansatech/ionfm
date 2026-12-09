import { ITEMS, SUPPLIERS, poAll, supInvs, type Po } from '../pos/poData';
import sample from './peopleSample.json';

/* The prototype's suppliers and van stock (rcX for sup). Stage 1 shows its sample data. It shares the
   purchase orders' store, so a change on either page shows on both until the tab is reloaded. Staff and
   subcontractors come from the API (peopleApi.ts, peopleConst.ts). */

export type RecDoc = { name: string; at: string; exp: string; eng: boolean | null };
export type RecFile = { name: string };
export type SupX = {
  vat: string;
  co: string;
  web: string;
  limit: number;
  minOrder: string | number;
  bank: string;
  sort: string;
  accno: string;
  notes: string;
  docs: RecDoc[];
  archived?: boolean;
};
/** An engineer whose van holds stock, by code (the van stock pages still keep stock by code). */
export type Engineer = { k: string; name: string; c: string };
export type StockLine = { d: string; qty: number; cost: number; min?: number };
export type VanUse = {
  no: number;
  type: string;
  name: string;
  cat: string;
  d: string;
  qty: number;
  eng: string;
  by: string;
};
export type VanLog = { d: string; who: string; t: string; po: string };

const S0 = sample as unknown as {
  sups: Record<string, SupX>;
  vans: Record<string, StockLine[]>;
  vanlog: VanLog[];
  used: VanUse[];
};

export const SUPX: Record<string, SupX> = structuredClone(S0.sups);
/** Vans with stock. Empty until van stock is read from the API. */
export const ENGS: Engineer[] = [];
export const VANSTOCK: Record<string, StockLine[]> = structuredClone(S0.vans);
export const VANLOG: VanLog[] = structuredClone(S0.vanlog);
export const VANUSED: VanUse[] = S0.used;

/** Make sure an engineer's van has a stock list, so the Van stock tab can open. */
export const ensureVan = (code: string) => {
  if (!VANSTOCK[code]) VANSTOCK[code] = [];
};

export const supX = (k: string): SupX =>
  SUPX[k] ??
  (SUPX[k] = { vat: '', co: '', web: '', limit: 0, minOrder: '', bank: '', sort: '', accno: '', notes: '', docs: [] });

/* ---------- suppliers ---------- */
export const supPos = (sup: string): Po[] =>
  poAll()
    .filter((p) => p.sup === sup)
    .sort((a, b) => +new Date(b.d || 0) - +new Date(a.d || 0));
export const supOpenPos = (sup: string) =>
  supPos(sup).filter((p) => ['Raised', 'Sent', 'Partially received'].includes(p.status)).length;
export const supToCheck = (sup: string) => supInvs(sup).filter((i) => ['To check', 'Query'].includes(i.st)).length;
export const supTerms = (sup: string) => SUPPLIERS[sup]?.terms || '';
export const supItems = (sup: string) => ITEMS.map((it, i) => ({ it, i })).filter((o) => o.it.sup === sup);

/* ---------- new records ---------- */
/** The prototype's string hash and the made-up digits it builds sample numbers from (rcH, rcDig, rcDom). */
export const hash = (s: string) => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};
export const digits = (s: string, n: number) => {
  let h = hash(s);
  let o = '';
  while (o.length < n) {
    h = (h * 1103515245 + 12345) >>> 0;
    o += String(h % 10);
  }
  return o;
};
export const domain = (n: string) =>
  n
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .slice(0, 16) + '.co.uk';

/** A new supplier with the defaults the prototype fills in (rcNewGo, rcX). */
export function addSupplier(n: string) {
  const d = digits('sup' + n, 20);
  const h = hash(n) % 4;
  SUPPLIERS[n] = {
    acc: '',
    email: '',
    phone: '',
    branch: '',
    terms: ['30 days end of month', '30 days', 'Pro forma', '14 days'][h],
    orders: null,
    accounts: null,
    contacts: [
      { name: 'Trade counter', role: 'Sales', email: '', phone: '', fn: ['Orders', 'Returns'], main: [] },
      {
        name: 'Credit control',
        role: 'Accounts',
        email: 'accounts@' + domain(n),
        phone: '',
        fn: ['Accounts'],
        main: [],
      },
    ],
  };
  SUPX[n] = {
    vat: 'GB ' + d.slice(0, 3) + ' ' + d.slice(3, 7) + ' ' + d.slice(7, 9),
    co: '0' + d.slice(9, 16),
    web: 'www.' + domain(n),
    limit: [5000, 2500, 10000, 1500][h],
    minOrder: '',
    bank: '',
    sort: '',
    accno: '',
    notes: '',
    docs: [],
  };
}
export const archiveSup = (id: string) => (supX(id).archived = true);
export const deleteSup = (id: string) => {
  delete SUPPLIERS[id];
  delete SUPX[id];
};
