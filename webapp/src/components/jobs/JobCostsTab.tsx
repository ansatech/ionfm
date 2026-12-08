import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Check,
  ChevronDown,
  ClipboardList,
  Eye,
  FileText,
  List,
  ListOrdered,
  Mail,
  MoreHorizontal,
  Plus,
  Receipt,
  Search,
  User,
  X,
} from 'lucide-react';
import { api, type Job, type JobCostLine } from '../../lib/api';
import { formatGBP } from '../../lib/constants';
import { Avatar, Dropdown } from '../ui';

export interface StockOpt {
  id: number;
  sku: string;
  name: string;
  qty: number;
  unitCost: number;
  location?: string;
  engineerId?: number | null;
}

interface SupplierRow {
  id: number;
  name: string;
  catalogueJson?: { code?: string; name: string; unitCost: number }[] | null;
}

type AddTab = '' | 'labour' | 'items' | 'cat' | 'van' | 'oneoff';
type GroupKey = 'Quoted works' | 'Labour' | 'Materials' | 'Non-billable';

const LABOUR_RATES: { k: string; d: string; sub: string; cost: number; mk: number | ''; sell: number }[] = [
  { k: 'l0', d: 'First hour, standard area', sub: 'Standard rate', cost: 0, mk: '', sell: 95 },
  { k: 'l1', d: 'First hour, outer area', sub: 'Standard rate', cost: 0, mk: '', sell: 120 },
  { k: 'l2', d: 'Additional half hour', sub: 'Standard rate', cost: 0, mk: '', sell: 42.5 },
  { k: 'l3', d: 'Out of hours, first hour', sub: 'Standard rate', cost: 0, mk: '', sell: 140 },
  { k: 'l4', d: 'Out of hours, additional half hour', sub: 'Standard rate', cost: 0, mk: '', sell: 62.5 },
  { k: 'l5', d: 'Weekend, first hour', sub: 'Standard rate', cost: 0, mk: '', sell: 150 },
  { k: 'l6', d: 'Emergency call-out fee', sub: 'Standard rate', cost: 0, mk: '', sell: 120 },
  { k: 'l7', d: 'Travel, per hour', sub: 'Standard rate', cost: 0, mk: '', sell: 55 },
];

const SAVED_ITEMS = [
  { k: 'i0', d: 'Waste disposal, per load', sub: 'WASTE', cost: 45, mk: 20, sell: 54 },
  { k: 'i1', d: 'Access tower hire, per day', sub: 'TOWER', cost: 65, mk: 25, sell: 81.25 },
  { k: 'i2', d: 'Fixings and consumables', sub: 'FIXC', cost: 8, mk: 50, sell: 12 },
  { k: 'i3', d: 'Parking and congestion charge', sub: 'PARK', cost: 15, mk: 0, sell: 15 },
];

const VATS: Record<string, string> = { std: '20%', drc: 'DRC', zero: '0%' };
const VATC: Record<string, string> = { std: '20% VAT', drc: 'Domestic reverse charge', zero: 'No VAT' };

