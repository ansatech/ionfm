import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Layout } from '../components/Layout';
import { ContactsTab } from '../components/records/ContactsTab';
import { DocumentsTab } from '../components/records/DocumentsTab';
import { Button, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { formatDateShort, type JobStatus } from '../lib/constants';

interface SiteDetail {
  id: number;
  name: string;
  address?: string | null;
  postcode?: string | null;
  accessNotes?: string | null;
  parkingNotes?: string | null;
  keysLocation?: string | null;
  inductionRequired: boolean;
  openingHours?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  client: { id: number; name: string };
  assets: { id: number; assetTag: string; name: string; category: string; status: string; nextServiceDue?: string | null }[];
  forms: { id: number; certNumber: string; formType: string; engineer: string; status: string; issuedAt: string }[];
  jobs: { id: number; jobNumber: number; name: string; status: JobStatus; createdAt: string }[];
}

type SiteTab = 'details' | 'contacts' | 'assets' | 'jobs' | 'certs' | 'docs';

export function SiteDetailPage() {
  const { id } = useParams();
  const [site, setSite] = useState<SiteDetail | null>(null);
  const [tab, setTab] = useState<SiteTab>('details');

  useEffect(() => {
    api<SiteDetail>(`/sites/${id}`).then(setSite);
  }, [id]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!site) return;
    await api(`/sites/${site.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: site.name,
        address: site.address || undefined,
        postcode: site.postcode || undefined,
        accessNotes: site.accessNotes || undefined,
        parkingNotes: site.parkingNotes || undefined,
        keysLocation: site.keysLocation || undefined,
        inductionRequired: site.inductionRequired,
        openingHours: site.openingHours || undefined,
        contactName: site.contactName || undefined,
        contactPhone: site.contactPhone || undefined,
        contactEmail: site.contactEmail || undefined,
      }),
    });
  }

  if (!site) {
    return (
      <Layout title="Site">
        <div className="text-sm text-[var(--muted)]">Loading site...</div>
      </Layout>
    );
  }

  return (
    <Layout title={site.name}>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Link to="/sites" className="p-2 rounded-lg bg-white border border-[var(--line)] hover:bg-[var(--soft)]">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="text-xs text-[var(--muted)]">{site.client.name}</div>
            <h2 className="text-xl font-bold text-[var(--head)]">{site.name}</h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-[var(--line)]">
          {(
            [
              ['details', 'Details & access'],
              ['contacts', 'Contacts'],
              ['assets', `Assets (${site.assets?.length || 0})`],
              ['jobs', `Jobs (${site.jobs?.length || 0})`],
              ['certs', `Certificates (${site.forms?.length || 0})`],
              ['docs', 'Documents'],
            ] as [SiteTab, string][]
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 ${
                tab === k
                  ? 'border-[var(--lime)] text-[var(--head)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-[var(--line)] p-5">
          {tab === 'details' && (
            <form onSubmit={save} className="space-y-3 text-xs max-w-3xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--head)] mb-1">Site Name</label>
                  <input
                    required
                    value={site.name}
                    onChange={(e) => setSite({ ...site, name: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--head)] mb-1">Postcode</label>
                  <input
                    value={site.postcode || ''}
                    onChange={(e) => setSite({ ...site, postcode: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[var(--head)] mb-1">Address</label>
                  <input
                    value={site.address || ''}
                    onChange={(e) => setSite({ ...site, address: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--head)] mb-1">Parking Notes</label>
                  <input
                    value={site.parkingNotes || ''}
                    onChange={(e) => setSite({ ...site, parkingNotes: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--head)] mb-1">Keys / Keybox Location</label>
                  <input
                    value={site.keysLocation || ''}
                    onChange={(e) => setSite({ ...site, keysLocation: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--head)] mb-1">Opening Hours</label>
                  <input
                    value={site.openingHours || ''}
                    onChange={(e) => setSite({ ...site, openingHours: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[var(--head)]">
                    <input
                      type="checkbox"
                      checked={site.inductionRequired}
                      onChange={(e) => setSite({ ...site, inductionRequired: e.target.checked })}
                      className="accent-[var(--lime)]"
                    />
                    Site induction required
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[var(--head)] mb-1">Access Notes</label>
                  <textarea
                    rows={2}
                    value={site.accessNotes || ''}
                    onChange={(e) => setSite({ ...site, accessNotes: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--line)]"
                  />
                </div>
              </div>
              <Button type="submit">Save Site Details</Button>
            </form>
          )}

          {tab === 'contacts' && <ContactsTab entityType="site" entityId={site.id} />}

          {tab === 'assets' && (
            <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl text-xs">
              {site.assets.map((a) => (
                <div key={a.id} className="p-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[var(--head)]">
                      {a.name} ({a.assetTag})
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">{a.category}</div>
                  </div>
                  <span className="font-semibold">{a.status}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'jobs' && (
            <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl text-xs">
              {site.jobs.map((j) => (
                <Link
                  key={j.id}
                  to={`/jobs/${j.jobNumber}`}
                  className="p-3 flex items-center justify-between hover:bg-[var(--soft)]"
                >
                  <div>
                    <div className="font-bold text-[var(--head)]">
                      #{j.jobNumber} · {j.name}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">{formatDateShort(j.createdAt)}</div>
                  </div>
                  <StatusBadge status={j.status} />
                </Link>
              ))}
            </div>
          )}

          {tab === 'certs' && (
            <div className="divide-y divide-[var(--line2)] border border-[var(--line2)] rounded-xl text-xs">
              {site.forms.map((f) => (
                <div key={f.id} className="p-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[var(--head)]">
                      {f.certNumber} · {f.formType}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {f.engineer} · {formatDateShort(f.issuedAt)}
                    </div>
                  </div>
                  <span className="font-semibold">{f.status}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'docs' && <DocumentsTab entityType="site" entityId={site.id} />}
        </div>
      </div>
    </Layout>
  );
}
