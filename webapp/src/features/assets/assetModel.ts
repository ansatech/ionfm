/**
 * Assets as the screens use them (the prototype's asset object), built from the API's SiteAsset, with
 * the prototype's fixed lists: asset types, conditions, service intervals and condition colours.
 */
import type { JobStatus } from '../../types/api';
import { catOfType } from '../forms/buildCert';

export type Cond = 'Good' | 'Fair' | 'Poor' | 'Replace';

export const ATYPES = [
  'Fire alarm panel',
  'Smoke detectors',
  'Emergency lighting',
  'Fire extinguishers',
  'Fire doors',
  'Roller shutter',
  'Industrial door',
  'Automatic gate',
  'Power-operated door',
  'Intruder alarm',
  'CCTV system',
  'Access control',
  'AOV',
  'Portable appliances',
];
export const CONDS: Cond[] = ['Good', 'Fair', 'Poor', 'Replace'];

/** Service intervals and their length in days (the API keeps the days). */
export const FREQ_DAYS: [string, number][] = [
  ['Weekly', 7],
  ['Monthly', 30],
  ['Quarterly', 91],
  ['6-monthly', 182],
  ['Annual', 365],
  ['5-yearly', 1826],
];
export const FREQS = FREQ_DAYS.map(([l]) => l);
export const freqDays = (label: string) => FREQ_DAYS.find(([l]) => l === label)?.[1] ?? 182;
/** The interval closest to a number of days. */
export const freqLabel = (days: number) =>
  FREQ_DAYS.reduce((b, f) => (Math.abs(f[1] - days) < Math.abs(b[1] - days) ? f : b))[0];

/** Condition colours: dot, background, text. */
export const CONDC: Record<Cond, [string, string, string]> = {
  Good: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  Fair: ['#E39B2D', '#FFF2DD', '#8A5208'],
  Poor: ['#E0703A', '#FDEBDF', '#9A4314'],
  Replace: ['#D64545', '#FCEBEA', '#A92F2F'],
};
export const isCond = (c: string | null | undefined): c is Cond => CONDS.includes(c as Cond);

/* ---------- API shapes ---------- */

export type AssetSite = {
  id: number;
  name: string;
  address: string | null;
  postcode: string | null;
  clientId: number;
  client: { id: number; name: string };
};

/** GET /assets row. */
export type AssetApi = {
  id: number;
  siteId: number;
  assetTag: string;
  name: string;
  /** The asset type, e.g. "Fire alarm panel". */
  category: string;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  location: string | null;
  status: string;
  condition: string | null;
  warrantyUntil: string | null;
  installDate: string | null;
  ppmIntervalDays: number;
  lastServiceAt: string | null;
  nextServiceDue: string | null;
  description: string | null;
  replaceBy: string | null;
  createdAt: string;
  site: AssetSite;
  parts: { n: string; q: number }[];
  mainPhotoId: number | null;
  photoCount: number;
  frequency: string;
  formsDone: number;
  lastResult: {
    at: string;
    jobNumber: number;
    by: string | null;
    result: 'Pass' | 'Fail';
    notes: string | null;
  } | null;
  openJob: { jobNumber: number; auto: boolean; awaitingPo: boolean; bookedOn: string | null } | null;
};

export type AssetPhotoApi = {
  id: number;
  name: string;
  mimeType: string | null;
  uploadedBy: string;
  createdAt: string;
};

/** A finished service in the asset's history. */
export type AssetHistoryApi = {
  /** The JobAsset id, for the certificate. */
  id: number;
  at: string;
  jobNumber: number;
  by: string | null;
  result: 'Pass' | 'Fail';
  notes: string | null;
  condition: string | null;
};

export type AssetJobApi = {
  jobNumber: number;
  name: string;
  description: string | null;
  status: JobStatus;
  subStatus: string | null;
  type: string;
  autoLogged: boolean;
  date: string;
};

/** GET /assets/:id. */
export type AssetDetailApi = AssetApi & {
  history: AssetHistoryApi[];
  jobs: AssetJobApi[];
  notes: { jobNumber: number; text: string }[];
  photos: AssetPhotoApi[];
};

/* ---------- the screens' asset ---------- */

export type Asset = {
  id: number;
  no: string;
  name: string;
  type: string;
  cat: string;
  loc: string;
  freq: string;
  last: Date | null;
  next: Date | null;
  repl: Date | null;
  inst: Date | null;
  warr: Date | null;
  cond: Cond;
  make: string;
  model: string;
  serial: string;
  desc: string;
  parts: { n: string; q: number }[];
  client: { id: number; name: string };
  site: AssetSite;
  lastResult: { at: Date; job: number; eng: string; result: 'Pass' | 'Fail'; notes: string } | null;
  /** The open job covering the asset, and when it is booked. */
  openJob: { no: number; auto: boolean; when: string } | null;
  photo: string | null;
  formsDone: number;
};

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api';
/** The file behind an asset photo, as an image source. */
export const photoUrl = (assetId: number, docId: number) => `${API_BASE}/assets/${assetId}/photos/${docId}`;

/** An ISO date as a Date, or null. */
export const D = (s: string | null | undefined) => (s ? new Date(s) : null);

export function toAsset(a: AssetApi): Asset {
  const j = a.openJob;
  return {
    id: a.id,
    no: a.assetTag,
    name: a.name,
    type: a.category,
    cat: catOfType(a.category),
    loc: a.location ?? '',
    freq: a.frequency || freqLabel(a.ppmIntervalDays),
    last: D(a.lastServiceAt) ?? D(a.lastResult?.at),
    next: D(a.nextServiceDue),
    repl: D(a.replaceBy),
    inst: D(a.installDate),
    warr: D(a.warrantyUntil),
    cond: isCond(a.condition) ? a.condition : 'Good',
    make: a.manufacturer ?? '',
    model: a.model ?? '',
    serial: a.serialNumber ?? '',
    desc: a.description ?? '',
    parts: a.parts,
    client: a.site.client,
    site: a.site,
    lastResult: a.lastResult
      ? {
          at: new Date(a.lastResult.at),
          job: a.lastResult.jobNumber,
          eng: a.lastResult.by ?? '',
          result: a.lastResult.result,
          notes: a.lastResult.notes ?? '',
        }
      : null,
    openJob: j
      ? {
          no: j.jobNumber,
          auto: j.auto,
          when: j.bookedOn ? 'Booked ' + dmy(D(j.bookedOn)) : j.awaitingPo ? 'Awaiting PO' : 'Not booked yet',
        }
      : null,
    photo: a.mainPhotoId ? photoUrl(a.id, a.mainPhotoId) : null,
    formsDone: a.formsDone,
  };
}

/* ---------- dates ---------- */

export const DAY = 864e5;
const p2 = (n: number) => String(n).padStart(2, '0');
/** dd/mm/yy, as the prototype's dmy; empty for no date. */
export const dmy = (d: Date | null | undefined) =>
  d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}` : '';
/** 'YYYY-MM-DD' in local time, for date fields. */
export const ymd = (d: Date | null | undefined) =>
  d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : '';
/** Whole days from now to a date (negative when past). */
export const daysTo = (d: Date) => Math.round((+d - Date.now()) / DAY);

export const inWarr = (a: Asset) => !!a.warr && a.warr >= new Date();
export const lastFailed = (a: Asset) => a.lastResult?.result === 'Fail';
export const isOverdue = (a: Asset) => !!a.next && a.next < new Date();

/** The address an asset's QR label opens. */
export const assetUrl = (a: Pick<Asset, 'no'>) => `${window.location.origin}/a/${encodeURIComponent(a.no)}`;
