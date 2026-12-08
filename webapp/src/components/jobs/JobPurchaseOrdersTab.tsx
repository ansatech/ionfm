import React, { useEffect, useMemo, useState } from 'react';
import { Check, ClipboardList, Download, Eye, Mail, Plus, Smartphone, X } from 'lucide-react';
import { api, type Job } from '../../lib/api';
import { formatGBP } from '../../lib/constants';
import { Dropdown, Modal } from '../ui';

interface Supplier {
  id: number;
  name: string;
  accountCode?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  catalogueJson?: { code?: string; name: string; unitCost: number }[] | null;
}

interface PoItemDraft {
  id: string;
  description: string;
  code: string;
  qty: number;
  unitCost: number;
  markupPct: number;
  oneoff?: boolean;
}

type PoRow = NonNullable<Job['purchaseOrders']>[number];

const SAVED_PO_ITEMS = [
  { description: 'Waste disposal, per load', code: 'WASTE', unitCost: 45, markupPct: 20 },
  { description: 'Access tower hire, per day', code: 'TOWER', unitCost: 65, markupPct: 25 },
  { description: 'Fixings and consumables', code: 'FIXC', unitCost: 8, markupPct: 50 },
  { description: 'Parking and congestion charge', code: 'PARK', unitCost: 15, markupPct: 0 },
];

