import { D, DAY, SAMPLE_NOW, daysTo, dmy, photoSrc, type Asset } from './assetSample';

/** Plain-text version of AjTag, for the spreadsheet export. */
export function ajText(a: Asset): string[] {
  const j = a.openJob;
  if (j) return [`Job ${j.no}`, j.auto ? 'Auto, ' + j.when.toLowerCase().replace('po', 'PO') : j.when];
  const d = daysTo(a.next);
  if (d < 0) return ['No job booked'];
  if (d <= 30) {
    const at = new Date(+D(a.next) - 14 * DAY);
    return ['No job yet', at > SAMPLE_NOW ? 'Auto-logs ' + dmy(at) : 'Log one now'];
  }
  return [];
}

/** A photo or video on the asset. */
export type Photo = { src: string; kind: 'image' | 'video'; job: number | null; at: string | null; by?: string };

/** The asset's photos and videos, newest first. */
export const photosOf = (a: Asset): Photo[] =>
  a.media
    .slice()
    .reverse()
    .map((m) => ({ src: photoSrc(m.c), kind: m.kind, job: m.job, at: m.at }));