const f2 = (v: number) =>
  Number(v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const marginOf = (cost: number, sell: number) =>
  sell > 0 ? Math.round(((sell - cost) / sell) * 1000) / 10 : 0;

function isNonBillable(l: JobCostLine): boolean {
  return l.kind === 'nonbillable';
}

function groupOf(l: JobCostLine): GroupKey {
  if (isNonBillable(l)) return 'Non-billable';
  if (l.kind === 'quote') return 'Quoted works';
  if (
    l.kind === 'labour' ||
    l.kind === 'time' ||
    l.kind === 'sub' ||
    l.engineerId != null ||
    /travel|time on site|labour|hour|call-out|weekend/i.test(l.description)
  ) {
    return 'Labour';
  }
  return 'Materials';
}

function sourceTag(l: JobCostLine): { label: string; cls: string } {
  if (l.stockItemId) return { label: 'Van stock', cls: 'van' };
  if (l.engineerId != null || /travel and time on site/i.test(l.description))
    return { label: 'Engineer app', cls: 'app' };
  if (/^PO[-\s]?\d+/i.test(l.description)) return { label: 'PO', cls: 'po' };
  if (l.kind === 'quote') return { label: 'Quote', cls: 'quote' };
  if (l.kind === 'labour' || /first hour|half hour|call-out|travel, per hour/i.test(l.description))
    return { label: 'Rate card', cls: 'labour' };
  return { label: l.addedBy && l.addedBy !== 'Office' ? 'App' : 'Saved item', cls: '' };
}

function fmtMins(m: number) {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h > 0 ? `${h}h ${r}m` : `${r}m`;
}

export function JobCostsTab({
  job,
  stockItems,
  onReload,
  onRequestPo,
  onRaiseInvoice,
  onPreviewAtt,
  onPreviewQuote,
  onSendQuote,
  quoteDesc,
  onChangeQuoteDesc,
  quoteIntNote,
  onChangeQuoteIntNote,
  onCustomAddLine,
  onCustomPatchLine,
  onCustomDeleteLine,
  onCustomReorderLines,
}: {
  job: Job;
  stockItems: StockOpt[];
  onReload: () => Promise<void> | void;
  onRequestPo: () => void;
  onRaiseInvoice: () => void;
  onPreviewAtt: (att: { filename: string; mimeType: string; dataUrl: string }) => void;
  onPreviewQuote?: () => void;
  onSendQuote?: () => void;
  quoteDesc?: string;
  onChangeQuoteDesc?: (v: string) => void;
  quoteIntNote?: string;
  onChangeQuoteIntNote?: (v: string) => void;
  onCustomAddLine?: (line: {
    description: string;
    qty: number;
    unitCost: number;
    markupPct: number;
    unitSell: number;
    stockItemId?: number;
  }) => Promise<void> | void;
  onCustomPatchLine?: (lineId: number, body: Record<string, unknown>) => Promise<void> | void;
  onCustomDeleteLine?: (line: JobCostLine) => Promise<void> | void;
  onCustomReorderLines?: (lineIds: number[]) => Promise<void> | void;
}) {
  const [addTab, setAddTab] = useState<AddTab>('');
  const [q, setQ] = useState('');
  const [supFilter, setSupFilter] = useState('');
  const [vanEngFilter, setVanEngFilter] = useState('');
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [editAdd, setEditAdd] = useState<Record<string, { cost: string; mk: string; sell: string }>>({});

  // Custom rate / saved item quick-add inside panel
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [customRates, setCustomRates] = useState<typeof LABOUR_RATES>([]);
  const [customSaved, setCustomSaved] = useState<typeof SAVED_ITEMS>([]);

  // One-off inline form
  const [oneDesc, setOneDesc] = useState('');
  const [oneQty, setOneQty] = useState('1');
  const [oneCost, setOneCost] = useState('0');
  const [oneMk, setOneMk] = useState('20');
  const [oneSell, setOneSell] = useState('0');

  // Table selection & menus
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [openVatId, setOpenVatId] = useState<number | 'all' | null>(null);
  const [openMoreId, setOpenMoreId] = useState<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);

  // Local inline edits per line (keyed by line id)
  const [drafts, setDrafts] = useState<
    Record<number, { description: string; qty: string; unitCost: string; markupPct: string; unitSell: string }>
  >({});

  const lines = useMemo(
    () => (job.costLines || []).filter((l) => l.kind !== 'heading' && l.kind !== 'text'),
    [job.costLines],
  );

  // Reset drafts whenever server lines refresh
  useEffect(() => {
    const next: typeof drafts = {};
    lines.forEach((l) => {
      next[l.id] = {
        description: l.description,
        qty: String(l.qty),
        unitCost: f2(l.unitCost),
        markupPct: String(Math.round(l.markupPct * 10) / 10),
        unitSell: f2(l.unitSell),
      };
    });
    setDrafts(next);
  }, [lines]);

  // Close menus on outside click
  useEffect(() => {
    if (openVatId === null && openMoreId === null) return;
    const off = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('.c4-menu, .vatb, .c4-circ')) return;
      setOpenVatId(null);
      setOpenMoreId(null);
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [openVatId, openMoreId]);

  useEffect(() => {
    if (addTab === 'cat' && suppliers.length === 0) {
      api<{ items?: SupplierRow[] } | SupplierRow[]>('/suppliers')
        .then((res) => setSuppliers(Array.isArray(res) ? res : res.items || []))
        .catch(() => {});
    }
  }, [addTab, suppliers.length]);

  async function addLine(payload: {
    description: string;
    qty: number;
    unitCost: number;
    markupPct: number;
    unitSell: number;
    stockItemId?: number;
  }) {
    if (onCustomAddLine) {
      await onCustomAddLine(payload);
      return;
    }
    await api(`/jobs/${job.id}/cost-lines`, {
      method: 'POST',
      body: JSON.stringify({
        kind: 'item',
        description: payload.description,
        qty: payload.qty,
        unitCost: payload.unitCost,
        markupPct: payload.markupPct,
        unitSell: payload.unitSell,
        vatCode: 'std',
        stockItemId: payload.stockItemId,
      }),
    });
    await onReload();
  }

  async function patchLine(lineId: number, body: Record<string, unknown>) {
    if (onCustomPatchLine) {
      await onCustomPatchLine(lineId, body);
      return;
    }
    await api(`/jobs/${job.id}/cost-lines/${lineId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    await onReload();
  }

  async function deleteLine(l: JobCostLine) {
    if (onCustomDeleteLine) {
      await onCustomDeleteLine(l);
      setSel((prev) => {
        const n = new Set(prev);
        n.delete(l.id);
        return n;
      });
      return;
    }
    const qs = l.stockItemId ? '?returnToVan=true' : '';
    await api(`/jobs/${job.id}/cost-lines/${l.id}${qs}`, { method: 'DELETE' });
    setSel((prev) => {
      const n = new Set(prev);
      n.delete(l.id);
      return n;
    });
    await onReload();
  }

  async function bulkAction(action: 'nb' | 'b' | 'del') {
    const ids = [...sel];
    for (const id of ids) {
      const line = lines.find((l) => l.id === id);
      if (!line) continue;
      if (action === 'del') {
        await deleteLine(line);
      } else {
        await patchLine(id, { kind: action === 'nb' ? 'nonbillable' : 'item' });
      }
    }
    setSel(new Set());
    if (!onCustomPatchLine && !onCustomDeleteLine) await onReload();
  }

  async function handleDrop(targetId: number) {
    if (dragId === null || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const ordered = [...lines];
    const fromIdx = ordered.findIndex((x) => x.id === dragId);
    const toIdx = ordered.findIndex((x) => x.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    setDragId(null);
    setOverId(null);
    if (onCustomReorderLines) {
      await onCustomReorderLines(ordered.map((x) => x.id));
      return;
    }
    await api(`/jobs/${job.id}/cost-lines/reorder`, {
      method: 'POST',
      body: JSON.stringify({ lineIds: ordered.map((x) => x.id) }),
    });
    await onReload();
  }

  // Group lines in prototype order
  const GROUP_ORDER: GroupKey[] = ['Quoted works', 'Labour', 'Materials', 'Non-billable'];
  const grouped = useMemo(() => {
    const map = new Map<GroupKey, JobCostLine[]>();
    GROUP_ORDER.forEach((g) => map.set(g, []));
    lines.forEach((l) => map.get(groupOf(l))!.push(l));
    return GROUP_ORDER.map((name) => ({ name, items: map.get(name)! })).filter((g) => g.items.length > 0);
  }, [lines]);

  // Summary totals
  const summaryRows = useMemo(
    () =>
      grouped.map(({ name, items }) => {
        const cost = items.reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitCost || 0), 0);
        const sell =
          name === 'Non-billable'
            ? 0
            : items.reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitSell || 0), 0);
        const profit = sell - cost;
        return { name, cost, sell, profit };
      }),
    [grouped],
  );

  const totalCost = summaryRows.reduce((s, r) => s + r.cost, 0);
  const totalSell = summaryRows.reduce((s, r) => s + r.sell, 0);
  const totalProfit = totalSell - totalCost;
  const billableLines = lines.filter((l) => !isNonBillable(l));
  const totalVat = billableLines
    .filter((l) => (l.vatCode || 'std') === 'std')
    .reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitSell || 0) * 0.2, 0);
  const hasDrc = billableLines.some((l) => l.vatCode === 'drc');
  const vatCodes = [...new Set(billableLines.map((l) => l.vatCode || 'std'))];
  const allVatCode = vatCodes.length === 1 ? vatCodes[0] : '';

  const allSelected = lines.length > 0 && lines.every((l) => sel.has(l.id));

  // Add panel items
  const addItems = useMemo(() => {
    const query = q.trim().toLowerCase();
    let list: { k: string; d: string; sub: string; cost: number; mk: number | ''; sell: number; stockItemId?: number }[] = [];
    if (addTab === 'labour') {
      list = [...LABOUR_RATES, ...customRates];
    } else if (addTab === 'items') {
      list = [...SAVED_ITEMS, ...customSaved];
    } else if (addTab === 'cat') {
      suppliers.forEach((sup) => {
        if (supFilter && sup.name !== supFilter) return;
        (sup.catalogueJson || []).forEach((it, idx) => {
          const cost = Number(it.unitCost || 0);
          list.push({
            k: `c_${sup.id}_${idx}`,
            d: it.name,
            sub: `${sup.name}${it.code ? `, ${it.code}` : ''}`,
            cost,
            mk: 20,
            sell: Number((cost * 1.2).toFixed(2)),
          });
        });
      });
    } else if (addTab === 'van') {
      stockItems
        .filter((s) => s.qty > 0 && (!vanEngFilter || String(s.engineerId || '') === vanEngFilter))
        .forEach((s) => {
          const cost = Number(s.unitCost || 0);
          list.push({
            k: `v_${s.id}`,
            d: s.name,
            sub: `${s.sku} · ${s.qty} on van${s.location ? ` (${s.location})` : ''}`,
            cost,
            mk: 25,
            sell: Number((cost * 1.25).toFixed(2)),
            stockItemId: s.id,
          });
        });
    }
    return list.filter((o) => !query || `${o.d} ${o.sub}`.toLowerCase().includes(query));
  }, [addTab, q, supFilter, vanEngFilter, suppliers, stockItems, customRates, customSaved]);

  const vanParts = lines.filter((l) => l.stockItemId != null);
  const pos = (job.purchaseOrders || []).filter((p) => p.status !== 'Cancelled');
  const visits = job.visits || [];
  const atts = job.attachments || [];

  return (
    <div className="space-y-4">
      <section className="ion-card cost4">
        <div className="njch">
          <div>
            <h2>{job.type === 'QUOTE' ? 'Quote costs' : 'Costs'}</h2>
            <p>
              {job.type === 'QUOTE'
                ? 'Add items, labour and rates. The billable lines are what the client sees on the quote.'
                : 'Engineer time, app materials and purchase orders are added for you.'}
            </p>
          </div>
          <div className="njbtns">
            {job.type === 'QUOTE' ? (
              <>
                <button type="button" className="c4-btn" onClick={onPreviewQuote || onRequestPo}>
                  <Eye />
                  Preview quote
                </button>
                <button type="button" className="c4-btn go" onClick={onSendQuote || onRaiseInvoice}>
                  <Mail />
                  Send quote
                </button>
              </>
            ) : (
              <>
                <button type="button" className="c4-btn" onClick={onRequestPo}>
                  <Mail />
                  Request PO
                </button>
                <button type="button" className="c4-btn go" onClick={onRaiseInvoice}>
                  <Receipt />
                  Create invoice
                </button>
              </>
            )}
          </div>
        </div>

        {/* Add to costs toolbar */}
        <div className="addbar">
          <span>Add to costs</span>
          <button
            type="button"
            className={addTab === 'labour' ? 'on' : ''}
            onClick={() => {
              setAddTab(addTab === 'labour' ? '' : 'labour');
              setQ('');
            }}
          >
            <User />
            Labour rates
          </button>
          <button
            type="button"
            className={addTab === 'items' ? 'on' : ''}
            onClick={() => {
              setAddTab(addTab === 'items' ? '' : 'items');
              setQ('');
            }}
          >
            <FileText />
            Saved items
          </button>
          <button
            type="button"
            className={addTab === 'cat' ? 'on' : ''}
            onClick={() => {
              setAddTab(addTab === 'cat' ? '' : 'cat');
              setQ('');
            }}
          >
            <ClipboardList />
            Catalogue
          </button>
          <button
            type="button"
            className={addTab === 'van' ? 'on' : ''}
            onClick={() => {
              setAddTab(addTab === 'van' ? '' : 'van');
              setQ('');
            }}
          >
            <Briefcase />
            Engineer vans
          </button>
          <button
            type="button"
            className={addTab === 'oneoff' ? 'on' : ''}
            onClick={() => setAddTab(addTab === 'oneoff' ? '' : 'oneoff')}
          >
            <Plus />
            One-off line
          </button>
        </div>

        {/* Inline Add Panel */}
        {addTab && addTab !== 'oneoff' && (
          <div className="addp">
            <div className="addph">
              <b>
                {addTab === 'labour'
                  ? 'Standard labour rates'
                  : addTab === 'items'
                    ? 'Saved items'
                    : addTab === 'cat'
                      ? 'Supplier catalogues'
                      : 'Engineer van stock'}
              </b>
              {addTab === 'cat' && (
                <Dropdown
                  size="sm"
                  className="w-[200px]"
                  value={supFilter}
                  placeholder="All suppliers"
                  options={[{ value: '', label: 'All suppliers' }, ...suppliers.map((s) => ({ value: s.name, label: s.name }))]}
                  onChange={setSupFilter}
                />
              )}
              {addTab === 'van' && (
                <Dropdown
                  size="sm"
                  className="w-[200px]"
                  value={vanEngFilter}
                  placeholder="All vans"
                  options={[
                    { value: '', label: 'All vans' },
                    ...[...new Map(stockItems.filter((s) => s.engineerId).map((s) => [s.engineerId, s.location || `Van #${s.engineerId}`])).entries()].map(
                      ([eid, loc]) => ({ value: String(eid), label: String(loc) }),
                    ),
                  ]}
                  onChange={setVanEngFilter}
                />
              )}
              <label className="fsearch">
                <Search />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" />
                {q && (
                  <button type="button" className="c4-circ" onClick={() => setQ('')} aria-label="Clear search">
                    <X />
                  </button>
                )}
              </label>
              <button type="button" className="c4-circ sm" onClick={() => setAddTab('')} aria-label="Close">
                <X />
              </button>
            </div>

            <div className="adt">
              <div className="adth">
                <span>Item</span>
                <span className="r">Qty</span>
                <span className="r">Unit cost</span>
                <span className="r">Markup</span>
                <span className="r">Unit sell</span>
                <span />
              </div>
              {addItems.length === 0 ? (
                <div className="text-xs text-[var(--muted)] p-4 text-center">Nothing matches.</div>
              ) : (
                addItems.map((o) => {
                  const qty = qtyMap[o.k] || 1;
                  const ed = editAdd[o.k] || {
                    cost: f2(o.cost),
                    mk: o.mk === '' ? '' : String(o.mk),
                    sell: f2(o.sell),
                  };
                  return (
                    <div className="adtr" key={o.k}>
                      <div className="adti">
                        <b>{o.d}</b>
                        {o.sub && <small>{o.sub}</small>}
                      </div>
                      <div className="stepr">
                        <button
                          type="button"
                          onClick={() => setQtyMap((p) => ({ ...p, [o.k]: Math.max(1, qty - 1) }))}
                          aria-label="Less"
                        >
                          −
                        </button>
                        <span className="num">{qty}</span>
                        <button
                          type="button"
                          onClick={() => setQtyMap((p) => ({ ...p, [o.k]: qty + 1 }))}
                          aria-label="More"
                        >
                          +
                        </button>
                      </div>
                      <label className="money sm">
                        £
                        <input
                          className="in num"
                          value={ed.cost}
                          inputMode="decimal"
                          onChange={(e) => {
                            const c = parseFloat(e.target.value) || 0;
                            const m = parseFloat(ed.mk);
                            setEditAdd((p) => ({
                              ...p,
                              [o.k]: {
                                ...ed,
                                cost: e.target.value,
                                sell: !Number.isNaN(m) ? f2(c * (1 + m / 100)) : ed.sell,
                              },
                            }));
                          }}
                        />
                      </label>
                      <label className="money sm pct">
                        <input
                          className="in num"
                          value={ed.mk}
                          placeholder="–"
                          inputMode="decimal"
                          onChange={(e) => {
                            const c = parseFloat(ed.cost) || 0;
                            const m = parseFloat(e.target.value);
                            setEditAdd((p) => ({
                              ...p,
                              [o.k]: {
                                ...ed,
                                mk: e.target.value,
                                sell: !Number.isNaN(m) ? f2(c * (1 + m / 100)) : ed.sell,
                              },
                            }));
                          }}
                        />
                        %
                      </label>
                      <label className="money sm">
                        £
                        <input
                          className="in num"
                          value={ed.sell}
                          inputMode="decimal"
                          onChange={(e) => {
                            const c = parseFloat(ed.cost) || 0;
                            const s = parseFloat(e.target.value) || 0;
                            setEditAdd((p) => ({
                              ...p,
                              [o.k]: {
                                ...ed,
                                sell: e.target.value,
                                mk: c > 0 ? String(Math.round(((s / c - 1) * 100) * 10) / 10) : ed.mk,
                              },
                            }));
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="c4-btn sm go"
                        onClick={() =>
                          addLine({
                            description: o.d,
                            qty,
                            unitCost: parseFloat(ed.cost) || 0,
                            markupPct: parseFloat(ed.mk) || 0,
                            unitSell: parseFloat(ed.sell) || 0,
                            stockItemId: o.stockItemId,
                          })
                        }
                      >
                        Add
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {(addTab === 'labour' || addTab === 'items') && (
              <div className="pkf">
                <input
                  className="in"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={addTab === 'labour' ? 'New labour rate' : 'New saved item'}
                />
                <label className="pkm">
                  £
                  <input
                    className="in num"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder={addTab === 'labour' ? 'Sell' : 'Cost'}
                    inputMode="decimal"
                  />
                </label>
                <button
                  type="button"
                  className="c4-btn sm"
                  onClick={() => {
                    if (!newName.trim()) return;
                    const p = parseFloat(newPrice) || 0;
                    if (addTab === 'labour') {
                      setCustomRates((r) => [
                        ...r,
                        { k: `cl${Date.now()}`, d: newName.trim(), sub: 'Custom rate', cost: 0, mk: '', sell: p },
                      ]);
                    } else {
                      setCustomSaved((r) => [
                        ...r,
                        {
                          k: `ci${Date.now()}`,
                          d: newName.trim(),
                          sub: 'Saved item',
                          cost: p,
                          mk: 20,
                          sell: Number((p * 1.2).toFixed(2)),
                        },
                      ]);
                    }
                    setNewName('');
                    setNewPrice('');
                  }}
                >
                  Save to list
                </button>
              </div>
            )}
          </div>
        )}

        {/* Inline One-Off Line Panel */}
        {addTab === 'oneoff' && (
          <form
            className="addp"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!oneDesc.trim()) return;
              await addLine({
                description: oneDesc.trim(),
                qty: Number(oneQty) || 1,
                unitCost: Number(oneCost) || 0,
                markupPct: Number(oneMk) || 0,
                unitSell: Number(oneSell) || 0,
              });
              setOneDesc('');
              setOneQty('1');
              setOneCost('0');
              setOneSell('0');
              setAddTab('');
            }}
          >
            <div className="addph">
              <b>One-off line</b>
              <button type="button" className="c4-circ sm" onClick={() => setAddTab('')} aria-label="Close">
                <X />
              </button>
            </div>
            <div className="pkf" style={{ marginTop: 0 }}>
              <input
                className="in"
                value={oneDesc}
                onChange={(e) => setOneDesc(e.target.value)}
                placeholder="Description..."
                required
              />
              <label className="pkm" style={{ width: 76 }}>
                Qty
                <input className="in num" value={oneQty} onChange={(e) => setOneQty(e.target.value)} inputMode="decimal" />
              </label>
              <label className="pkm">
                Cost £
                <input
                  className="in num"
                  value={oneCost}
                  onChange={(e) => {
                    const c = parseFloat(e.target.value) || 0;
                    const m = parseFloat(oneMk) || 0;
                    setOneCost(e.target.value);
                    setOneSell(f2(c * (1 + m / 100)));
                  }}
                  inputMode="decimal"
                />
              </label>
              <label className="pkm" style={{ width: 84 }}>
                <input
                  className="in num"
                  value={oneMk}
                  onChange={(e) => {
                    const c = parseFloat(oneCost) || 0;
                    const m = parseFloat(e.target.value) || 0;
                    setOneMk(e.target.value);
                    setOneSell(f2(c * (1 + m / 100)));
                  }}
                  inputMode="decimal"
                />
                %
              </label>
              <label className="pkm">
                Sell £
                <input
                  className="in num"
                  value={oneSell}
                  onChange={(e) => {
                    const c = parseFloat(oneCost) || 0;
                    const s = parseFloat(e.target.value) || 0;
                    setOneSell(e.target.value);
                    if (c > 0) setOneMk(String(Math.round(((s / c - 1) * 100) * 10) / 10));
                  }}
                  inputMode="decimal"
                />
              </label>
              <button type="submit" className="c4-btn sm go">
                Add line
              </button>
            </div>
          </form>
        )}

        {/* Bulk selection bar */}
        {sel.size > 0 && (
          <div className="lbulk">
            <span className="grow">{sel.size} selected</span>
            <button type="button" className="c4-btn sm" onClick={() => bulkAction('nb')}>
              Non-billable
            </button>
            <button type="button" className="c4-btn sm" onClick={() => bulkAction('b')}>
              Billable
            </button>
            <button type="button" className="c4-btn sm danger" onClick={() => bulkAction('del')}>
              <X />
              Remove
            </button>
          </div>
        )}

        {/* Main Costs Table */}
        <div className="tw">
          <table className="c4t">
            <colgroup>
              <col style={{ width: 44 }} />
              <col />
              <col style={{ width: 46 }} />
              <col style={{ width: 108 }} />
              <col style={{ width: 62 }} />
              <col style={{ width: 108 }} />
              <col style={{ width: 56 }} />
              <col style={{ width: 96 }} />
              <col style={{ width: 60 }} />
              <col style={{ width: 30 }} />
            </colgroup>
            <thead>
              <tr>
                <th>
                  <label className="ack">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={(e) => setSel(e.target.checked ? new Set(lines.map((l) => l.id)) : new Set())}
                    />
                    <span className="bx">
                      <Check />
                    </span>
                  </label>
                </th>
                <th>Item</th>
                <th className="r">Qty</th>
                <th className="r">Cost</th>
                <th className="r">Markup</th>
                <th className="r">Sell</th>
                <th className="r">Margin</th>
                <th className="r">Total</th>
                <th>VAT</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {grouped.length === 0 ? (
                <tr>
                  <td colSpan={10} className="c4empty">
                    Nothing on this job yet. Use Add to costs above.
                  </td>
                </tr>
              ) : (
                grouped.map(({ name, items }) => {
                  const gc = items.reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitCost || 0), 0);
                  const gs =
                    name === 'Non-billable'
                      ? 0
                      : items.reduce((s, l) => s + Number(l.qty || 0) * Number(l.unitSell || 0), 0);
                  const gm = gs > 0 ? Math.round(((gs - gc) / gs) * 1000) / 10 : 0;
                  return (
                    <React.Fragment key={name}>
                      <tr className={`grp ${name === 'Non-billable' ? 'nbg' : ''}`}>
                        <td colSpan={6}>
                          <b>{name}</b>
                          {name === 'Non-billable' ? (
                            <small>Costs the job {formatGBP(gc)} but is not charged</small>
                          ) : (
                            <small>Cost {formatGBP(gc)}</small>
                          )}
                        </td>
                        <td className={`r num ${gs > 0 ? (gs - gc > 0 ? 'pos' : gs - gc < 0 ? 'neg' : '') : ''}`}>
                          {gs > 0 ? `${gm}%` : ''}
                        </td>
                        <td className="r num">{name === 'Non-billable' ? '' : formatGBP(gs)}</td>
                        <td colSpan={2} />
                      </tr>
                      {items.map((l) => {
                        const d = drafts[l.id] || {
                          description: l.description,
                          qty: String(l.qty),
                          unitCost: f2(l.unitCost),
                          markupPct: String(Math.round(l.markupPct * 10) / 10),
                          unitSell: f2(l.unitSell),
                        };
                        const qtyN = parseFloat(d.qty) || 0;
                        const costN = parseFloat(d.unitCost.replace(/,/g, '')) || 0;
                        const sellN = parseFloat(d.unitSell.replace(/,/g, '')) || 0;
                        const mg = marginOf(costN, sellN);
                        const nb = isNonBillable(l);
                        const tag = sourceTag(l);
                        const vat = l.vatCode || 'std';
                        return (
                          <tr
                            key={l.id}
                            data-lrow="1"
                            draggable
                            onDragStart={() => setDragId(l.id)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (overId !== l.id) setOverId(l.id);
                            }}
                            onDragLeave={() => setOverId((x) => (x === l.id ? null : x))}
                            onDrop={() => handleDrop(l.id)}
                            className={`${nb ? 'nb' : ''} ${sel.has(l.id) ? 'ison' : ''} ${overId === l.id ? 'lover' : ''}`}
                          >
                            <td>
                              <span className="lgrip" title="Drag to reorder">
                                ⋮⋮
                              </span>
                              <label className="ack">
                                <input
                                  type="checkbox"
                                  checked={sel.has(l.id)}
                                  onChange={() =>
                                    setSel((prev) => {
                                      const n = new Set(prev);
                                      if (n.has(l.id)) n.delete(l.id);
                                      else n.add(l.id);
                                      return n;
                                    })
                                  }
                                />
                                <span className="bx">
                                  <Check />
                                </span>
                              </label>
                            </td>
                            <td>
                              <div className="icell">
                                <textarea
                                  className="cdesc"
                                  rows={1}
                                  value={d.description}
                                  onChange={(e) =>
                                    setDrafts((p) => ({ ...p, [l.id]: { ...d, description: e.target.value } }))
                                  }
                                  onBlur={() => {
                                    if (d.description.trim() && d.description.trim() !== l.description) {
                                      patchLine(l.id, { description: d.description.trim() });
                                    }
                                  }}
                                />
                                <span className={`stag ${tag.cls}`}>{tag.label}</span>
                              </div>
                            </td>
                            <td className="r">
                              <input
                                className="in num"
                                value={d.qty}
                                inputMode="decimal"
                                onChange={(e) => setDrafts((p) => ({ ...p, [l.id]: { ...d, qty: e.target.value } }))}
                                onBlur={() => {
                                  const qv = parseFloat(d.qty);
                                  if (!Number.isNaN(qv) && qv !== l.qty) patchLine(l.id, { qty: qv });
                                }}
                              />
                            </td>
                            <td className="r">
                              <span className="money sm">
                                £
                                <input
                                  className="in num"
                                  value={d.unitCost}
                                  inputMode="decimal"
                                  onChange={(e) => {
                                    const uc = parseFloat(e.target.value.replace(/,/g, '')) || 0;
                                    const mk = parseFloat(d.markupPct) || 0;
                                    setDrafts((p) => ({
                                      ...p,
                                      [l.id]: { ...d, unitCost: e.target.value, unitSell: f2(uc * (1 + mk / 100)) },
                                    }));
                                  }}
                                  onBlur={() => {
                                    const uc = parseFloat(d.unitCost.replace(/,/g, ''));
                                    if (!Number.isNaN(uc) && uc !== l.unitCost) patchLine(l.id, { unitCost: uc });
                                  }}
                                />
                              </span>
                            </td>
                            <td className="r">
                              <span className="money sm pct">
                                <input
                                  className="in num"
                                  value={d.markupPct}
                                  inputMode="decimal"
                                  onChange={(e) => {
                                    const mk = parseFloat(e.target.value) || 0;
                                    setDrafts((p) => ({
                                      ...p,
                                      [l.id]: { ...d, markupPct: e.target.value, unitSell: f2(costN * (1 + mk / 100)) },
                                    }));
                                  }}
                                  onBlur={() => {
                                    const mk = parseFloat(d.markupPct);
                                    if (!Number.isNaN(mk) && mk !== l.markupPct) patchLine(l.id, { markupPct: mk });
                                  }}
                                />
                                %
                              </span>
                            </td>
                            <td className="r">
                              <span className="money sm">
                                £
                                <input
                                  className="in num"
                                  value={d.unitSell}
                                  inputMode="decimal"
                                  onChange={(e) => {
                                    const us = parseFloat(e.target.value.replace(/,/g, '')) || 0;
                                    const mk = costN > 0 ? Math.round(((us / costN - 1) * 100) * 10) / 10 : parseFloat(d.markupPct) || 0;
                                    setDrafts((p) => ({
                                      ...p,
                                      [l.id]: { ...d, unitSell: e.target.value, markupPct: String(mk) },
                                    }));
                                  }}
                                  onBlur={() => {
                                    const us = parseFloat(d.unitSell.replace(/,/g, ''));
                                    if (!Number.isNaN(us) && us !== l.unitSell) {
                                      const mk = costN > 0 ? Math.round(((us / costN - 1) * 100) * 10) / 10 : l.markupPct;
                                      patchLine(l.id, { unitSell: us, markupPct: mk });
                                    }
                                  }}
                                />
                              </span>
                            </td>
                            <td className={`r num mg ${sellN > 0 ? (mg > 0 ? 'pos' : mg < 0 ? 'neg' : '') : ''}`}>
                              {sellN > 0 ? `${mg}%` : '–'}
                            </td>
                            <td className="r num b">{formatGBP(qtyN * sellN)}</td>
                            <td className="relative">
                              <button
                                type="button"
                                className={`vatb ${vat}`}
                                title={VATC[vat]}
                                onClick={() => setOpenVatId(openVatId === l.id ? null : l.id)}
                              >
                                {VATS[vat] || '20%'}
                                <ChevronDown />
                              </button>
                              {openVatId === l.id && (
                                <div className="c4-menu">
                                  {Object.entries(VATC).map(([k, label]) => (
                                    <button
                                      key={k}
                                      type="button"
                                      onClick={() => {
                                        setOpenVatId(null);
                                        if (vat !== k) patchLine(l.id, { vatCode: k });
                                      }}
                                    >
                                      <span>{label}</span>
                                      {vat === k && <Check />}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="r relative">
                              <button
                                type="button"
                                className="c4-circ xs"
                                aria-label="Line options"
                                onClick={() => setOpenMoreId(openMoreId === l.id ? null : l.id)}
                              >
                                <MoreHorizontal />
                              </button>
                              {openMoreId === l.id && (
                                <div className="c4-menu">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMoreId(null);
                                      if (nb) patchLine(l.id, { kind: 'item' });
                                    }}
                                  >
                                    <span>Billable</span>
                                    {!nb && <Check />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMoreId(null);
                                      if (!nb) patchLine(l.id, { kind: 'nonbillable' });
                                    }}
                                  >
                                    <span>Non-billable</span>
                                    {nb && <Check />}
                                  </button>
                                  <button
                                    type="button"
                                    className="danger"
                                    onClick={() => {
                                      setOpenMoreId(null);
                                      deleteLine(l);
                                    }}
                                  >
                                    <span>Remove line</span>
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>

            {summaryRows.length > 0 && (
              <tfoot className="c4sum">
                <tr className="sumh">
                  <td />
                  <td colSpan={4}>
                    <b>Summary</b>
                  </td>
                  <td className="r">Cost</td>
                  <td className="r">Margin</td>
                  <td className="r">Sell</td>
                  <td className="r" colSpan={2}>
                    Profit
                  </td>
                </tr>
                {summaryRows.map((r) => (
                  <tr key={r.name}>
                    <td />
                    <td colSpan={4}>{r.name}</td>
                    <td className="r num">{formatGBP(r.cost)}</td>
                    <td className={`r num ${r.profit > 0 ? 'pos' : r.profit < 0 ? 'neg' : ''}`}>
                      {r.name === 'Non-billable' ? '–' : r.sell > 0 ? `${marginOf(r.cost, r.sell)}%` : '–'}
                    </td>
                    <td className="r num sell">{r.name === 'Non-billable' ? '–' : formatGBP(r.sell)}</td>
                    <td className={`r num ${r.profit > 0 ? 'pos' : r.profit < 0 ? 'neg' : ''}`} colSpan={2}>
                      {formatGBP(r.profit)}
                    </td>
                  </tr>
                ))}
                <tr className="c4tot">
                  <td />
                  <td colSpan={4}>Total</td>
                  <td className="r num">{formatGBP(totalCost)}</td>
                  <td className={`r num ${totalProfit > 0 ? 'pos' : totalProfit < 0 ? 'neg' : ''}`}>
                    {totalSell > 0 ? `${marginOf(totalCost, totalSell)}%` : '–'}
                  </td>
                  <td className="r num sell">{formatGBP(totalSell)}</td>
                  <td className={`r num ${totalProfit > 0 ? 'pos' : totalProfit < 0 ? 'neg' : ''}`} colSpan={2}>
                    {formatGBP(totalProfit)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Invoice totals box */}
        <div className="cinv2">
          <div>
            <span>{job.type === 'QUOTE' ? 'Net quoted' : 'Net to invoice'}</span>
            <b className="num">{formatGBP(totalSell)}</b>
          </div>
          <div>
            <span className="cvl">
              VAT
              <button
                type="button"
                className={`vatb ${allVatCode}`}
                title="Change the tax code on every line"
                onClick={() => setOpenVatId(openVatId === 'all' ? null : 'all')}
              >
                {allVatCode ? VATC[allVatCode] : 'Mixed'}
                <ChevronDown />
              </button>
              {openVatId === 'all' && (
                <div className="c4-menu" style={{ left: 0, right: 'auto' }}>
                  {Object.entries(VATC).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={async () => {
                        setOpenVatId(null);
                        for (const l of lines) {
                          if ((l.vatCode || 'std') !== k) {
                            await api(`/jobs/${job.id}/cost-lines/${l.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ vatCode: k }),
                            });
                          }
                        }
                        await onReload();
                      }}
                    >
                      <span>{label}</span>
                      {allVatCode === k && <Check />}
                    </button>
                  ))}
                </div>
              )}
            </span>
            <b className="num">{formatGBP(totalVat)}</b>
          </div>
          {hasDrc && <small>Some lines are domestic reverse charge. The client accounts for that VAT.</small>}
          <div className="cvt">
            <span>{job.type === 'QUOTE' ? 'Quote total' : 'Total to invoice'}</span>
            <b className="num">{formatGBP(totalSell + totalVat)}</b>
          </div>
        </div>
      </section>

      {/* Bottom 3-column row: Quote cards (Quoted works / Internal notes / Site visit notes and materials) OR Job cards */}
      {job.type === 'QUOTE' ? (
        <div className="c3">
          <section className="ion-card cnb space-y-2.5">
            <div className="njch" style={{ marginBottom: 4 }}>
              <div>
                <h2>Quoted works description</h2>
                <p>Goes on the quote. Same text as the Quote tab.</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeQuoteDesc?.(quoteDesc ? `${quoteDesc}\n• ` : '• ')}
                className="chipb"
              >
                <List className="w-3.5 h-3.5 text-[var(--muted)]" />
                <span>Bullets</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeQuoteDesc?.(quoteDesc ? `${quoteDesc}\n1. ` : '1. ')}
                className="chipb"
              >
                <ListOrdered className="w-3.5 h-3.5 text-[var(--muted)]" />
                <span>Numbers</span>
              </button>
            </div>
            <textarea
              rows={5}
              value={quoteDesc || ''}
              onChange={(e) => onChangeQuoteDesc?.(e.target.value)}
              className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] leading-relaxed focus:outline-none focus:border-[var(--limeDeep)]"
            />
          </section>

          <section className="ion-card cnb space-y-2.5">
            <div className="njch" style={{ marginBottom: 4 }}>
              <div>
                <h2>Internal notes</h2>
                <p>Office only. Same notes as the Quote tab.</p>
              </div>
            </div>
            <textarea
              rows={6}
              value={quoteIntNote || ''}
              onChange={(e) => onChangeQuoteIntNote?.(e.target.value)}
              placeholder="Add an internal note"
              className="w-full p-3 rounded-[12px] border border-[var(--line)] bg-white text-[13px] leading-relaxed focus:outline-none focus:border-[var(--limeDeep)]"
            />
          </section>

          <section className="ion-card cnb">
            <div className="njch">
              <div>
                <h2>Site visit notes and materials</h2>
                <p>What the engineer found and said the job needs. Materials are already in the costs above.</p>
              </div>
              <button type="button" className="c4-btn sm" onClick={() => setAddTab('van')}>
                <Plus />
                Add
              </button>
            </div>
            {vanParts.length === 0 ? (
              <div className="docsempty">Nothing from a site visit yet.</div>
            ) : (
              <div className="vnl">
                {vanParts.map((l) => (
                  <div className="vnr" key={l.id}>
                    <div className="grow">
                      <b>{l.description}</b>
                      <small>
                        <span className="num">
                          {l.qty} × {l.tbc ? 'cost not known' : formatGBP(l.unitCost)}
                        </span>{' '}
                        · Van stock
                      </small>
                    </div>
                    <b className="num">{formatGBP(l.qty * l.unitCost)}</b>
                    <button type="button" className="c4-circ xs" onClick={() => deleteLine(l)} aria-label="Remove">
                      <X />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
      <div className="c3">
        <section className="ion-card cnb">
          <div className="njch">
            <div>
              <h2>Engineer time</h2>
              <p>From the app, with the tracker as a fallback.</p>
            </div>
            {visits.length > 0 && (
              <span className={`ckc big ${visits.some((v) => v.outcome === 'Booked') ? 'warn' : 'ok'}`}>
                {visits.some((v) => v.outcome === 'Booked') ? <AlertTriangle /> : <Check />}
                {visits.some((v) => v.outcome === 'Booked')
                  ? `${visits.filter((v) => v.outcome === 'Booked').length} to check`
                  : 'All in costs'}
              </span>
            )}
          </div>
          {visits.length === 0 ? (
            <div className="docsempty">
              No visits yet. Time comes from the engineer app, or the tracker if they forget to sign in.
            </div>
          ) : (
            <div className="etcl">
              {visits.map((v) => (
                <div className="etcw" key={v.id}>
                  <div className="etc-top">
                    <div className="etc-h">
                      <Avatar initials={v.engineer.code} color={v.engineer.avatarColor} size="sm" />
                      <div className="grow">
                        <b>{v.engineer.name}</b>
                        <small className="num">{v.date}</small>
                      </div>
                    </div>
                    <span className={`ckc ${v.outcome === 'Booked' ? 'warn' : 'ok'}`}>
                      {v.outcome === 'Booked' ? <AlertTriangle /> : <Check />}
                      {v.outcome === 'Booked' ? 'Booked' : 'In costs'}
                    </span>
                  </div>
                  <div className="etc-g">
                    <span>App</span>
                    <b className="num">
                      {v.startTime} to {v.endTime}
                    </b>
                    <span>Travel / on site</span>
                    <b className="num">
                      {fmtMins(v.travelMins || 0)} / {fmtMins(v.onSiteMins || 0)}
                    </b>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ion-card cnb">
          <div className="njch">
            <div>
              <h2>Parts / POs</h2>
              <p>Van parts and purchase orders on this job. Already in the costs above.</p>
            </div>
            <button type="button" className="c4-btn sm" onClick={() => setAddTab('van')}>
              <Plus />
              Add
            </button>
          </div>
          {vanParts.length === 0 && pos.length === 0 ? (
            <div className="docsempty">No van parts or purchase orders on this job.</div>
          ) : (
            <div className="vnl">
              {vanParts.map((l) => (
                <div className="vnr" key={l.id}>
                  <div className="grow">
                    <b>{l.description}</b>
                    <small>
                      <span className="num">
                        {l.qty} × {l.tbc ? 'cost not known' : formatGBP(l.unitCost)}
                      </span>{' '}
                      · Van stock
                    </small>
                  </div>
                  <b className="num">{formatGBP(l.qty * l.unitCost)}</b>
                  <button type="button" className="c4-circ xs" onClick={() => deleteLine(l)} aria-label="Remove">
                    <X />
                  </button>
                </div>
              ))}
              {pos.map((p) => (
                <div className="vnr" key={p.id}>
                  <div className="grow">
                    <b>
                      {p.poNumber} {p.supplier}
                    </b>
                    <small>{p.description}</small>
                  </div>
                  <b className="num">{formatGBP(p.total)}</b>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ion-card cnb">
          <div className="njch">
            <div>
              <h2>Engineer documents</h2>
              <p>Job cards and certificates saved on this job.</p>
            </div>
          </div>
          {atts.length === 0 ? (
            <div className="docsempty">
              No job cards or certificates saved yet. Save a report from Job reports and it appears here.
            </div>
          ) : (
            <div className="vnl">
              {atts.map((a) => (
                <div className="vnr" key={a.id}>
                  <div className="grow">
                    <b>{a.filename}</b>
                    <small>{a.uploadedBy || 'Engineer'}</small>
                  </div>
                  <button
                    type="button"
                    className="c4-circ"
                    onClick={() => onPreviewAtt(a)}
                    aria-label={`Preview ${a.filename}`}
                  >
                    <Eye />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      )}
    </div>
  );
}
