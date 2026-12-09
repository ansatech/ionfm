import { DAY, ENG, ITEMS, NOW, SUPPLIERS, dmy, poAll, supInvs, ymd, type Po, type SupContact } from '../pos/poData';
import sample from './peopleSample.json';

/* The prototype's suppliers, subcontractors and staff (rcX for sup, sub and eng). Stage 1 shows its sample
   data. It shares the purchase orders' store, so a change on either page shows on both until the tab is
   reloaded. */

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
export type SubJob = {
  d: string;
  no: number;
  name: string;
  cl: string;
  site: string;
  wo: string;
  outcome: string;
  open: boolean;
};
export type SubInv = {
  no: string;
  woNo: string;
  val: number;
  job: number;
  jobName: string;
  d: string;
  amt: number;
  status: string;
};
export type Sub = {
  k: string;
  name: string;
  c: string;
  trade: string;
  contact: string;
  phone: string;
  email: string;
  ins: string;
  rate: string;
  vat: string;
  co: string;
  web: string;
  utr: string;
  cis: string;
  terms: string;
  addr: string;
  bank: string;
  sort: string;
  accno: string;
  cover: string;
  notes: string;
  docs: RecDoc[];
  contacts: SupContact[];
  jobs: SubJob[];
  invs: SubInv[];
  archived?: boolean;
};
export type Qual = { name: string; no: string; exp: string; files: RecFile[]; show: boolean };
export type Kit = {
  name: string;
  due: string;
  on: boolean;
  show: boolean;
  po: string;
  serial: string;
  files: RecFile[];
};
export type Perm = {
  po: boolean;
  poLimit: number;
  poNoLimit: boolean;
  values: boolean;
  [k: string]: boolean | number;
};
export type EngX = {
  pos: string;
  email: string;
  phone: string;
  addr: string;
  dob: string;
  ni: string;
  payno?: string;
  start: string;
  ecName: string;
  ecRel: string;
  ecPhone: string;
  bank: string;
  sort: string;
  accno: string;
  notes?: string;
  allow: number;
  cost: number;
  chg: number;
  ot: number;
  callout: number;
  hours: number;
  reg: string;
  veh: string;
  mot: string;
  svc: string;
  tax: string;
  ins: string;
  tracker: string;
  fuel: string;
  docs: RecDoc[];
  vdocs: RecDoc[];
  quals: Qual[];
  kit: Kit[];
  perm: Perm;
  role: string;
  login: boolean;
  archived?: boolean;
};
export type Visit = {
  d: string;
  no: number;
  name: string;
  cl: string;
  site: string;
  arr: string;
  left: string;
  start: string;
  end: string;
  outcome: string;
};
export type Engineer = { k: string; name: string; c: string; x: EngX; hist: Visit[] };
export type Abs = {
  eng: string;
  date: string;
  type: string;
  start: string;
  end: string;
  note: string;
  label?: string;
};
export type AbsType = { l: string; c: string; bg: string; ink: string };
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
  subs: Sub[];
  engs: Engineer[];
  abs: (Abs & { i: number })[];
  abt: Record<string, AbsType>;
  vans: Record<string, StockLine[]>;
  vanlog: VanLog[];
  used: VanUse[];
};

export const SUPX: Record<string, SupX> = structuredClone(S0.sups);
export const SUBS: Sub[] = structuredClone(S0.subs);
export const ENGS: Engineer[] = structuredClone(S0.engs);
export const ABSL: Abs[] = S0.abs.map(({ eng, date, type, start, end, note }) => ({
  eng,
  date,
  type,
  start,
  end,
  note,
}));
export const ABT = S0.abt;
export const VANSTOCK: Record<string, StockLine[]> = structuredClone(S0.vans);
export const VANLOG: VanLog[] = structuredClone(S0.vanlog);
export const VANUSED: VanUse[] = S0.used;

export const supX = (k: string): SupX =>
  SUPX[k] ??
  (SUPX[k] = { vat: '', co: '', web: '', limit: 0, minOrder: '', bank: '', sort: '', accno: '', notes: '', docs: [] });
export const subOf = (k: string) => SUBS.find((s) => s.k === k) ?? null;
export const engOf = (k: string) => ENGS.find((e) => e.k === k) ?? null;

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

/* ---------- dates ---------- */
/** Whole days from today to a 'YYYY-MM-DD' date (rcDays). */
export const rcDays = (d: string) => Math.round((+new Date(d + 'T12:00') - +NOW) / DAY);
export const dmyD = (d: string) => (d ? dmy(new Date(d + 'T12:00')) : '');
export const inDays = (n: number) => ymd(new Date(+NOW + n * DAY));

