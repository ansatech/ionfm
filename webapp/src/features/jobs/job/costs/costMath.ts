import type { CostLine, VatCode } from './costApi';

export const VAT_SHORT: Record<VatCode, string> = { std: '20%', drc: 'DRC', zero: '0%' };
export const VAT_LONG: Record<VatCode, string> = {
  std: '20% VAT',
  drc: 'Domestic reverse charge',
  zero: 'No VAT',
};

/** Groups in the costs table, from the prototype's CGRP. */
export const COST_GROUPS: [string, string[]][] = [
  ['Quoted works', ['quote']],
  ['Labour', ['time', 'labour', 'sub']],
  ['Materials', ['item', 'oneoff', 'app', 'po', 'van']],
];

const KIND_TAG: Record<string, string> = {
  quote: 'Quote',
  time: 'Engineer app',
  van: 'Van stock',
  sub: 'Subcontractor',
  app: 'App',
  po: 'Purchase order',
  labour: 'Rate card',
  oneoff: 'One-off',
  item: 'Item',
};
export const kindTag = (kind: string) => KIND_TAG[kind] ?? 'Other';

export const lineCost = (l: CostLine) => (l.qty || 0) * (l.unitCost || 0);
export const lineSell = (l: CostLine) => (l.qty || 0) * (l.unitSell || 0);

/** Markup implied by cost and sell; null when there is no cost (lineMk). */
export const markupOf = (cost: number, sell: number) => (cost > 0 ? Math.round((sell / cost - 1) * 1000) / 10 : null);
/** Margin on the sell price, one decimal (marginOf). */
export const marginOf = (cost: number, sell: number) => (sell > 0 ? Math.round(((sell - cost) / sell) * 1000) / 10 : 0);
export const sellFrom = (cost: number, markup: number) => Number((cost * (1 + markup / 100)).toFixed(2));
export const marginClass = (v: number) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');

/** Parses "£1,250.50" style input; NaN when not a number. */
export const parseNum = (s: string) => Number.parseFloat(s.replace(/[,£%\s]/g, ''));

export const money2 = (v: number) => v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export type CostGroup = { name: string; lines: CostLine[]; billable: boolean };

/** Billable lines by group, then every non-billable line. Empty groups are left out. */
export function groupLines(lines: CostLine[]): CostGroup[] {
  const groups: CostGroup[] = COST_GROUPS.map(([name, kinds]) => ({
    name,
    billable: true,
    lines: lines.filter((l) => l.billable && kinds.includes(l.kind)),
  }));
  const known = COST_GROUPS.flatMap(([, k]) => k);
  const other = lines.filter((l) => l.billable && !known.includes(l.kind));
  if (other.length) groups.push({ name: 'Other', billable: true, lines: other });
  groups.push({ name: 'Non-billable', billable: false, lines: lines.filter((l) => !l.billable) });
  return groups.filter((g) => g.lines.length);
}

export function invoiceTotals(lines: CostLine[]) {
  const billable = lines.filter((l) => l.billable);
  const net = billable.reduce((a, l) => a + lineSell(l), 0);
  const vat = billable.filter((l) => l.vatCode === 'std').reduce((a, l) => a + lineSell(l), 0) * 0.2;
  const codes = [...new Set(billable.map((l) => l.vatCode))];
  return { net, vat, total: net + vat, hasDrc: codes.includes('drc'), vatCode: codes.length === 1 ? codes[0] : null };
}
