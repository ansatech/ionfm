import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Layout } from '../components/Layout';
import { EmptyState, StatusBadge } from '../components/ui';
import { api, type Site } from '../lib/api';
import { formatDateShort } from '../lib/constants';

export function SiteDetailPage() {
  const { id } = useParams();
  const [site, setSite] = useState<Site | null>(null);

  useEffect(() => {
    api<Site>(`/sites/${id}`).then(setSite);
  }, [id]);

  if (!site) {
    return (
      <Layout title="Site">
        <div className="text-sm text-[var(--muted)]">Loading site...</div>
      </Layout>
    );
  }

  return (
    <Layout title={site.name}>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <Link to="/sites" className="p-2 rounded-lg bg-white border border-[var(--line)] hover:bg-[var(--soft)]">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="text-xs text-[var(--muted)]">{site.client?.name}</div>
            <h2 className="text-xl font-bold text-[var(--head)]">{site.name}</h2>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="bg-white rounded-xl border border-[var(--line)] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[var(--head)]">Site Information</h3>
            <div>
              <div className="text-[var(--muted)]">Address</div>
              <div className="font-medium text-[var(--head)]">{site.address || '—'}</div>
              <div className="font-semibold">{site.postcode || ''}</div>
            </div>
            <div>
              <div className="text-[var(--muted)]">Opening Hours</div>
              <div className="font-medium text-[var(--head)]">{site.openingHours || '—'}</div>
            </div>
            <div>
              <div className="text-[var(--muted)]">Site Contact</div>
              <div className="font-medium text-[var(--head)]">{site.contactName || '—'}</div>
              <div className="text-[var(--muted)]">{site.contactPhone || ''}</div>
              <div className="text-[var(--muted)]">{site.contactEmail || ''}</div>
            </div>
            {site.accessNotes && (
              <div className="p-3 rounded-lg bg-[var(--soft)] text-[var(--ink)]">
                <div className="font-semibold text-[var(--head)] mb-0.5">Access Notes</div>
                {site.accessNotes}
              </div>
            )}
          </section>

          <section className="lg:col-span-2 bg-white rounded-xl border border-[var(--line)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--line2)] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--head)]">Site Job History</h3>
              <Link to="/jobs/new" className="text-xs font-semibold text-[var(--limeInk)] hover:underline">
                + Log job
              </Link>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--soft)] text-[var(--muted)] border-b border-[var(--line2)]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Job</th>
                  <th className="px-3 py-2.5 font-semibold">Category</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line2)]">
                {(site.jobs || []).map((j) => (
                  <tr key={j.id} className="hover:bg-[var(--soft)]">
                    <td className="px-4 py-2.5">
                      <Link to={`/jobs/${j.jobNumber}`} className="font-semibold text-[var(--head)] hover:underline">
                        #{j.jobNumber} · {j.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--muted)]">{j.category}</td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={j.status} />
                    </td>
                    <td className="px-3 py-2.5 num text-[var(--muted)]">{formatDateShort(j.createdAt)}</td>
                  </tr>
                ))}
                {(!site.jobs || site.jobs.length === 0) && (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState message="No jobs recorded for this site yet" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </Layout>
  );
}