/* ---------- leave ---------- */
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
};
export const absFull = (a: Abs) => a.start === '00:00' && a.end === '24:00';
export const absDays = (a: Abs) => (absFull(a) ? 1 : Math.round(((toMin(a.end) - toMin(a.start)) / 60 / 8) * 2) / 2);
export const absLab = (a: Abs) => (a.type === 'custom' ? a.label || 'Custom' : ABT[a.type].l);
const YEAR = String(NOW.getFullYear());
/** Days of one kind taken this year (rcAbs). */
export const rcAbs = (k: string, type: string) =>
  ABSL.filter((a) => a.eng === k && a.type === type && a.date.startsWith(YEAR)).reduce((x, a) => x + absDays(a), 0);

/** What needs doing for an engineer: tickets expiring, kit due, MOT (rcEngDue). */
export function engDue(e: Engineer) {
  const x = e.x;
  const o: string[] = [];
  x.quals.forEach((q) => {
    const n = rcDays(q.exp);
    if (n < 0) o.push(q.name + ' expired');
    else if (n <= 30) o.push(q.name + ' due ' + dmyD(q.exp));
  });
  x.kit.forEach((q) => {
    if (q.on && q.due && rcDays(q.due) <= 30)
      o.push(q.name + (rcDays(q.due) < 0 ? ' calibration overdue' : ' check due'));
  });
  if (rcDays(x.mot) <= 30) o.push('MOT due ' + dmyD(x.mot));
  return o;
}

/* ---------- new records ---------- */
const COLS = ['#4E7A1C', '#4F7CA3', '#B5672A', '#7A62C2', '#2F8F6B', '#A07A1E'];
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
/** Initials for a new engineer or subcontractor, made unique (rcNewGo). */
export function newKey(name: string) {
  let k =
    name
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3) || 'NEW';
  const taken = (q: string) => ENG.some((e) => e.k === q) || ENGS.some((e) => e.k === q) || SUBS.some((s) => s.k === q);
  while (taken(k)) k = k.slice(0, 2) + String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return k;
}
export const newColour = (name: string) => COLS[hash(name) % COLS.length];

export const archiveSup = (id: string) => (supX(id).archived = true);
export const deleteSup = (id: string) => {
  delete SUPPLIERS[id];
  delete SUPX[id];
};

/* ---------- subcontractors ---------- */
export const subOpenJobs = (s: Sub) => s.jobs.filter((j) => j.open).length;
export const subToApprove = (s: Sub) => s.invs.filter((i) => i.status !== 'Approved' && i.status !== 'Paid').length;

/** A new subcontractor with the defaults the prototype fills in (rcNewGo, rcX). */
export function addSub(name: string, trade: string, email: string) {
  const k = newKey(name);
  const d = digits('sub' + k, 20);
  const ins = inDays(365);
  const dom = email.split('@')[1] || domain(k);
  SUBS.push({
    k,
    name,
    c: newColour(name),
    trade,
    contact: '',
    phone: '',
    email,
    ins,
    rate: '',
    vat: 'GB ' + d.slice(0, 3) + ' ' + d.slice(3, 7) + ' ' + d.slice(7, 9),
    co: '0' + d.slice(9, 16),
    web: 'www.' + dom,
    utr: d.slice(0, 10),
    cis: 'Net, 20% deducted',
    terms: '30 days',
    addr: '',
    bank: '',
    sort: '',
    accno: '',
    cover: '£5m public liability',
    notes: '',
    docs: [
      { name: 'Public liability insurance.pdf', at: new Date(+NOW - 200 * DAY).toISOString(), exp: ins, eng: false },
      { name: 'RAMS, general.pdf', at: new Date(+NOW - 120 * DAY).toISOString(), exp: '', eng: true },
    ],
    contacts: [
      { name: '', role: 'Main contact', email, phone: '', fn: ['Works orders', 'Out of hours'], main: [] },
      { name: 'Accounts', role: 'Accounts', email: 'accounts@' + dom, phone: '', fn: ['Accounts'], main: [] },
    ],
    jobs: [],
    invs: [],
  });
  return k;
}
export const deleteSub = (k: string) =>
  SUBS.splice(
    SUBS.findIndex((s) => s.k === k),
    1,
  );
export const archive = (o: { archived?: boolean }) => (o.archived = true);

/* ---------- staff ---------- */
const pad = (n: number) => ('0' + n).slice(-2);
const STREETS = [
  'Rice Lane',
  'Queens Drive',
  'Park Road',
  'Stanley Road',
  'Aigburth Road',
  'County Road',
  'Derby Lane',
  'Mill Lane',
  'Prescot Road',
];
const REGS = ['RTV', 'LKN', 'PXE', 'MHO', 'UJB', 'WSA', 'YCF', 'ZGD', 'RTV'];
const VEH = [
  'Ford Transit Custom',
  'Vauxhall Vivaro',
  'Ford Transit Custom',
  'VW Transporter',
  'Ford Transit Connect',
  'Vauxhall Vivaro',
  'Ford Transit',
  'Ford Transit Custom',
  'VW Caddy',
];