const pad = (n: number) => String(n).padStart(2, '0');
function stamp(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function statusMeta(st: string): { label: string; cls: string } {
  const s = (st || '').toLowerCase();
  if (s === 'received') return { label: 'Received', cls: 'rec' };
  if (s === 'sent') return { label: 'Sent', cls: 'sent' };
  if (s.includes('partial')) return { label: 'Partially received', cls: 'part' };
  if (s === 'cancelled') return { label: 'Cancelled', cls: '' };
  return { label: st || 'Raised', cls: '' };
}

export function JobPurchaseOrdersTab({
  job,
  onReload,
  onNotify,
}: {
  job: Job;
  onReload: () => Promise<void> | void;
  onNotify: (msg: string) => void;
}) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [creating, setCreating] = useState(false);
  const [previewPo, setPreviewPo] = useState<PoRow | null>(null);

  // New PO form state
  const [supName, setSupName] = useState('');
  const [delivType, setDelivType] = useState<'Delivery' | 'Collection' | 'Other'>('Delivery');
  const [otherText, setOtherText] = useState('');
  const [addr, setAddr] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PoItemDraft[]>([]);
  const [pickItemIdx, setPickItemIdx] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // Inline "+ New" supplier form
  const [newSupOpen, setNewSupOpen] = useState(false);
  const [nsName, setNsName] = useState('');
  const [nsAcc, setNsAcc] = useState('');
  const [nsEmail, setNsEmail] = useState('');
  const [nsPhone, setNsPhone] = useState('');
  const [nsBranch, setNsBranch] = useState('');

  const siteAddress = useMemo(
    () => [job.site.name, job.site.address, job.site.postcode].filter(Boolean).join(', '),
    [job.site],
  );

  useEffect(() => {
    api<{ items?: Supplier[] } | Supplier[]>('/suppliers')
      .then((res) => setSuppliers(Array.isArray(res) ? res : res.items || []))
      .catch(() => {});
  }, []);

  const supByName = useMemo(() => new Map(suppliers.map((s) => [s.name, s])), [suppliers]);
  const selectedSup = supByName.get(supName);

  const catalogueOpts = useMemo(() => {
    const out: { label: string; sub: string; description: string; code: string; unitCost: number; markupPct: number }[] = [];
    suppliers.forEach((s) => {
      if (supName && s.name !== supName) return;
      (s.catalogueJson || []).forEach((it) => {
        out.push({
          label: it.name,
          sub: `${it.code || s.name} · cost ${formatGBP(it.unitCost)}`,
          description: it.name,
          code: it.code || '',
          unitCost: Number(it.unitCost || 0),
          markupPct: 20,
        });
      });
    });
    SAVED_PO_ITEMS.forEach((it) => {
      out.push({
        label: it.description,
        sub: `${it.code} · cost ${formatGBP(it.unitCost)}`,
        ...it,
      });
    });
    return out;
  }, [suppliers, supName]);

  function openNewPo() {
    setSupName('');
    setDelivType('Delivery');
    setOtherText('');
    setAddr(siteAddress);
    setNotes('');
    setItems([]);
    setPickItemIdx('');
    setErr('');
    setNewSupOpen(false);
    setCreating(true);
  }

  async function saveNewSupplier() {
    if (!nsName.trim()) return;
    try {
      const saved = await api<Supplier>('/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: nsName.trim(),
          accountCode: nsAcc.trim() || undefined,
          email: nsEmail.trim() || undefined,
          phone: nsPhone.trim() || undefined,
          notes: nsBranch.trim() || undefined,
        }),
      });
      setSuppliers((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
      setSupName(saved.name);
      setNewSupOpen(false);
      setNsName('');
      setNsAcc('');
      setNsEmail('');
      setNsPhone('');
      setNsBranch('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save supplier');
    }
  }

  async function submitPo(andEmail: boolean) {
    if (!supName.trim()) {
      setErr('Choose or add a supplier');
      return;
    }
    if (items.length === 0) {
      setErr('Add at least one item');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const deliveryLabel =
        delivType === 'Other' ? otherText.trim() || 'Other' : delivType;
      const created = await api<{ id: number; poNumber: string }>(`/jobs/${job.id}/purchase-orders`, {
        method: 'POST',
        body: JSON.stringify({
          supplier: supName.trim(),
          deliveryType: deliveryLabel,
          notes: [addr.trim() ? `${delivType}: ${addr.trim()}` : '', notes.trim()].filter(Boolean).join('\n') || undefined,
          lines: items.map((it) => ({
            description: it.description.trim() || 'Materials',
            code: it.code.trim() || undefined,
            qty: Number(it.qty) || 1,
            unitCost: Number(it.unitCost) || 0,
          })),
        }),
      });

      if (andEmail && selectedSup?.email) {
        const bodyLines = items.map((it) => `- ${it.qty} × ${it.description} (${formatGBP(it.unitCost)})`).join('\n');
        await api('/gmail/send', {
          method: 'POST',
          body: JSON.stringify({
            to: selectedSup.email,
            subject: `Purchase Order ${created.poNumber} — Job ${job.jobNumber}`,
            body: `Hello,\n\nPlease find our purchase order ${created.poNumber} for Job ${job.jobNumber}:\n\n${bodyLines}\n\n${deliveryLabel}: ${addr}\n${notes ? `\nNotes: ${notes}\n` : ''}\nThanks,\nION Group`,
          }),
        }).catch(() => null);
        await api(`/purchase-orders/${created.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'Sent' }),
        }).catch(() => null);
      }

      setCreating(false);
      onNotify(`${created.poNumber} raised${andEmail && selectedSup?.email ? ' and emailed' : ''}`);
      await onReload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to raise PO');
    } finally {
      setBusy(false);
    }
  }

  async function emailExistingPo(p: PoRow) {
    const sp = supByName.get(p.supplier);
    if (!sp?.email) {
      onNotify(`No email saved for ${p.supplier}`);
      return;
    }
    const linesTxt = (p.lines || []).map((l) => `- ${l.qty} × ${l.description} (${formatGBP(l.unitCost)})`).join('\n') || p.description;
    try {
      await api('/gmail/send', {
        method: 'POST',
        body: JSON.stringify({
          to: sp.email,
          subject: `Purchase Order ${p.poNumber} — Job ${job.jobNumber}`,
          body: `Hello,\n\nPlease find our purchase order ${p.poNumber} for Job ${job.jobNumber}:\n\n${linesTxt}\n\nThanks,\nION Group`,
        }),
      });
      if (p.status === 'Raised' || p.status === 'RAISED') {
        await api(`/purchase-orders/${p.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'Sent' }) }).catch(() => null);
      }
      onNotify(`${p.poNumber} sent to ${sp.email}`);
      await onReload();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'Could not send email');
    }
  }

  function downloadPo(p: PoRow) {
    const sp = supByName.get(p.supplier);
    const linesTxt =
      (p.lines || [])
        .map((l) => `${l.qty} x ${l.description}${l.code ? ` (${l.code})` : ''} @ ${formatGBP(l.unitCost)} = ${formatGBP(l.qty * l.unitCost)}`)
        .join('\n') || `${p.qty} x ${p.description} = ${formatGBP(p.total)}`;
    const txt = `ION GROUP - PURCHASE ORDER ${p.poNumber}\nJob: ${job.jobNumber} - ${job.name}\nSupplier: ${p.supplier}${sp?.accountCode ? ` (Account ${sp.accountCode})` : ''}\nDelivery: ${p.deliveryType || 'Collection'}\nStatus: ${p.status}\n\nItems:\n${linesTxt}\n\nNet Total: ${formatGBP(p.total)}\nVAT (20%): ${formatGBP(p.total * 0.2)}\nTotal inc. VAT: ${formatGBP(p.total * 1.2)}\n`;
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.poNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (creating) {
    const net = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0);
    return (
      <section className="ion-card poc pof">
        <div className="njch">
          <div>
            <h2>New purchase order</h2>
            <p>
              For job {job.jobNumber}
              {job.orderRef ? `, order no. ${job.orderRef}` : ''}.
            </p>
          </div>
        </div>

        <div className="ng">
          <div className="nf">
            <div className="nfl">
              <span>Supplier</span>
              {!newSupOpen && (
                <button type="button" className="linkb" onClick={() => setNewSupOpen(true)}>
                  <Plus />
                  New
                </button>
              )}
            </div>
            {newSupOpen ? (
              <div className="pnew">
                <div className="pnewg">
                  <div className="nf">
                    <div className="nfl">
                      <span>Supplier name</span>
                    </div>
                    <input className="in" value={nsName} onChange={(e) => setNsName(e.target.value)} />
                  </div>
                  <div className="nf">
                    <div className="nfl">
                      <span>Account number</span>
                    </div>
                    <input className="in num" value={nsAcc} onChange={(e) => setNsAcc(e.target.value)} />
                  </div>
                  <div className="nf">
                    <div className="nfl">
                      <span>Email for orders</span>
                    </div>
                    <input className="in" value={nsEmail} onChange={(e) => setNsEmail(e.target.value)} />
                  </div>
                  <div className="nf">
                    <div className="nfl">
                      <span>Phone</span>
                    </div>
                    <input className="in" value={nsPhone} onChange={(e) => setNsPhone(e.target.value)} />
                  </div>
                  <div className="nf">
                    <div className="nfl">
                      <span>Branch address</span>
                    </div>
                    <input className="in" value={nsBranch} onChange={(e) => setNsBranch(e.target.value)} />
                  </div>
                </div>
                <div className="pnewb">
                  <button type="button" className="c4-btn sm" onClick={() => setNewSupOpen(false)}>
                    Cancel
                  </button>
                  <button type="button" className="c4-btn sm go" onClick={saveNewSupplier}>
                    <Check />
                    Save supplier
                  </button>
                </div>
              </div>
            ) : (
              <>
                <Dropdown
                  searchable
                  value={supName}
                  placeholder="Search or choose a supplier"
                  options={suppliers.map((s) => ({
                    value: s.name,
                    label: s.name,
                    sub: [s.accountCode ? `Account ${s.accountCode}` : '', s.email || ''].filter(Boolean).join(', '),
                  }))}
                  onChange={(val) => setSupName(val)}
                />
                {selectedSup && (
                  <small className="psupi">
                    {selectedSup.accountCode && (
                      <>
                        Account <b className="num">{selectedSup.accountCode}</b>
                      </>
                    )}
                    {selectedSup.email ? `, ${selectedSup.email}` : ''}
                    {selectedSup.phone ? `, ${selectedSup.phone}` : ''}
                  </small>
                )}
              </>
            )}
          </div>

          <div className="nf">
            <div className="nfl">
              <span>Type</span>
            </div>
            <div className="tseg">
              {(['Delivery', 'Collection', 'Other'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={delivType === k ? 'on' : ''}
                  onClick={() => {
                    setDelivType(k);
                    if (k === 'Delivery' && !addr) setAddr(siteAddress);
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            {delivType === 'Other' && (
              <input
                className="in"
                style={{ marginTop: 8 }}
                value={otherText}
                onChange={(e) => setOtherText(e.target.value)}
                placeholder="What is it? e.g. supplier to fit on site"
              />
            )}
          </div>

          <div className="nf full">
            <div className="nfl">
              <span>{delivType === 'Collection' ? 'Collect from' : delivType === 'Delivery' ? 'Deliver to' : 'Address'}</span>
              {delivType === 'Delivery' && (
                <button type="button" className="linkb" onClick={() => setAddr(siteAddress)}>
                  Use site address
                </button>
              )}
              {delivType === 'Collection' && selectedSup?.notes && (
                <button type="button" className="linkb" onClick={() => setAddr(selectedSup.notes || '')}>
                  Use supplier branch
                </button>
              )}
            </div>
            <textarea className="in" rows={2} value={addr} onChange={(e) => setAddr(e.target.value)} />
          </div>
        </div>

        <div className="nf full">
          <div className="nfl">
            <span>Items</span>
          </div>
          <div className="overflow-x-auto">
            <table className="poit">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Code</th>
                  <th className="r">Qty</th>
                  <th className="r">Unit cost</th>
                  <th className="r">Markup</th>
                  <th className="r">Sell</th>
                  <th className="r">Margin</th>
                  <th className="r">Total cost</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-[var(--muted)]">
                      No items yet. Add a saved item or a one-off item below.
                    </td>
                  </tr>
                ) : (
                  items.map((it) => {
                    const sell = it.unitCost * (1 + it.markupPct / 100);
                    const mg = sell > 0 ? Math.round(((sell - it.unitCost) / sell) * 1000) / 10 : 0;
                    return (
                      <tr key={it.id}>
                        <td>
                          {it.oneoff ? (
                            <input
                              className="in"
                              value={it.description}
                              placeholder="Describe the item"
                              onChange={(e) =>
                                setItems((p) => p.map((x) => (x.id === it.id ? { ...x, description: e.target.value } : x)))
                              }
                            />
                          ) : (
                            <b>{it.description}</b>
                          )}
                        </td>
                        <td className="text-[var(--muted)] num">{it.oneoff ? 'One-off' : it.code || '—'}</td>
                        <td className="r">
                          <input
                            className="in r num pqty"
                            value={it.qty}
                            inputMode="numeric"
                            onChange={(e) =>
                              setItems((p) => p.map((x) => (x.id === it.id ? { ...x, qty: Number(e.target.value) || 0 } : x)))
                            }
                          />
                        </td>
                        <td className="r">
                          <label className="pcost">
                            £
                            <input
                              className="in num"
                              value={it.unitCost}
                              inputMode="decimal"
                              onChange={(e) =>
                                setItems((p) =>
                                  p.map((x) => (x.id === it.id ? { ...x, unitCost: parseFloat(e.target.value) || 0 } : x)),
                                )
                              }
                            />
                          </label>
                        </td>
                        <td className="r">
                          <label className="pcost pmk">
                            <input
                              className="in num"
                              value={it.markupPct}
                              inputMode="decimal"
                              onChange={(e) =>
                                setItems((p) =>
                                  p.map((x) => (x.id === it.id ? { ...x, markupPct: parseFloat(e.target.value) || 0 } : x)),
                                )
                              }
                            />
                            %
                          </label>
                        </td>
                        <td className="r num">{formatGBP(sell)}</td>
                        <td className="r num text-[var(--muted)]">{mg}%</td>
                        <td className="r num font-bold">{formatGBP(it.qty * it.unitCost)}</td>
                        <td className="r">
                          <button
                            type="button"
                            className="c4-circ sm"
                            aria-label="Remove item"
                            onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))}
                          >
                            <X />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="poadd">
            <Dropdown
              searchable
              size="sm"
              className="max-w-[420px]"
              value={pickItemIdx}
              placeholder="Add a saved item"
              options={catalogueOpts.map((o, i) => ({
                value: String(i),
                label: o.label,
                sub: o.sub,
              }))}
              onChange={(val) => {
                const idx = Number(val);
                const opt = catalogueOpts[idx];
                if (!opt) return;
                setItems((p) => [
                  ...p,
                  {
                    id: `it_${Date.now()}_${Math.random()}`,
                    description: opt.description,
                    code: opt.code,
                    qty: 1,
                    unitCost: opt.unitCost,
                    markupPct: opt.markupPct,
                  },
                ]);
                setPickItemIdx('');
              }}
            />
            <button
              type="button"
              className="c4-btn sm"
              onClick={() =>
                setItems((p) => [
                  ...p,
                  {
                    id: `oo_${Date.now()}`,
                    description: '',
                    code: '',
                    qty: 1,
                    unitCost: 0,
                    markupPct: 20,
                    oneoff: true,
                  },
                ])
              }
            >
              <Plus />
              One-off item
            </button>
          </div>
        </div>

        <div className="nf full">
          <div className="nfl">
            <span>Notes for the supplier</span>
          </div>
          <textarea
            className="in"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional"
          />
        </div>

        <div className="pototl">
          <div>
            <span>Net</span>
            <b className="num">{formatGBP(net)}</b>
          </div>
          <div>
            <span>VAT 20%</span>
            <b className="num">{formatGBP(net * 0.2)}</b>
          </div>
          <div className="t">
            <span>Total</span>
            <b className="num">{formatGBP(net * 1.2)}</b>
          </div>
        </div>

        {err && <div className="mt-3 p-2.5 rounded-xl bg-[var(--redSoft)] text-[var(--redInk)] text-xs font-semibold">{err}</div>}

        <div className="pofoot">
          <button type="button" className="c4-btn" onClick={() => setCreating(false)}>
            Cancel
          </button>
          <span className="grow" />
          <button type="button" className="c4-btn" disabled={busy} onClick={() => submitPo(false)}>
            Raise PO
          </button>
          <button type="button" className="c4-btn go" disabled={busy} onClick={() => submitPo(true)}>
            <Mail />
            Raise and email
          </button>
        </div>
      </section>
    );
  }

  const list = job.purchaseOrders || [];
  const totalNet = list
    .filter((p) => (p.status || '').toLowerCase() !== 'cancelled')
    .reduce((s, p) => s + Number(p.total || 0), 0);

  return (
    <>
      <section className="ion-card poc">
        <div className="njch">
          <div>
            <h2>Purchase orders</h2>
            <p>Raised here or by engineers on the mobile app. Items go into the job's costs automatically.</p>
          </div>
          <button type="button" className="c4-btn sm go" onClick={openNewPo}>
            <Plus />
            Raise PO
          </button>
        </div>

        {list.length === 0 ? (
          <div className="docsempty">
            No purchase orders on this job yet. Raise one here, or engineers can raise them from the mobile app.
          </div>
        ) : (
          <>
            <div className="pol">
              {list.map((p) => {
                const sp = supByName.get(p.supplier);
                const sm = statusMeta(p.status);
                const isSentOrRec = ['sent', 'received'].includes((p.status || '').toLowerCase());
                const itemsSummary =
                  p.lines && p.lines.length > 0
                    ? p.lines.map((l) => `${l.description} × ${l.qty}`).join(', ')
                    : `${p.description} × ${p.qty}`;
                return (
                  <div className={`por ${(p.status || '').toLowerCase() === 'cancelled' ? 'cx' : ''}`} key={p.id}>
                    <span className="poic">
                      <ClipboardList />
                    </span>
                    <div className="pom">
                      <div className="pot">
                        <button type="button" className="ponum num" onClick={() => setPreviewPo(p)}>
                          {p.poNumber}
                        </button>
                        <span className={`pochip ${sm.cls}`}>
                          <i />
                          {sm.label}
                        </span>
                        {p.fromApp && (
                          <span className="apptag">
                            <Smartphone />
                            Engineer app
                          </span>
                        )}
                      </div>
                      <small>
                        {p.supplier}
                        {sp?.accountCode ? `, account ${sp.accountCode}` : ''}. {p.deliveryType || 'Collection'}
                      </small>
                      <small className="poi">{itemsSummary}</small>
                      {(p.raisedBy || p.createdAt) && (
                        <small className="muted">
                          Raised{p.raisedBy ? ` by ${p.raisedBy}` : ''}
                          {p.createdAt ? `, ${stamp(p.createdAt)}` : ''}
                        </small>
                      )}
                    </div>
                    <b className="num poamt">{formatGBP(p.total)}</b>
                    <div className="poa">
                      <button type="button" className="c4-btn sm" onClick={() => emailExistingPo(p)}>
                        <Mail />
                        {isSentOrRec ? 'Resend' : 'Email'}
                      </button>
                      <button
                        type="button"
                        className="c4-circ sm"
                        title="Preview"
                        aria-label={`Preview ${p.poNumber}`}
                        onClick={() => setPreviewPo(p)}
                      >
                        <Eye />
                      </button>
                      <button
                        type="button"
                        className="c4-circ sm"
                        title="Download"
                        aria-label={`Download ${p.poNumber}`}
                        onClick={() => downloadPo(p)}
                      >
                        <Download />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="potot">
              <span>Total on purchase orders, excluding VAT</span>
              <b className="num">{formatGBP(totalNet)}</b>
            </div>
          </>
        )}
      </section>

      <Modal open={Boolean(previewPo)} onClose={() => setPreviewPo(null)} title={previewPo ? `Purchase order ${previewPo.poNumber}` : 'Purchase order'} maxWidth="max-w-2xl">
        {previewPo && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[var(--line2)]">
              <img src="/email-sig/logo.png" alt="ION Group" className="h-10 w-auto" />
              <div className="text-right">
                <b className="text-sm text-[var(--head)] block">Purchase order {previewPo.poNumber}</b>
                <span className="text-[var(--muted)]">{stamp(previewPo.createdAt) || previewPo.status}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] font-bold text-[var(--muted)]">Supplier</div>
                <b className="text-[var(--head)]">{previewPo.supplier}</b>
              </div>
              <div>
                <div className="text-[11px] font-bold text-[var(--muted)]">Job / Delivery</div>
                <b className="text-[var(--head)]">
                  Job {job.jobNumber} · {previewPo.deliveryType || 'Collection'}
                </b>
              </div>
            </div>
            <table className="ion-table text-xs">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th className="text-right">Unit cost</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {(previewPo.lines && previewPo.lines.length > 0
                  ? previewPo.lines
                  : [{ id: 0, description: previewPo.description, qty: previewPo.qty, unitCost: previewPo.unitPrice }]
                ).map((l) => (
                  <tr key={l.id}>
                    <td>{l.description}</td>
                    <td className="num">{l.qty}</td>
                    <td className="num text-right">{formatGBP(l.unitCost)}</td>
                    <td className="num text-right font-bold">{formatGBP(l.qty * l.unitCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end gap-6 pt-2 border-t border-[var(--line2)] font-bold text-[var(--head)]">
              <span>Net: {formatGBP(previewPo.total)}</span>
              <span>VAT: {formatGBP(previewPo.total * 0.2)}</span>
              <span className="text-[var(--limeInk)]">Total: {formatGBP(previewPo.total * 1.2)}</span>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
