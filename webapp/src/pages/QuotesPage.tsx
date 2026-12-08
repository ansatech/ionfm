import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightCircle, Download, Plus, Trash2 } from 'lucide-react';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, Modal, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { CATEGORIES, formatDateShort, formatGBP } from '../lib/constants';
import { exportToCsv } from '../lib/csv';

interface QuoteLine {
  id: number;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
}

interface QuoteRow {
  id: number;
  quoteNumber: string;
  orderRef?: string | null;
  title: string;
  category: string;
  status: string;
  total: number;
  validUntil?: string | null;
  convertedJobId?: number | null;
  createdBy: string;
  createdAt: string;
  client: { id: number; name: string };
  site: { id: number; name: string };
  lines: QuoteLine[];
}

interface ClientOpt {
  id: number;
  name: string;
}

interface SiteOpt {
  id: number;
  clientId: number;
  name: string;
}

const QUOTE_STATUSES = ['ALL', 'DRAFT', 'SENT', 'APPROVED', 'DECLINED', 'CONVERTED'] as const;

export function QuotesPage() {
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [clients, setClients] = useState<ClientOpt[]>([]);
  const [sites, setSites] = useState<SiteOpt[]>([]);
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [clientId, setClientId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([{ description: '', qty: 1, unitPrice: 0 }]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);

  async function load(nextStatus = status, nextQ = q) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextStatus !== 'ALL') params.set('status', nextStatus);
      if (nextQ.trim()) params.set('q', nextQ.trim());
      const [qRes, cRes, sRes] = await Promise.all([
        api<QuoteRow[]>(`/quotes?${params.toString()}`),
        api<ClientOpt[]>('/clients'),
        api<SiteOpt[]>('/sites'),
      ]);
      setQuotes(qRes);
      setClients(cRes);
      setSites(sRes);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load quotes' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(status, q);
  }, [status]);

  const filteredSites = sites.filter((s) => !clientId || s.clientId === Number(clientId));

  async function createQuote(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await api('/quotes', {
        method: 'POST',
        body: JSON.stringify({
          title,
          orderRef: orderRef || undefined,
          clientId: Number(clientId),
          siteId: Number(siteId),
          category,
          notes,
          lines: lines.filter((l) => l.description.trim()),
        }),
      });
      setOpen(false);
      setTitle('');
      setOrderRef('');
      setNotes('');
      setLines([{ description: '', qty: 1, unitPrice: 0 }]);
      setBanner({ type: 'ok', text: 'Quote created' });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create quote' });
    } finally {
      setBusy(false);
    }
  }

  async function setQuoteStatus(id: number, nextStatus: string) {
    await api(`/quotes/${id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
    await load();
  }

  async function convertQuote(id: number) {
    setBanner(null);
    try {
      const res = await api<{ job: { id: number; jobNumber: number } }>(`/quotes/${id}/convert`, {
        method: 'POST',
      });
      setBanner({ type: 'ok', text: `Converted to Job #${res.job.jobNumber}` });
      navigate(`/jobs/${res.job.id}`);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Conversion failed' });
    }
  }

  return (
    <Layout title="Quotes">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <section className="attn">
          <div className="att cursor-default">
            <span className="bar" />
            <span className="n num">{quotes.filter((x) => x.status === 'DRAFT').length}</span>
            <span className="l">
              Draft quotes
              <small>Not sent yet</small>
            </span>
          </div>
          <div className="att amber cursor-default">
            <span className="bar" />
            <span className="n num">{quotes.filter((x) => x.status === 'SENT').length}</span>
            <span className="l">
              Awaiting reply
              <small>Sent to client</small>
            </span>
          </div>
          <Button onClick={() => setOpen(true)} className="ml-auto h-12 px-[22px]">
            <Plus className="w-4 h-4" />
            <span>New quote</span>
          </Button>
        </section>

        <div className="ion-card overflow-hidden">
          <div className="ion-tabs">
            {QUOTE_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`ion-tab ${status === s ? 'on' : ''}`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-b border-[var(--line2)]">
            <SearchInput value={q} onChange={setQ} placeholder="Search quotes..." className="w-64" />
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => load(status, q)}>
                Search
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const list = selected.size > 0 ? quotes.filter((qt) => selected.has(qt.id)) : quotes;
                  exportToCsv(
                    `ionfm-quotes-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Quote #', 'Title', 'Client', 'Site', 'Order No', 'Status', 'Total GBP'],
                    list.map((qt) => [
                      qt.quoteNumber,
                      qt.title,
                      qt.client.name,
                      qt.site.name,
                      qt.orderRef || '',
                      qt.status,
                      qt.total.toFixed(2),
                    ]),
                  );
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export{selected.size > 0 ? ` (${selected.size})` : ''}</span>
              </Button>
            </div>
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading quotes...</div>
          ) : quotes.length === 0 ? (
            <EmptyState message="No quotes yet" sub="Create a quote to price remedial or project works." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-3 py-3 w-8">
                      <input
                        type="checkbox"
                        checked={selected.size === quotes.length && quotes.length > 0}
                        onChange={() =>
                          setSelected(selected.size === quotes.length ? new Set() : new Set(quotes.map((x) => x.id)))
                        }
                        className="rounded accent-[var(--lime)]"
                      />
                    </th>
                    <th className="px-4 py-3">Quote #</th>
                    <th className="px-4 py-3">Title & Client</th>
                    <th className="px-4 py-3">Order no.</th>
                    <th className="px-4 py-3">Lines</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {quotes.map((qt) => (
                    <tr key={qt.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selected.has(qt.id)}
                          onChange={() =>
                            setSelected((prev) => {
                              const next = new Set(prev);
                              if (next.has(qt.id)) next.delete(qt.id);
                              else next.add(qt.id);
                              return next;
                            })
                          }
                          className="rounded accent-[var(--lime)]"
                        />
                      </td>
                      <td className="px-4 py-3 font-bold text-[var(--head)]">
                        <div>{qt.quoteNumber}</div>
                        <div className="text-[10px] font-normal text-[var(--muted)]">
                          {formatDateShort(qt.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--head)]">{qt.title}</div>
                        <div className="text-[11px] text-[var(--muted)]">
                          {qt.client.name} · {qt.site.name}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[var(--ink)]">
                        {qt.orderRef || '—'}
                      </td>
                      <td className="px-4 py-3 text-[var(--muted)]">{qt.lines.length} items</td>
                      <td className="px-4 py-3 text-right font-bold text-[var(--head)] num">
                        {formatGBP(qt.total)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--soft)] text-[var(--head)]">
                          {qt.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {qt.status === 'DRAFT' && (
                            <Button variant="secondary" onClick={() => setQuoteStatus(qt.id, 'SENT')}>
                              Mark Sent
                            </Button>
                          )}
                          {qt.status === 'SENT' && (
                            <Button variant="secondary" onClick={() => setQuoteStatus(qt.id, 'APPROVED')}>
                              Approve
                            </Button>
                          )}
                          {!qt.convertedJobId && qt.status !== 'DECLINED' && (
                            <Button onClick={() => convertQuote(qt.id)}>
                              <ArrowRightCircle className="w-3.5 h-3.5" />
                              <span>Convert to Job</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[var(--soft)] border-t border-[var(--line)]">
                  <tr>
                    <td colSpan={5} className="px-4 py-2.5 font-bold text-[var(--head)]">
                      {quotes.length} quotes
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-[var(--head)] num">
                      {formatGBP(quotes.reduce((s, qt) => s + Number(qt.total || 0), 0))}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal open={open} title="New Quote" onClose={() => setOpen(false)} maxWidth="max-w-xl">
        <form onSubmit={createQuote} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Quote Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              placeholder="e.g. Fire Alarm Panel Replacement"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Client</label>
              <select
                required
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setSiteId('');
                }}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Site</label>
              <select
                required
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                <option value="">Select site...</option>
                {filteredSites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)] bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--head)] mb-1">Order no.</label>
              <input
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="Client WO / PO ref"
                className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
              />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-[var(--head)]">Line Items</label>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setLines([...lines, { description: '', qty: 1, unitPrice: 0 }])}
              >
                + Add Line
              </Button>
            </div>
            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  required
                  value={line.description}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].description = e.target.value;
                    setLines(next);
                  }}
                  placeholder="Description"
                  className="col-span-6 px-2.5 py-1.5 rounded-lg border border-[var(--line)]"
                />
                <input
                  type="number"
                  min={1}
                  value={line.qty}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].qty = Math.max(1, Number(e.target.value) || 1);
                    setLines(next);
                  }}
                  className="col-span-2 px-2 py-1.5 rounded-lg border border-[var(--line)]"
                />
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={line.unitPrice}
                  onChange={(e) => {
                    const next = [...lines];
                    next[idx].unitPrice = Number(e.target.value) || 0;
                    setLines(next);
                  }}
                  className="col-span-3 px-2 py-1.5 rounded-lg border border-[var(--line)]"
                />
                <button
                  type="button"
                  onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                  className="col-span-1 text-[var(--muted)] hover:text-[var(--redInk)]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          <div>
            <label className="block font-semibold text-[var(--head)] mb-1">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-[var(--line)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Creating...' : 'Create Quote'}
            </Button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
