/**
 * Asset types and service categories, as the web app's assetModel and the prototype's CAT2ATYPE.
 * SiteAsset.category holds the asset type (e.g. "Fire alarm panel"); older records may hold a
 * category name instead (e.g. "Fire alarm"), which maps to itself.
 */
export const CAT2ATYPE: Record<string, string[]> = {
  'Fire alarm': ['Fire alarm panel', 'Smoke detectors'],
  'Emergency lighting': ['Emergency lighting'],
  'Fire extinguishers': ['Fire extinguishers'],
  'Fire doors': ['Fire doors'],
  'Roller shutters': ['Roller shutter'],
  'Industrial doors': ['Industrial door'],
  'Automatic gates': ['Automatic gate'],
  'Power-operated doors': ['Power-operated door'],
  'Intruder alarm': ['Intruder alarm'],
  CCTV: ['CCTV system'],
  'PAT testing': ['Portable appliances'],
  'Access control': ['Access control'],
  AOVs: ['AOV'],
};

/** The service category an asset type belongs to. */
export const catOfType = (t: string) => Object.entries(CAT2ATYPE).find(([, l]) => l.includes(t))?.[0] ?? t;

/** Service intervals offered for an asset, in days. */
export const FREQ_DAYS: [string, number][] = [
  ['Weekly', 7],
  ['Monthly', 30],
  ['Quarterly', 91],
  ['6-monthly', 182],
  ['Annual', 365],
  ['5-yearly', 1826],
];

/** The interval label closest to a number of days. */
export function freqLabel(days: number): string {
  let best = FREQ_DAYS[0];
  for (const f of FREQ_DAYS) if (Math.abs(f[1] - days) < Math.abs(best[1] - days)) best = f;
  return best[0];
}

/** Job statuses that count as open (the web app's OPEN_STATUSES). */
export const OPEN_STATUSES = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'] as const;

/** A finished asset form's result: Fail when marked failed or with remedials. */
export function formResult(formStatus: string | null | undefined, data?: unknown): 'Pass' | 'Fail' {
  if (formStatus && /fail|remedial/i.test(formStatus)) return 'Fail';
  const d = data as { res?: unknown; answers?: unknown } | null | undefined;
  const res = Array.isArray(d?.res) ? d.res : Array.isArray(d?.answers) ? d.answers : [];
  return res.includes('Fail') ? 'Fail' : 'Pass';
}

export const DAY = 86_400_000;
/** PPM jobs are logged this long before the service is due. */
export const PPM_LEAD_DAYS = 14;
