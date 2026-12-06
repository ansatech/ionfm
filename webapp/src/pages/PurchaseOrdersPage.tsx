import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { AlertBanner, Button, EmptyState, SearchInput } from '../components/ui';
import { api } from '../lib/api';
import { formatDateShort, formatGBP } from '../lib/constants';

interface PoRow {
  id: number;
  poNumber: string;
  supplier: string;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
  raisedBy: string;
  status: string;
  createdAt: string;
  job: {
    id: number;
    jobNumber: number;
    name: string;
    client: { name: string };
    site: { name: string };
  };
}

interface PoListResponse {
  items: PoRow[];
  summary: {
    totalCount: number;
    totalValue: number;
    byStatus: Record<string, number>;
  };
}

const PO_STATUSES = ['ALL', 'RAISED', 'APPROVED', 'ORDERED', 'RECEIVED', 'CANCELLED'] as const;

const STATUS_STYLE: Record<string, string> = {
  RAISED: 'bg-[#FFF2DD] text-[#8A5208] border-[#F3D3A0]',
  APPROVED: 'bg-[#E3EEF8] text-[#24527F] border-[#BDD6EE]',
  ORDERED: 'bg-[#F0EBFA] text-[#5A4596] border-[#D8CEF2]',
  RECEIVED: 'bg-[#E3F4EA] text-[#1C6B3D] border-[#BCE3CB]',
  CANCELLED: 'bg-[#FCEBEA] text-[#A92F2F] border-[#F2C4C1]',
};

export function PurchaseOrdersPage() {
  const [data, setData] = useState<PoListResponse | null>(null);
  const [status, setStatus] = useState<string>('ALL');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function load(nextStatus = status, nextQ = q) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextStatus !== 'ALL') params.set('status', nextStatus);
      if (nextQ.trim()) params.set('q', nextQ.trim());
      const res = await api<PoListResponse>(`/purchase-orders?${params.toString()}`);
      setData(res);
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load POs' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(status, q);
  }, [status]);

  async function updateStatus(po: PoRow, nextStatus: string) {
    setBanner(null);
    try {
      await api(`/purchase-orders/${po.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setBanner({ type: 'ok', text: `${po.poNumber} marked ${nextStatus}` });
      await load();
    } catch (err) {
      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Update failed' });
    }
  }

  const items = data?.items || [];
  const summary = data?.summary;

  return (
    <Layout title="Purchase Orders">
      <div className="space-y-4">
        {banner && <AlertBanner type={banner.type} text={banner.text} />}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Total POs</div>
            <div className="text-xl font-bold text-[var(--head)] mt-1">{summary?.totalCount ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Active Spend</div>
            <div className="text-xl font-bold text-[var(--head)] mt-1">
              {formatGBP(summary?.totalValue ?? 0)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Awaiting Approval</div>
            <div className="text-xl font-bold text-[#8A5208] mt-1">{summary?.byStatus?.RAISED ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl border border-[var(--line)] p-4">
            <div className="text-[11px] font-semibold uppercase text-[var(--muted)]">Received</div>
            <div className="text-xl font-bold text-[#1C6B3D] mt-1">{summary?.byStatus?.RECEIVED ?? 0}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PO_STATUSES.map((s) => {
              const active = status === s;
              const count = s === 'ALL' ? summary?.totalCount : summary?.byStatus?.[s];
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[var(--limeSoft)] border-[var(--lime)] text-[var(--limeInk)]'
                      : 'bg-white border-[var(--line)] text-[var(--ink)] hover:bg-[var(--soft)]'
                  }`}
                >
                  {s} {count !== undefined ? `(${count})` : ''}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Search PO#, supplier, item..."
            />
            <Button variant="secondary" onClick={() => load(status, q)}>
              Search
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--muted)]">Loading purchase orders...</div>
          ) : items.length === 0 ? (
            <EmptyState
              message="No purchase orders found"
              sub="Raise POs from a Job detail page or the mobile engineer app."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--soft)] text-[var(--muted)] uppercase tracking-wider text-[11px] border-b border-[var(--line2)]">
                  <tr>
                    <th className="px-4 py-3">PO #</th>
                    <th className="px-4 py-3">Supplier & Item</th>
                    <th className="px-4 py-3">Job / Site</th>
                    <th className="px-4 py-3">Raised By</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Workflow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line2)]">
                  {items.map((po) => (
                    <tr key={po.id} className="hover:bg-[var(--soft)]/60">
                      <td className="px-4 py-3 font-bold text-[var(--head)]">
                        <div>{po.poNumber}</div>
                        <div className="text-[10px] font-normal text-[var(--muted)]">
                          {formatDateShort(po.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--head)]">{po.supplier}</div>
                        <div className="text-[11px] text-[var(--muted)]">
                          {po.qty}× {po.description} ({formatGBP(po.unitPrice)} ea)
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/jobs/${po.job.id}`}
                          className="font-bold text-[var(--limeInk)] hover:underline"
                        >
                          #{po.job.jobNumber} · {po.job.name}
                        </Link>
                        <div className="text-[11px] text-[var(--muted)]">
                          {po.job.client?.name} · {po.job.site?.name}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--ink)]">{po.raisedBy}</td>
                      <td className="px-4 py-3 text-right font-bold text-[var(--head)]">
                        {formatGBP(po.total)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            STATUS_STYLE[po.status] || 'bg-[var(--soft)] text-[var(--head)]'
                          }`}
                        >
                          {po.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {po.status === 'RAISED' && (
                            <Button onClick={() => updateStatus(po, 'APPROVED')}>Approve</Button>
                          )}
                          {po.status === 'APPROVED' && (
                            <Button onClick={() => updateStatus(po, 'ORDERED')}>Mark Ordered</Button>
                          )}
                          {po.status === 'ORDERED' && (
                            <Button onClick={() => updateStatus(po, 'RECEIVED')}>Receive</Button>
                          )}
                          {po.status !== 'CANCELLED' && po.status !== 'RECEIVED' && (
                            <Button variant="danger" onClick={() => updateStatus(po, 'CANCELLED')}>
                              Cancel
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
