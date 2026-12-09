import { autoLogAt } from './AssetBits';
import { daysTo, dmy, type Asset } from './assetModel';

/** Plain-text version of AjTag, for the spreadsheet export. */
export function ajText(a: Asset): string[] {
  const j = a.openJob;
  if (j) return [`Job ${j.no}`, j.auto ? 'Auto, ' + j.when.toLowerCase().replace('po', 'PO') : j.when];
  if (!a.next) return [];
  const d = daysTo(a.next);
  if (d < 0) return ['No job booked'];
  if (d <= 30) {
    const at = autoLogAt(a)!;
    return ['No job yet', at > new Date() ? 'Auto-logs ' + dmy(at) : 'Log one now'];
  }
  return [];
}
