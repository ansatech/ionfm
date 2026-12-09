/**
 * The prototype's sample assets (ion-group-jobs.html, allAssets) as it renders them, with what the
 * asset screens derive from them: open job, documents, jobs and photos. Stage 1 shows the
 * prototype's screens; real assets come with the API.
 */
import raw from './assetSample.json';

export type Cond = 'Good' | 'Fair' | 'Poor' | 'Replace';
export type Chip = { l: string; c: string; bg: string; ink: string };
/** Photos are the prototype's generated placeholders: a gradient between two colours. */
export type AssetMedia = { kind: 'image' | 'video'; c: string[]; job: number | null; at: string | null };
export type AssetHistory = { date: string; job: number; eng: string; result: string; notes: string; media: number };
/** A job on the asset: a real job (title, chip) or a past service from the history (hist). */
export type AssetJobRow = {
  no: number;
  d: string;
  title?: string;
  sub?: string;
  chip?: Chip;
  open?: boolean;
  hist?: number;
};
export type AssetDoc = { name: string; tag: string; at: string; by: string; eng: boolean };
export type Asset = {
  id: string;
  no: string;
  name: string;
  type: string;
  cat: string;
  loc: string;
  freq: string;
  last: string;
  next: string;
  repl: string;
  inst: string | null;
  warr: string | null;
  cond: Cond;
  make: string;
  model: string;
  serial: string;
  desc: string;
  parts: { n: string; q: number }[];
  added: string | null;
  client: string;
  site: string;
  siteLabel: string;
  history: AssetHistory[];
  media: AssetMedia[];
  openJob: { no: number; auto: boolean; when: string } | null;
  covered: boolean;
  rows: AssetJobRow[];
  notes: { no: number; t: string }[];
  docs: AssetDoc[];
};

const data = raw as unknown as { clients: string[]; invoiced: Chip; assets: Asset[] };

export const ASSETS: Asset[] = data.assets;
export const ASSET_CLIENTS: string[] = data.clients;
/** Status chip for a past service's job. */
export const INVOICED_CHIP: Chip = data.invoiced;

/** The prototype's fixed "now", so overdue and due-soon figures match it. */
export const SAMPLE_NOW = new Date('2026-11-02T09:15:00');
export const DAY = 864e5;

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
export const FREQS = ['Weekly', 'Monthly', 'Quarterly', '6-monthly', 'Annual', '5-yearly'];

/** Condition colours: dot, background, text. */
export const CONDC: Record<Cond, [string, string, string]> = {
  Good: ['#2E9A5B', '#E3F4EA', '#1C6B3D'],
  Fair: ['#E39B2D', '#FFF2DD', '#8A5208'],
  Poor: ['#E0703A', '#FDEBDF', '#9A4314'],
  Replace: ['#D64545', '#FCEBEA', '#A92F2F'],
};

/** A sample date ('2026-05-08') as a local-midnight Date. */
export const D = (s: string) => new Date(s + 'T00:00:00');
/** dd/mm/yy, as the prototype's dmy. */
export const dmy = (s: string | Date) => {
  const d = typeof s === 'string' ? D(s) : s;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
};
/** Whole days from now to a sample date (negative when past). */
export const daysTo = (s: string) => Math.round((+D(s) - +SAMPLE_NOW) / DAY);

export const inWarr = (a: Asset) => !!a.warr && D(a.warr) >= SAMPLE_NOW;
export const lastFailed = (a: Asset) => !!a.history[0] && a.history[0].result !== 'Pass';

/** The prototype's placeholder photo (waPhoto) for a colour pair. */
export function photoSrc(c: string[]): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs><rect width="480" height="360" fill="url(#g)"/><rect x="40" y="70" width="170" height="220" rx="6" fill="#ffffff" opacity=".18"/><rect x="250" y="120" width="190" height="120" rx="6" fill="#000000" opacity=".12"/><circle cx="380" cy="80" r="26" fill="#ffffff" opacity=".25"/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/** The asset's main photo: its newest one, as in the prototype. */
export const assetPhoto = (a: Asset) => {
  const m = a.media[a.media.length - 1];
  return m ? photoSrc(m.c) : null;
};

export const findAsset = (id: string | undefined) => ASSETS.find((a) => a.id === id);

/** The prototype's asset address for its QR label. */
export const assetUrl = (a: Asset) => `https://jobs.ionfm.co.uk/a/${a.no || a.id}`;

/** Every client's sites (the prototype's sitesOf), for the Add asset form. */
export const CLIENT_SITES = (raw as unknown as { clientSites: Record<string, { v: string; l: string; sub: string }[]> })
  .clientSites;
