import type { CostLine, VatCode } from '../costs/costApi';

export const TERMS = ['7 days', '14 days', '30 days', '30 days end of month', '60 days'];

/** Due date for terms like "30 days" or "30 days end of month" (the prototype's dueFrom). */
export function dueFrom(from: Date, terms: string) {
  const days = Number.parseInt(terms, 10) || 30;
  const d = new Date(from.getTime() + days * 86_400_000);
  return /end of month/i.test(terms) ? new Date(d.getFullYear(), d.getMonth() + 1, 0) : d;
}

export type PreviewLine = { key: string; description: string; qty: number; unitPrice: number; vatCode: VatCode };

const groupLabel = (kind: string) =>
  kind === 'quote' ? 'Works as quoted' : ['time', 'labour', 'sub'].includes(kind) ? 'Labour' : 'Materials and parts';

/** The lines the API will put on the invoice (same rules as InvoicesService.createFromJob). */
export function previewLines(lines: CostLine[], summarise: boolean): PreviewLine[] {
  const billable = lines.filter((l) => l.billable && l.qty * l.unitSell !== 0);
  if (!summarise)
    return billable.map((l) => ({
      key: String(l.id),
      description: l.description,
      qty: l.qty,
      unitPrice: l.unitSell,
      vatCode: l.vatCode,
    }));
  const byKey = new Map<string, PreviewLine>();
  for (const l of billable) {
    const label = groupLabel(l.kind);
    const key = `${label}|${l.vatCode}`;
    const row = byKey.get(key) ?? { key, description: label, qty: 1, unitPrice: 0, vatCode: l.vatCode };
    row.unitPrice = Number((row.unitPrice + l.qty * l.unitSell).toFixed(2));
    byKey.set(key, row);
  }
  return [...byKey.values()];
}

export function totalsOf(lines: { qty: number; unitPrice: number; vatCode: VatCode }[]) {
  const net = lines.reduce((a, l) => a + l.qty * l.unitPrice, 0);
  const vat = lines.filter((l) => l.vatCode === 'std').reduce((a, l) => a + l.qty * l.unitPrice, 0) * 0.2;
  return { net, vat, total: net + vat, hasDrc: lines.some((l) => l.vatCode === 'drc') };
}