/** A new engineer with the made-up details the prototype fills in (rcNewGo, rcX for eng). */
export function addEngineer(name: string, pos: string) {
  const k = newKey(name);
  const c = newColour(name);
  const i = ENG.length;
  const d = digits('eng' + k, 20);
  const last = name.split(' ')[1] ?? '';
  const at = (n: number) => new Date(+NOW + n * DAY).toISOString();
  const x: EngX = {
    docs: [
      { name: 'Contract of employment.pdf', at: new Date(2023, 2 + (i % 9), 4).toISOString(), exp: '', eng: false },
      { name: 'Driving licence check.pdf', at: at(-90), exp: '', eng: false },
    ],
    pos: pos || 'Engineer',
    email: name.split(' ')[0].toLowerCase() + '@iongroup.co.uk',
    phone: '07700 9' + d.slice(0, 5),
    addr: `${12 + i * 7} ${STREETS[i % 9]}, Liverpool, L${4 + i} ${d.slice(5, 6)}XY`,
    dob: `${1980 + (hash(k) % 20)}-${pad(1 + (i % 12))}-${pad(3 + i * 2)}`,
    ni: `QQ ${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, 6)} C`,
    start: `${2018 + (i % 7)}-${pad(1 + ((i * 5) % 12))}-01`,
    ecName: ['Sarah', 'Emma', 'Claire', 'Paul', 'Jean', 'Lisa', 'Karen', 'Mike', 'Anna'][i % 9] + ' ' + last,
    ecRel: ['Wife', 'Partner', 'Mum', 'Dad', 'Mum', 'Wife', 'Sister', 'Brother', 'Partner'][i % 9],
    ecPhone: '07700 9' + d.slice(6, 11),
    bank: name,
    sort: `${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4, 6)}`,
    accno: d.slice(6, 14),
    allow: 28,
    cost: 22,
    chg: 50,
    ot: 1.5,
    callout: 60,
    hours: 40,
    reg: `DK${70 + i} ${REGS[i % 9]}`,
    veh: VEH[i % 9],
    mot: inDays(20 + i * 37),
    svc: inDays(60 + i * 23),
    tax: inDays(90 + i * 29),
    ins: inDays(150),
    tracker: 'RAM-' + d.slice(0, 6),
    fuel: '**** ' + d.slice(10, 14),
    vdocs: [
      { name: 'V5C logbook.pdf', at: at(-300), exp: '', eng: null },
      { name: 'MOT certificate.pdf', at: at(-200), exp: '', eng: null },
    ],
    quals: [],
    kit: (
      [
        ['Multifunction tester', 40 + i * 22, true],
        ['Sound level meter', 200, i % 2 === 0],
        ['Combination ladder', 120 + i * 9, true],
        ['Step ladder, 6 tread', 120 + i * 9, true],
        ['Smoke and heat test kit', null, i % 3 !== 2],
        ['First aid kit', 90, true],
        ['Fire extinguisher, 2kg powder', 260 - i * 20, true],
        ['Lone worker device', null, true],
      ] as [string, number | null, boolean][]
    ).map(([n, dd, on]) => ({
      name: n,
      due: dd == null ? '' : inDays(dd),
      on,
      show: true,
      po: '',
      serial: '',
      files: [],
    })),
    perm: {
      po: true,
      poLimit: [250, 250, 150, 150, 150, 150, 250, 150, 150][i % 9],
      values: false,
      assets: true,
      nosig: false,
      leave: true,
      diaries: false,
      quotes: false,
      stock: true,
      poNoLimit: true,
    },
    role: 'Engineer',
    login: true,
  };
  ENGS.push({ k, name, c, x, hist: [] });
  ENG.push({ k, name, c, sub: false, lim: -1 });
  VANSTOCK[k] = [];
  return k;
}
export const deleteEng = (k: string) =>
  ENGS.splice(
    ENGS.findIndex((e) => e.k === k),
    1,
  );

/** Booked visits on days the engineer is off (lvClash, lvClashNote). */
const DONE = ['Completed', 'Cancelled', 'Aborted'];
export const visitDay = (v: Visit) => ymd(new Date(v.d));
export const lvClash = (e: Engineer, from: string, to: string) =>
  e.hist
    .filter((v) => {
      const k = visitDay(v);
      return k >= from && k <= to && !DONE.includes(v.outcome);
    })
    .sort((a, b) => visitDay(a).localeCompare(visitDay(b)));
export function lvClashNote(e: Engineer) {
  const days = new Set(ABSL.filter((a) => a.eng === e.k && a.date >= ymd(NOW)).map((a) => a.date));
  if (!days.size) return [];
  return e.hist
    .filter((v) => days.has(visitDay(v)) && !DONE.includes(v.outcome))
    .sort((a, b) => visitDay(a).localeCompare(visitDay(b)));
}
