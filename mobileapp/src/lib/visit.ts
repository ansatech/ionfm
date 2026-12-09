import { minsBetween, todayYmd } from './format';
import type { JobAsset, Visit } from './types';

export type VState = 'booked' | 'travel' | 'onsite' | 'done';

export const vState = (v: Visit): VState =>
  v.leftAt ? 'done' : v.arrivedAt ? 'onsite' : v.travelStartedAt ? 'travel' : 'booked';

export const travelMins = (v: Visit) => (v.travelStartedAt ? minsBetween(v.travelStartedAt, v.arrivedAt) : 0);
export const onsiteMins = (v: Visit) => (v.arrivedAt ? minsBetween(v.arrivedAt, v.leftAt) : 0);

export const isToday = (v: Visit) => v.date === todayYmd();
export const isQuote = (v: Visit) => v.job.type === 'QUOTE';

export function addressOf(v: Visit) {
  const s = v.job.site;
  return [s.name, s.address, s.postcode].filter(Boolean).join(', ');
}
export const mapsUrl = (v: Visit) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addressOf(v))}`;

/** Assets this engineer should do: unassigned ones and their own (prototype jAssetsMine). */
export function myAssets(v: Visit, engineerId: number | null): JobAsset[] {
  return (v.job.jobAssets || [])
    .filter((a) => !a.assignedEngineerId || a.assignedEngineerId === engineerId)
    .slice()
    .sort((a, b) => new Date(a.asset.nextServiceDue || 0).getTime() - new Date(b.asset.nextServiceDue || 0).getTime());
}

export const formDone = (a: JobAsset) => a.formStatus === 'DONE' || a.formStatus === 'REMEDIALS';
export const formFailed = (a: JobAsset) =>
  a.formStatus === 'REMEDIALS' || (a.formDataJson?.res || a.formDataJson?.answers || []).some((r) => r === 'Fail' || r === 'No');

export function contactsOf(v: Visit) {
  const s = v.job.site;
  const out: { name: string; kind: string; phone?: string | null }[] = [];
  if (s.contactName || s.contactPhone) out.push({ name: s.contactName || 'Site contact', kind: 'Site', phone: s.contactPhone });
  if (v.job.client.phone) out.push({ name: v.job.client.name, kind: 'Client', phone: v.job.client.phone });
  return out;
}

/** The visit that is travelling or on site today, other than this one. */
export function activeOther(visits: Visit[], v: Visit) {
  return visits.find((o) => o.id !== v.id && isToday(o) && (vState(o) === 'travel' || vState(o) === 'onsite'));
}
